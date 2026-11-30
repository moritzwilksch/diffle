//! Where a comment sits in a merge request's diff, as GitLab positions a draft note, and back.
use std::sync::LazyLock;

use regex::Regex;
use serde_json::{Map, Value, json};
use sha1::{Digest, Sha1};

use crate::error::ForgeError;
use crate::forge::{Anchor, Lines};
use crate::protocol::Side;

/// The commits a merge request's diff is between: GitLab's `diff_refs`.
#[derive(Clone, Debug)]
pub struct DiffRefs {
    pub base: String,
    pub start: String,
    pub head: String,
}

#[derive(Clone, Copy, Debug, PartialEq)]
enum Kind {
    Added,
    Removed,
    Unchanged,
}

/// A line of a hunk, with both line counters where GitLab's diff parser has them: an added line
/// carries the next old line's number, a removed one the next new line's.
#[derive(Clone, Copy, Debug)]
struct DiffLine {
    kind: Kind,
    old: i64,
    new: i64,
}

/// One file of the merge request's diff.
#[derive(Clone, Debug)]
pub struct FileDiff {
    pub old_path: String,
    pub new_path: String,
    lines: Vec<DiffLine>,
}

static HUNK: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@").unwrap());

impl FileDiff {
    /// A file from its paths and its diff text, hunk headers and all.
    pub fn parse(old_path: &str, new_path: &str, diff: &str) -> Self {
        let mut lines = Vec::new();
        let (mut old, mut new, mut in_hunk) = (0, 0, false);
        for text in diff.lines() {
            if let Some(m) = HUNK.captures(text) {
                (old, new, in_hunk) = (m[1].parse().unwrap_or(0), m[2].parse().unwrap_or(0), true);
                continue;
            }
            let kind = match text.as_bytes().first() {
                _ if !in_hunk => continue,
                Some(b'+') => Kind::Added,
                Some(b'-') => Kind::Removed,
                Some(b' ') | None => Kind::Unchanged,
                _ => continue,
            };
            lines.push(DiffLine { kind, old, new });
            match kind {
                Kind::Added => new += 1,
                Kind::Removed => old += 1,
                Kind::Unchanged => (old, new) = (old + 1, new + 1),
            }
        }
        Self { old_path: old_path.to_owned(), new_path: new_path.to_owned(), lines }
    }

    /// Line `n` of `side`: a hunk's own line, else an unchanged one outside the hunks, numbered on
    /// the other side by how far the hunks before it shifted the file.
    fn line(&self, side: Side, n: i64) -> DiffLine {
        let on_side = |l: &DiffLine| match (side, l.kind) {
            (Side::New, Kind::Added | Kind::Unchanged) => Some(l.new),
            (Side::Old, Kind::Removed | Kind::Unchanged) => Some(l.old),
            _ => None,
        };
        if let Some(l) = self.lines.iter().find(|l| on_side(l) == Some(n)) {
            return *l;
        }
        // New lines run ahead of old ones by the lines added before `n`, less those removed.
        let shift: i64 = self
            .lines
            .iter()
            .map(|l| match (side, l.kind) {
                (Side::New, Kind::Added) if l.new < n => 1,
                (Side::New, Kind::Removed) if l.new <= n => -1,
                (Side::Old, Kind::Removed) if l.old < n => -1,
                (Side::Old, Kind::Added) if l.old <= n => 1,
                _ => 0,
            })
            .sum();
        match side {
            Side::New => DiffLine { kind: Kind::Unchanged, old: n - shift, new: n },
            Side::Old => DiffLine { kind: Kind::Unchanged, old: n, new: n + shift },
        }
    }

    fn line_code(&self, l: DiffLine) -> String {
        format!("{}_{}_{}", hex::encode(Sha1::digest(self.new_path.as_bytes())), l.old, l.new)
    }
}

