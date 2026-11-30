//! Merge requests over GitLab's REST API, read as pull requests.
use std::time::Duration;

use reqwest::Method;
use serde_json::Value;

use super::client::{GitlabClient, ok};
use super::hosts::parse_mr_url;
use super::positions::DiffRefs;
use crate::error::ForgeError;
use crate::forge::PullRequest;
use crate::protocol::GithubPullRequestState;

/// Pages read before a listing counts as too long to read whole.
const MAX_PAGES: usize = 10;

fn encode(text: &str) -> String {
    form_urlencoded::byte_serialize(text.as_bytes()).collect()
}

/// The API path of merge request `iid` of project `repository`, the path escaped as one segment.
pub fn mr_path(repository: &str, iid: i64) -> String {
    format!("projects/{}/merge_requests/{iid}", encode(repository))
}

/// Every item of the paginated listing at `path`; an error rather than a partial list.
pub async fn all_pages(gitlab: &dyn GitlabClient, path: &str) -> Result<Vec<Value>, ForgeError> {
    let mut items = Vec::new();
    let (mut page, join) = (1, if path.contains('?') { '&' } else { '?' });
    for _ in 0..MAX_PAGES {
        let answer = gitlab.request(Method::GET, &format!("{path}{join}per_page=100&page={page}"), None, None).await?;
        let next = answer.next_page;
        match ok(answer)? {
            Value::Array(found) => items.extend(found),
            _ => return Err(ForgeError::new(format!("unexpected listing from GitLab at {path}"), 502)),
        }
        match next {
            Some(n) if n > page => page = n,
            _ => return Ok(items),
        }
    }
    Err(ForgeError::new(format!("more than {} items at {path}; stopped without changes", MAX_PAGES * 100), 502))
}

/// Merge request `iid` of `repository`, or none when GitLab has no such merge request.
pub async fn merge_request(
    gitlab: &dyn GitlabClient,
    repository: &str,
    iid: i64,
    timeout: Option<Duration>,
) -> Result<Option<PullRequest>, ForgeError> {
    let answer = gitlab.request(Method::GET, &mr_path(repository, iid), None, timeout).await?;
    if answer.status == 404 {
        return Ok(None);
    }
    Ok(Some(parse(gitlab, &ok(answer)?, timeout).await?))
}

/// The open merge requests into `repository` from a branch named `head`, into `base` when given.
pub async fn open_merge_requests(
    gitlab: &dyn GitlabClient,
    repository: &str,
    head: &str,
    base: Option<&str>,
    timeout: Option<Duration>,
) -> Result<Vec<PullRequest>, ForgeError> {
    let mut path = format!(
        "projects/{}/merge_requests?state=opened&per_page=100&source_branch={}",
        encode(repository),
        encode(head)
    );
    if let Some(base) = base {
        path += &format!("&target_branch={}", encode(base));
    }
    let listed = ok(gitlab.request(Method::GET, &path, None, timeout).await?)?;
    let Some(listed) = listed.as_array() else { return Err(unexpected()) };
    // A listing leaves out the commits a diff is between, so each one is read whole.
    let mut found = Vec::new();
    for item in listed {
        let iid = item.get("iid").and_then(Value::as_i64).ok_or_else(unexpected)?;
        found.extend(merge_request(gitlab, repository, iid, timeout).await?);
    }
    Ok(found)
}

/// The commits a merge request's diff is between, which GitLab fills in shortly after creating it.
pub fn diff_refs(mr: &Value) -> Result<DiffRefs, ForgeError> {
    let sha = |key: &str| mr.pointer(&format!("/diff_refs/{key}")).and_then(Value::as_str).map(str::to_owned);
    match (sha("base_sha"), sha("start_sha"), sha("head_sha")) {
        (Some(base), Some(start), Some(head)) => Ok(DiffRefs { base, start, head }),
        _ => Err(ForgeError::new("GitLab has not computed the merge request's diff yet; try again", 502)),
    }
}

fn unexpected() -> ForgeError {
    ForgeError::new("unexpected merge request data from GitLab", 502)
}

async fn parse(gitlab: &dyn GitlabClient, mr: &Value, timeout: Option<Duration>) -> Result<PullRequest, ForgeError> {
    let text = |v: &Value, key: &str| v.get(key).and_then(Value::as_str).map(str::to_owned).ok_or_else(unexpected);
    let url = text(mr, "web_url")?;
    let (_, repository, number) = parse_mr_url(&url)
        .ok_or_else(|| ForgeError::new(format!("cannot read the project from the merge request url: {url}"), 502))?;
    let state = match text(mr, "state")?.as_str() {
        "opened" => GithubPullRequestState::Open,
        "merged" => GithubPullRequestState::Merged,
        "closed" | "locked" => GithubPullRequestState::Closed,
        _ => return Err(unexpected()),
    };
    let refs = diff_refs(mr)?;
    let ids =
        (mr.get("source_project_id").and_then(Value::as_i64), mr.get("target_project_id").and_then(Value::as_i64));
    let head_repository = match ids {
        (Some(source), Some(target)) if source != target => project_path(gitlab, source, timeout).await?,
        _ => Some(repository.clone()),
    };
    Ok(PullRequest {
        repository,
        number,
        title: text(mr, "title")?,
        state,
        is_draft: mr.get("draft").and_then(Value::as_bool).unwrap_or(false),
        // The target branch's commit the diff starts from, as a pull request's base tip.
        base_ref_oid: refs.start,
        base_ref_name: text(mr, "target_branch")?,
        head_ref_name: text(mr, "source_branch")?,
        head_ref_oid: refs.head,
        head_repository,
        url,
    })
}

/// A fork's project path; none once it is deleted.
async fn project_path(
    gitlab: &dyn GitlabClient,
    id: i64,
    timeout: Option<Duration>,
) -> Result<Option<String>, ForgeError> {
    let answer = gitlab.request(Method::GET, &format!("projects/{id}"), None, timeout).await?;
    if answer.status == 404 {
        return Ok(None);
    }
    Ok(ok(answer)?.get("path_with_namespace").and_then(Value::as_str).map(str::to_owned))
}
