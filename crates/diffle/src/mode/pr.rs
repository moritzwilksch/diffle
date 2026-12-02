//! A pull request as a range, fetched into refs this run owns.
use super::resolve::{remote_slug, resolve_range};
use crate::error::{Error, ForgeError, Result};
use crate::forge::pulls::view_pr;
use crate::forge::{Forge, PullRequest};
use crate::git::GitRepo;
use crate::protocol::{ComparisonBase, PullRef, RangeView, Review};

/// A pull request, as the forge shows it: merge-base(base tip, head) vs head. The forge names it, then
/// one fetch brings the base tip and the head into session-owned refs named after the branches, so
/// a pull request nobody has checked out is reviewable. The refs stay fixed until another fetch;
/// the range carries the pull request's identity, which keys its comments like the branches would.
pub async fn resolve_pr(selector: Option<&str>, repo: &GitRepo, forge: &dyn Forge) -> Result<Review> {
    if !forge.connected() {
        return Err(ForgeError::conflict(forge.no_token()).into());
    }
    let pr = view_pr(selector, Some(repo), forge, None).await?;
    let head = format!("{}/{}/head/{}", repo.review_refs, pr.number, pr.head_ref_name);
    let base = format!("{}/{}/base/{}", repo.review_refs, pr.number, pr.base_ref_name);
    let pr_head = forge.pull_request_head_ref(pr.number);
    let refspecs = [format!("+{pr_head}:{head}"), format!("+refs/heads/{}:{base}", pr.base_ref_name)];
    repo.fetch(&fetch_source(repo, &pr).await?, &refspecs).await?;
    resolve_range(repo, &base, &head, ComparisonBase::MergeBase).await?;
    Ok(Review::Range {
        old: base,
        new: head,
        base: ComparisonBase::MergeBase,
        pr: Some(PullRef {
            url: pr.url,
            number: pr.number,
            repository: pr.repository,
            head_repository: pr.head_repository,
        }),
        view: RangeView::Whole,
    })
}

/// A pull request's head ref lives on the base repository, so the fetch goes to the remote that
/// points at it.
/// Foreign repositories are opened in a clone by the CLI instead.
async fn fetch_source(repo: &GitRepo, pr: &PullRequest) -> Result<String> {
    let slug = pr.repository.to_lowercase();
    let remotes = repo.remotes().await?;
    match remotes.into_iter().find(|r| remote_slug(&r.url) == slug) {
        Some(remote) => Ok(remote.name),
        None => Err(Error::revspec(format!("foreign repository; open it with diffle pr {}", pr.url))),
    }
}