/// The draft note position of `anchor` in `files`, the diff between `refs`.
pub fn position(refs: &DiffRefs, files: &[FileDiff], anchor: &Anchor) -> Result<Value, ForgeError> {
    let file = files
        .iter()
        .find(|f| f.new_path == anchor.path)
        .or_else(|| files.iter().find(|f| f.old_path == anchor.path))
        .ok_or_else(|| ForgeError::conflict(format!("{} is not in the merge request's diff", anchor.path)))?;
    let mut p = json!({
        "base_sha": refs.base, "start_sha": refs.start, "head_sha": refs.head,
        "old_path": file.old_path, "new_path": file.new_path,
    });
    let Some(Lines { side, start, end }) = anchor.lines else {
        p["position_type"] = json!("file");
        return Ok(p);
    };
    p["position_type"] = json!("text");
    let (first, last) = (file.line(side, start), file.line(side, end));
    let numbers = |l: DiffLine| {
        let mut m = Map::new();
        if l.kind != Kind::Added {
            m.insert("old_line".into(), json!(l.old));
        }
        if l.kind != Kind::Removed {
            m.insert("new_line".into(), json!(l.new));
        }
        m
    };
    p.as_object_mut().expect("an object").extend(numbers(last));
    if start != end {
        let point = |l: DiffLine| {
            let mut m = numbers(l);
            m.insert("line_code".into(), json!(file.line_code(l)));
            match l.kind {
                Kind::Added => m.insert("type".into(), json!("new")),
                Kind::Removed => m.insert("type".into(), json!("old")),
                Kind::Unchanged => None,
            };
            Value::Object(m)
        };
        p["line_range"] = json!({ "start": point(first), "end": point(last) });
    }
    Ok(p)
}

/// Where a draft note sits, as diffle anchors it; none for one off the diff. A range on lines both
/// sides share reads as the new side's, which is where diffle puts such a comment.
pub fn anchor(position: &Value) -> Option<Anchor> {
    let text = |key: &str| position.get(key).and_then(Value::as_str);
    let path = text("new_path").or_else(|| text("old_path"))?.to_owned();
    match text("position_type") {
        Some("file") => return Some(Anchor { path, lines: None }),
        Some("text") => {}
        _ => return None,
    }
    let numbers = |p: &Value| (p.get("old_line").and_then(Value::as_i64), p.get("new_line").and_then(Value::as_i64));
    let end = numbers(position);
    let start = position.pointer("/line_range/start").map_or(end, numbers);
    let old_only = |(old, new): (Option<i64>, Option<i64>)| old.is_some() && new.is_none();
    let side = if old_only(start) || old_only(end) { Side::Old } else { Side::New };
    let pick = |(old, new): (Option<i64>, Option<i64>)| if side == Side::Old { old } else { new };
    let lines = Lines { side, start: pick(start)?, end: pick(end)? };
    Some(Anchor { path, lines: Some(lines) })
}

#[cfg(test)]
mod tests {
    use super::*;

    const DIFF: &str =
        "@@ -2,4 +2,5 @@ fn a\n keep\n-gone\n+new one\n+new two\n keep too\n@@ -20,2 +21,2 @@\n x\n-y\n+z\n";

    #[test]
    fn numbers_hunk_lines_and_unchanged_lines_between_hunks_on_both_sides() {
        let f = FileDiff::parse("a.rs", "a.rs", DIFF);
        let pair = |side, n| {
            let l = f.line(side, n);
            (l.kind, l.old, l.new)
        };
        assert_eq!(pair(Side::New, 3), (Kind::Added, 4, 3));
        assert_eq!(pair(Side::Old, 3), (Kind::Removed, 3, 3));
        assert_eq!(pair(Side::New, 5), (Kind::Unchanged, 4, 5));
        // Between the hunks, the new side runs one line ahead.
        assert_eq!(pair(Side::New, 10), (Kind::Unchanged, 9, 10));
        assert_eq!(pair(Side::Old, 10), (Kind::Unchanged, 10, 11));
    }

    #[test]
    fn positions_a_range_and_reads_it_back_to_the_same_anchor() {
        let refs = DiffRefs { base: "b".into(), start: "s".into(), head: "h".into() };
        let files = [FileDiff::parse("a.rs", "a.rs", DIFF)];
        for lines in [Lines { side: Side::New, start: 3, end: 4 }, Lines { side: Side::Old, start: 3, end: 3 }] {
            let a = Anchor { path: "a.rs".into(), lines: Some(lines) };
            assert_eq!(anchor(&position(&refs, &files, &a).unwrap()), Some(a));
        }
        let file = Anchor { path: "a.rs".into(), lines: None };
        assert_eq!(anchor(&position(&refs, &files, &file).unwrap()), Some(file));
    }
}
