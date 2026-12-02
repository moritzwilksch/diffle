//! Naming pull requests: by number, url, branch, or the checked-out branch's.
use std::sync::LazyLock;
use std::time::Duration;

use regex::Regex;

use super::{Forge, PullRequest};
use crate::error::{ForgeError, Result};
use crate::git::GitRepo;

/// A number, with or without the `#` or `!` prefix forges write it with; either works on any forge.
static NUMBER: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^[#!]?(\d+)$").unwrap());

fn bad(message: impl Into<String>) -> ForgeError {
    ForgeError::new(message, 400)
}

/// Local-only origin identity; works without a token or a network connection.
pub async fn origin_repository(repo: &GitRepo, forge: &dyn Forge) -> Result<Option<String>> {
    let remotes = repo.remotes().await?;
    Ok(remotes.iter().find(|r| r.name == "origin").and_then(|r| forge.repository(&r.url)))
}

/// The repository pull requests are looked up in: `origin`, or the only remote on the forge when
/// origin is not one. Any other layout has to name the pull request by url.
async fn base_repository(repo: Option<&GitRepo>, forge: &dyn Forge) -> Result<String> {
    let Some(repo) = repo else { return Err(bad("not in a git repository; name the pull request by url").into()) };
    let remotes: Vec<(String, String)> = repo
        .remotes()
        .await?
        .into_iter()
        .filter_map(|r| forge.repository(&r.url).map(|repository| (r.name, repository)))
        .collect();
    let base =
        remotes.iter().find(|(name, _)| name == "origin").or(if remotes.len() == 1 { remotes.first() } else { None });
    match base {
        Some((_, repository)) => Ok(repository.clone()),
        None if remotes.is_empty() => {
            Err(bad(format!("no remote on {}; name the pull request by url", forge.host())).into())
        }
        None => {
            let (n, name) = (remotes.len(), forge.name());
            Err(bad(format!("{n} {name} remotes and no origin; name the pull request by url")).into())
        }
    }
}

/// The pull request a selector names: a number (see `NUMBER`), a url, a branch (`owner:branch` for a
/// fork's), or, without one, the checked-out branch's. Everything but a url is looked up in the
/// base repository. Option-shaped selectors are refused.
pub async fn view_pr(
    selector: Option<&str>,
    repo: Option<&GitRepo>,
    forge: &dyn Forge,
    timeout: Option<Duration>,
) -> Result<PullRequest> {
    let Some(selector) = selector else {
        let Some(repo) = repo else { return Err(bad("not in a git repository; name the pull request by url").into()) };
        let branch = repo.branch_ref("HEAD").await?;
        let Some(branch) = branch.as_deref().and_then(|r| r.strip_prefix("refs/heads/")) else {
            return Err(bad("HEAD is not on a branch; name the pull request by number or url").into());
        };
        let upstream = repo.upstream_branch("HEAD").await?;
        let remotes = repo.remotes().await?;
        let head_repo = upstream
            .as_ref()
            .and_then(|u| remotes.iter().find(|r| r.name == u.remote))
            .and_then(|r| forge.repository(&r.url));
        let owner = head_repo.as_deref().and_then(|h| h.split('/').next());
        let head = upstream.as_ref().map_or(branch, |u| u.branch.as_str());
        return by_head(forge, &base_repository(Some(repo), forge).await?, head, owner, timeout).await;
    };
    let s = selector.trim();
    if s.starts_with('-') {
        return Err(bad(format!("not a pull request: {selector}")).into());
    }
    let is_url = s.to_lowercase().starts_with("http://") || s.to_lowercase().starts_with("https://");
    if is_url {
        let Some((host, repository, number)) = forge.parse_pull_request_url(s) else {
            return Err(bad(format!("not a pull request url: {selector}")).into());
        };
        if !forge.serves(&host) {
            return Err(bad(format!("{selector} is on {host}, but diffle is talking to {}", forge.host())).into());
        }
        return by_number(forge, &repository, number, timeout).await;
    }
    if let Some(m) = NUMBER.captures(s) {
        let number = m[1].parse().map_err(|_| bad(format!("not a pull request: {selector}")))?;
        return by_number(forge, &base_repository(repo, forge).await?, number, timeout).await;
    }
    let (owner, head) = match s.split_once(':') {
        Some((owner, head)) if !owner.is_empty() => (Some(owner), head),
        _ => (None, s),
    };
    by_head(forge, &base_repository(repo, forge).await?, head, owner, timeout).await
}

async fn by_number(forge: &dyn Forge, repository: &str, number: i64, timeout: Option<Duration>) -> Result<PullRequest> {
    match forge.pull_request(repository, number, timeout).await? {
        Some(pr) => Ok(pr),
        None => Err(ForgeError::conflict(format!("no pull request {repository}#{number}")).into()),
    }
}

async fn by_head(
    forge: &dyn Forge,
    base_repo: &str,
    head: &str,
    owner: Option<&str>,
    timeout: Option<Duration>,
) -> Result<PullRequest> {
    let label = owner.map_or_else(|| head.to_owned(), |o| format!("{o}:{head}"));
    let mut prs: Vec<PullRequest> = forge
        .open_pull_requests(base_repo, head, None, timeout)
        .await?
        .into_iter()
        .filter(|pr| {
            owner.is_none_or(|o| {
                pr.head_repository
                    .as_deref()
                    .and_then(|h| h.split('/').next())
                    .is_some_and(|h| h.eq_ignore_ascii_case(o))
            })
        })
        .collect();
    match prs.len() {
        0 => Err(ForgeError::conflict(format!("no open pull request in {base_repo} for {label}")).into()),
        1 => Ok(prs.remove(0)),
        n => {
            Err(ForgeError::conflict(format!("{n} open pull requests in {base_repo} for {label}; open one by number"))
                .into())
        }
    }
}
