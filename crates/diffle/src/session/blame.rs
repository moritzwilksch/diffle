//! Blames of the files a snapshot shows: each side of a file is blamed whole once and kept, a
//! worktree file for as long as its contents and HEAD stay the same, and the files a reader is about
//! to reach are blamed ahead in the background, so the cursor's blame is ready when it rests.
use std::collections::HashMap;
use std::sync::atomic::{AtomicI64, AtomicU64, Ordering};
use std::sync::{Arc, Mutex, Weak};

use futures::FutureExt;
use futures::future::{BoxFuture, Shared};

use super::{Session, side_path};
use crate::error::Result;
use crate::git::{Blame, BlameStart, WORKTREE};
use crate::protocol::{Side, Snapshot};

/// Files blamed ahead of one request, at most; they run one at a time, leaving the blocking pool to
/// what the reader asks for.
const AHEAD_MAX: usize = 8;

type Pending = Shared<BoxFuture<'static, Result<Option<Arc<Blame>>>>>;

/// What one blame starts from: a commit, or worktree contents over a HEAD.
#[derive(Clone, PartialEq, Eq, Hash)]
struct Key {
    /// A commit, or `WORKTREE@<head>`.
    rev: String,
    path: String,
    /// The worktree file's blob id; none for a commit.
    content: Option<String>,
}

#[derive(Default)]
pub(super) struct BlameCache {
    entries: Mutex<HashMap<Key, Pending>>,
    /// The version of the snapshot last announced; a lookahead for any other is not started.
    version: AtomicI64,
    /// Bumped by every snapshot and every lookahead: a running lookahead stops at its next file once
    /// it is no longer the latest, so one runs at a time and only toward where the reader is now.
    lookahead: AtomicU64,
}

fn rev_key(snap: &Snapshot, side: Side) -> String {
    let rev = if side == Side::New { &snap.new_sha } else { &snap.old_sha };
    // Worktree contents are blamed over HEAD: a moved HEAD changes every worktree blame.
    if rev == WORKTREE { format!("{WORKTREE}@{}", snap.head_sha) } else { rev.clone() }
}

impl Session {
    /// Blames one side of a snapshot path, resolved through the allowlist as `read_side` resolves it,
    /// over the 1-based inclusive `lines` or all of it. None when the snapshot does not expose it there
    /// or the side has no history.
    pub async fn blame(
        self: &Arc<Self>,
        snap: &Arc<Snapshot>,
        path: &str,
        side: Side,
        lines: Option<(u64, u64)>,
    ) -> Result<Option<Blame>> {
        let whole = self.whole_blame(snap, path, side).await?;
        Ok(whole.map(|b| lines.map_or_else(|| (*b).clone(), |(first, last)| b.lines(first, last))))
    }

    /// All of one side's blame, shared with whoever computed or is computing it.
    async fn whole_blame(self: &Arc<Self>, snap: &Arc<Snapshot>, path: &str, side: Side) -> Result<Option<Arc<Blame>>> {
        let paths = self.readable_paths(snap);
        let Some(target) = side_path(&paths, path, side).map(str::to_owned) else { return Ok(None) };
        let commit = if side == Side::New { &snap.new_sha } else { &snap.old_sha };
        // A worktree blame is keyed by the contents it blames, so a save re-blames the saved file alone.
        let (start, content) = if commit == WORKTREE {
            let Some(buf) = self.repo.read_worktree(&target).await? else { return Ok(None) };
            let blob = self.repo.hash_object(&buf, &target).await?;
            (BlameStart::Worktree(buf), Some(blob))
        } else {
            (BlameStart::Commit(commit.clone()), None)
        };
        let key = Key { rev: rev_key(snap, side), path: target.clone(), content };
        let pending = {
            let mut entries = self.blames.entries.lock().unwrap();
            match entries.get(&key) {
                Some(pending) => pending.clone(),
                None => {
                    // Earlier contents of this worktree file are not shown again.
                    entries.retain(|k, _| !(k.content.is_some() && k.rev == key.rev && k.path == key.path));
                    let pending = compute(self, start, target);
                    entries.insert(key.clone(), pending.clone());
                    pending
                }
            }
        };
        let result = pending.clone().await;
        if result.is_err() {
            // A failure is not kept: the next ask tries again.
            let mut entries = self.blames.entries.lock().unwrap();
            if entries.get(&key).is_some_and(|p| p.ptr_eq(&pending)) {
                entries.remove(&key);
            }
        }
        result
    }

    /// Drops the blames `snap` cannot ask for again and stops the previous snapshot's lookahead.
    pub(super) fn forget_blames(&self, snap: &Snapshot) {
        self.blames.version.store(snap.version, Ordering::SeqCst);
        self.blames.lookahead.fetch_add(1, Ordering::SeqCst);
        let revs = [rev_key(snap, Side::New), rev_key(snap, Side::Old)];
        self.blames.entries.lock().unwrap().retain(|k, _| revs.contains(&k.rev));
    }

    /// Blames one side of `paths` in the background, one after another: the files the reader reaches
    /// next, so their blame is ready when the cursor rests there. Stops the previous lookahead, and
    /// stops itself at the next snapshot or lookahead; nothing starts for a snapshot no longer current.
    pub fn blame_ahead(self: &Arc<Self>, snap: &Arc<Snapshot>, paths: Vec<String>, side: Side) {
        // Claim the lane before checking the version: a snapshot announced after the check bumps it.
        let lane = self.blames.lookahead.fetch_add(1, Ordering::SeqCst) + 1;
        if paths.is_empty() || self.blames.version.load(Ordering::SeqCst) != snap.version {
            return;
        }
        let (session, snap): (Weak<Session>, _) = (Arc::downgrade(self), snap.clone());
        tokio::spawn(async move {
            for path in paths.into_iter().take(AHEAD_MAX) {
                let Some(session) = session.upgrade() else { return };
                if session.blames.lookahead.load(Ordering::SeqCst) != lane {
                    return;
                }
                // Only a head start: a failure surfaces when the reviewer asks.
                let _ = session.whole_blame(&snap, &path, side).await;
            }
        });
    }
}

/// Starts blaming all of `target` from `start`, driven on its own so a client that goes away does
/// not abandon it half done.
fn compute(session: &Arc<Session>, start: BlameStart, target: String) -> Pending {
    let repo = session.repo.clone();
    let job = async move { Ok(repo.blame(start, &target).await?.map(Arc::new)) };
    let pending = tokio::spawn(job).map(|joined| joined.unwrap_or_else(|e| Err(anyhow::Error::from(e).into())));
    pending.boxed().shared()
}
