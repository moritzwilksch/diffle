//! The viewer's draft notes on a merge request: GitLab's pending review. Draft notes are private to
//! their author, so every one listed is the viewer's.
use reqwest::Method;
use serde_json::{Value, json};

use super::client::{GitlabClient, ok};
use super::merge_requests::{all_pages, mr_path};
use super::positions::{DiffRefs, FileDiff, anchor, position};
use crate::error::ForgeError;
use crate::forge::{Draft, DraftComment, ReviewComment};

/// What a draft note's position is computed against: the merge request's diff, read whole.
pub struct DiffContext {
    pub refs: DiffRefs,
    pub files: Vec<FileDiff>,
}

/// The viewer's draft notes on merge request `iid`, as a draft review: its id is the merge request's
/// API path, and it counts as a review as soon as it holds a note.
pub async fn draft(gitlab: &dyn GitlabClient, repository: &str, iid: i64) -> Result<Draft, ForgeError> {
    let pull_request_id = mr_path(repository, iid);
    let notes = all_pages(gitlab, &format!("{pull_request_id}/draft_notes")).await?;
    let comments = notes
        .iter()
        .filter_map(|n| {
            let id = n.get("id").and_then(Value::as_i64)?;
            let anchor = anchor(n.get("position")?)?;
            let body = n.get("note").and_then(Value::as_str).unwrap_or_default().to_owned();
            Some(DraftComment { id: id.to_string(), anchor, body })
        })
        .collect();
    let review_id = (!notes.is_empty()).then(|| format!("{pull_request_id}/draft_notes"));
    Ok(Draft { pull_request_id, review_id, comments })
}

/// The diff merge request `pull_request_id` (its API path) shows now, and the commits it is between.
pub async fn diff_context(gitlab: &dyn GitlabClient, pull_request_id: &str) -> Result<DiffContext, ForgeError> {
    let mr = ok(gitlab.request(Method::GET, pull_request_id, None, None).await?)?;
    let sha = |key: &str| mr.pointer(&format!("/diff_refs/{key}")).and_then(Value::as_str).map(str::to_owned);
    let (Some(base), Some(start), Some(head)) = (sha("base_sha"), sha("start_sha"), sha("head_sha")) else {
        return Err(ForgeError::new("GitLab has not computed the merge request's diff yet; try again", 502));
    };
    let files = all_pages(gitlab, &format!("{pull_request_id}/diffs"))
        .await?
        .iter()
        .map(|f| {
            let text = |key: &str| f.get(key).and_then(Value::as_str).unwrap_or_default();
            FileDiff::parse(text("old_path"), text("new_path"), text("diff"))
        })
        .collect();
    Ok(DiffContext { refs: DiffRefs { base, start, head }, files })
}

/// Adds one draft note, positioned in `context`.
pub async fn add(
    gitlab: &dyn GitlabClient,
    pull_request_id: &str,
    context: &DiffContext,
    c: &ReviewComment,
) -> Result<(), ForgeError> {
    let body = json!({ "note": c.body, "position": position(&context.refs, &context.files, &c.anchor)? });
    let path = format!("{pull_request_id}/draft_notes");
    ok(gitlab.request(Method::POST, &path, Some(body), None).await?)?;
    Ok(())
}

/// Adds every comment as a draft note, in order; says how far it got when one is refused.
pub async fn add_all(
    gitlab: &dyn GitlabClient,
    pull_request_id: &str,
    context: &DiffContext,
    comments: &[ReviewComment],
) -> Result<(), ForgeError> {
    for (added, c) in comments.iter().enumerate() {
        if let Err(e) = add(gitlab, pull_request_id, context, c).await {
            if added == 0 {
                return Err(e);
            }
            return Err(ForgeError::new(format!("added {added} draft notes, then {}", e.message), 502));
        }
    }
    Ok(())
}

/// Rewrites one draft note's text where it sits.
pub async fn update(gitlab: &dyn GitlabClient, pull_request_id: &str, id: &str, body: &str) -> Result<(), ForgeError> {
    let path = format!("{pull_request_id}/draft_notes/{id}");
    ok(gitlab.request(Method::PUT, &path, Some(json!({ "note": body })), None).await?)?;
    Ok(())
}
