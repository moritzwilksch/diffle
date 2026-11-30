//! The forge a run's repositories live on, behind `Forge`, and what diffle does with it whichever
//! forge it is: name a pull request, discover a comparison's, link lines, export threads as a draft
//! review. Which forge a run talks to is decided where the run starts (`cli::repository`).
pub mod connect;
pub mod metadata;
pub mod permalink;
pub mod pulls;
pub mod review;

use std::time::Duration;

use futures::future::BoxFuture;
use serde::Serialize;

use crate::error::ForgeError;
use crate::protocol::{GithubPullRequestState, Side};

/// A pull request as the forge reports it. Repositories are paths on the forge, such as `owner/repo`.
#[derive(Clone, Debug)]
pub struct PullRequest {
    pub repository: String,
    pub number: i64,
    pub url: String,
    pub title: String,
    pub state: GithubPullRequestState,
    pub is_draft: bool,
    pub base_ref_oid: String,
    pub base_ref_name: String,
    pub head_ref_name: String,
    pub head_ref_oid: String,
    /// Source repository; none when the forge no longer exposes the deleted fork.
    pub head_repository: Option<String>,
}

/// Where a review comment sits: a whole file, or lines of one side of its diff.
#[derive(Clone, Debug, PartialEq, Eq, Hash, Serialize)]
pub struct Anchor {
    pub path: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub lines: Option<Lines>,
}

/// Lines `start..=end` of one side of a file's diff.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize)]
pub struct Lines {
    pub side: Side,
    pub start: i64,
    pub end: i64,
}

/// One comment diffle puts in a draft review.
#[derive(Clone, Debug, Serialize)]
pub struct ReviewComment {
    pub anchor: Anchor,
    pub body: String,
}

/// A comment already in the viewer's draft review: the forge's id for it, where it sits, its text.
#[derive(Clone, Debug)]
pub struct DraftComment {
    pub id: String,
    pub anchor: Anchor,
    pub body: String,
}

/// The viewer's own draft review on a pull request, as read before any write.
#[derive(Clone, Debug)]
pub struct Draft {
    /// How the forge's API identifies the pull request. The forge sets it when reading the draft
    /// and reads it back when writing to the draft.
    pub pull_request_id: String,
    /// The draft review, when the viewer has one; without one, the first write creates it.
    pub review_id: Option<String>,
    /// Everything it holds; empty without a review.
    pub comments: Vec<DraftComment>,
}

/// The one forge a run talks to. What it knows about urls and refs works without a token; asking
/// it anything over the network needs one (`connected`), and fails with `no_token` otherwise.
/// Network errors carry the forge's own message: 409 for something the user can fix (a rejected
/// token, a missing resource), 502 for the forge's failures.
pub trait Forge: Send + Sync {
    /// The forge's product name, as messages show it.
    fn name(&self) -> &'static str;
    /// The web host: pull request urls, the UI, the API.
    fn host(&self) -> &str;
    /// How the startup line shows it: an emoji, and a short name.
    fn label(&self) -> (&'static str, String);
    /// Whether remote urls on `host` (lowercased) point at this forge.
    fn serves(&self, host: &str) -> bool;
    /// The repository path of a configured HTTPS, SSH, or scp-style remote url on this forge.
    fn repository(&self, remote_url: &str) -> Option<String>;
    /// The web page of `repository`.
    fn repository_url(&self, repository: &str) -> String;
    /// The page showing lines `start..=end` of `path` at commit `sha` in `repository`.
    fn permalink(&self, repository: &str, sha: &str, path: &str, start: i64, end: i64) -> String;
    /// The lowercased host, the repository and the number of a pull request url, on any host.
    fn parse_pull_request_url(&self, url: &str) -> Option<(String, String, i64)>;
    /// The ref holding a pull request's head on the forge's git server.
    fn pull_request_head_ref(&self, number: i64) -> String;
    /// The url to clone a pull request's base repository from.
    fn clone_url(&self, pr: &PullRequest) -> String;
    /// Whether there is a token, so the network operations below can answer.
    fn connected(&self) -> bool;
    /// Said wherever a network operation is asked for without a token.
    fn no_token(&self) -> String;
    /// Where a token would come from, for the startup line of a run without one.
    fn token_sources(&self) -> String;
    /// Pull request `number` of `repository`, or none when it has no such pull request.
    fn pull_request<'a>(
        &'a self,
        repository: &'a str,
        number: i64,
        timeout: Option<Duration>,
    ) -> BoxFuture<'a, Result<Option<PullRequest>, ForgeError>>;
    /// The open pull requests into `repository` from a branch named `head` in any repository, into
    /// `base` when given.
    fn open_pull_requests<'a>(
        &'a self,
        repository: &'a str,
        head: &'a str,
        base: Option<&'a str>,
        timeout: Option<Duration>,
    ) -> BoxFuture<'a, Result<Vec<PullRequest>, ForgeError>>;
    /// The viewer's own draft review on pull request `number` of `repository`, read whole: a
    /// failed or incomplete read is an error, never a draft with comments missing.
    fn draft<'a>(&'a self, repository: &'a str, number: i64) -> BoxFuture<'a, Result<Draft, ForgeError>>;
    /// Creates the draft review `draft` lacks, on commit `commit`, holding `comments`. It stays a
    /// draft: the reviewer submits it on the forge.
    fn create_draft<'a>(
        &'a self,
        draft: &'a Draft,
        commit: &'a str,
        comments: &'a [ReviewComment],
    ) -> BoxFuture<'a, Result<(), ForgeError>>;
    /// Adds one comment to the draft review `draft` holds.
    fn add_draft_comment<'a>(
        &'a self,
        draft: &'a Draft,
        comment: &'a ReviewComment,
    ) -> BoxFuture<'a, Result<(), ForgeError>>;
    /// Rewrites the text of the draft comment `id` of `draft` where it sits.
    fn update_draft_comment<'a>(
        &'a self,
        draft: &'a Draft,
        id: &'a str,
        body: &'a str,
    ) -> BoxFuture<'a, Result<(), ForgeError>>;
}
