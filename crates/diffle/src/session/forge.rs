//! The active review's pull request: discovered for the client, and the target of exports.
use std::sync::Arc;
use std::time::{Duration, Instant};

use futures::FutureExt;

use super::{Session, pr_url};
use crate::error::{ForgeError, Result};
use crate::forge::metadata::discover_pull_request;
use crate::forge::permalink::permalink;
use crate::forge::review::ExportInput;
use crate::protocol::{
    GithubExportResponse, GithubMetadata, Permalink, PermalinkRequest, Snapshot, ThreadQuery, ThreadState,
};

/// How long one discovery answers for its snapshot before the forge is asked again.
const DISCOVERY_TTL: Duration = Duration::from_secs(30);

fn changed() -> ForgeError {
    ForgeError::conflict("Comparison changed; try again")
}

impl Session {
    /// The pull request `snap` belongs to, cached apart from snapshot construction, so callers never
    /// hold the transition queue. A failed lookup is forgotten at once.
    pub async fn pull_request_metadata(self: &Arc<Self>, snap: &Arc<Snapshot>) -> Result<GithubMetadata> {
        let a = self.active()?;
        // The snapshot must be one of the active review's: a discovery answers for one comparison.
        if a.review != snap.review {
            return Err(changed().into());
        }
        let task = {
            let mut cached = self.discovered.lock().unwrap();
            match cached.as_ref() {
                Some((at, expires, task)) if Arc::ptr_eq(at, snap) && *expires > Instant::now() => task.clone(),
                _ => {
                    let (this, target, pr_url) = (self.clone(), snap.clone(), pr_url(&a.review));
                    let lookup = async move {
                        discover_pull_request(&this.repo, &target, this.forge.as_ref(), pr_url.as_deref()).await
                    };
                    let task = lookup.boxed().shared();
                    *cached = Some((snap.clone(), Instant::now() + DISCOVERY_TTL, task.clone()));
                    task
                }
            }
        };
        let result = task.clone().await;
        if result.is_err() {
            let mut cached = self.discovered.lock().unwrap();
            if cached.as_ref().is_some_and(|(_, _, t)| t.ptr_eq(&task)) {
                *cached = None;
            }
        }
        result
    }

    /// The link to lines of the current snapshot, read afresh from local refs on every call.
    pub async fn permalink(&self, req: &PermalinkRequest) -> Result<Permalink> {
        let snap = self.snapshotter()?.current().await?;
        permalink(&self.repo, &snap, self.forge.as_ref(), req).await
    }

    /// Adds threads to a draft review on the matching pull request, with fresh pull request data
    /// validated against the current comparison inside the export queue. The human submits it.
    pub async fn export_review(self: &Arc<Self>, thread_ids: Option<Vec<String>>) -> Result<GithubExportResponse> {
        self.exporter
            .export(|| async {
                let a = self.active()?;
                let snap = a.snapshotter.current().await?;
                if !self.is_active(&a) {
                    return Err(changed().into());
                }
                if !self.forge.connected() {
                    return Err(ForgeError::conflict(self.forge.no_token()).into());
                }
                let metadata =
                    discover_pull_request(&self.repo, &snap, self.forge.as_ref(), pr_url(&a.review).as_deref()).await?;
                let pull_request = match (metadata.pull_request, metadata.reason) {
                    (Some(pr), None) => pr,
                    (_, reason) => {
                        let reason = reason.unwrap_or_else(|| "No matching pull request".into());
                        return Err(ForgeError::conflict(reason).into());
                    }
                };
                if !self.is_active(&a) || !Arc::ptr_eq(&snap, &a.snapshotter.current().await?) {
                    return Err(changed().into());
                }
                let threads = a.comments.threads(&ThreadQuery { state: Some(ThreadState::All), path: None }).await?;
                let forge = self.forge.clone();
                Ok(ExportInput { new_sha: snap.new_sha.clone(), pull_request, threads, thread_ids, forge })
            })
            .await
    }
}
