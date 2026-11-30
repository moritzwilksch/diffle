//! GitHub as a run's forge: which GitHub, its token and GraphQL client, its pull requests and
//! pending reviews.
pub mod client;
pub mod hosts;
pub mod pending_review;
pub mod pulls;

use std::sync::Arc;
use std::time::Duration;

use futures::future::BoxFuture;

use self::client::{GithubClient, HttpClient, no_token, resolve_token, token_variables};
use self::hosts::{GithubInstance, github_repository};
use crate::error::{ForgeError, Result};
use crate::forge::{Draft, Forge, PullRequest, ReviewComment};

/// One GitHub (github.com, a GitHub Enterprise Server, or a GHE.com tenant), with a GraphQL client
/// when there is a token for it.
pub struct Github {
    pub instance: GithubInstance,
    graphql: Option<Arc<dyn GithubClient>>,
}

impl Github {
    pub fn new(instance: GithubInstance, graphql: Option<Arc<dyn GithubClient>>) -> Self {
        Self { instance, graphql }
    }

    /// github.com without a token: what a run that never configured GitHub sees.
    pub fn tokenless() -> Self {
        Self::new(GithubInstance::github_com(), None)
    }

    /// `instance` with the token found for it, and where the token came from; without a token,
    /// GitHub's features are off rather than failing later. `GITHUB_API_URL`, as Actions sets it,
    /// names the API outright.
    pub async fn connect(instance: GithubInstance) -> Result<(Self, Option<String>)> {
        let env = |name: &str| std::env::var(name).ok();
        let Some((token, source)) = resolve_token(&instance.host, env).await else {
            return Ok((Self::new(instance, None), None));
        };
        let base = env("GITHUB_API_URL").filter(|u| !u.is_empty()).unwrap_or_else(|| instance.api_base_url());
        let graphql = HttpClient::new(token, &base)?;
        Ok((Self::new(instance, Some(Arc::new(graphql))), Some(source)))
    }

    fn graphql(&self) -> Result<&dyn GithubClient, ForgeError> {
        self.graphql.as_deref().ok_or_else(|| ForgeError::conflict(self.no_token()))
    }
}

impl Forge for Github {
    fn name(&self) -> &'static str {
        "GitHub"
    }

    fn host(&self) -> &str {
        &self.instance.host
    }

    fn label(&self) -> (&'static str, String) {
        let host = &self.instance.host;
        ("🐙", if host == "github.com" { "github".to_owned() } else { format!("github {host}") })
    }

    fn serves(&self, host: &str) -> bool {
        self.instance.git_hosts.iter().any(|h| h == host)
    }

    fn repository(&self, remote_url: &str) -> Option<String> {
        github_repository(remote_url, &self.instance)
    }

    fn repository_url(&self, repository: &str) -> String {
        self.instance.repository_url(repository)
    }

    fn permalink(&self, repository: &str, sha: &str, path: &str, start: i64, end: i64) -> String {
        self.instance.permalink(repository, sha, path, start, end)
    }

    fn parse_pull_request_url(&self, url: &str) -> Option<(String, String, i64)> {
        pulls::parse_pr_url(url)
    }

    fn pull_request_head_ref(&self, number: i64) -> String {
        format!("refs/pull/{number}/head")
    }

    fn clone_url(&self, pr: &PullRequest) -> String {
        pr.url[..pr.url.find("/pull/").unwrap_or(pr.url.len())].to_owned()
    }

    fn connected(&self) -> bool {
        self.graphql.is_some()
    }

    fn no_token(&self) -> String {
        no_token(&self.instance.host)
    }

    fn token_sources(&self) -> String {
        let host = &self.instance.host;
        format!("{} or gh auth token --hostname {host}", token_variables(host).join(", "))
    }

    fn pull_request<'a>(
        &'a self,
        repository: &'a str,
        number: i64,
        timeout: Option<Duration>,
    ) -> BoxFuture<'a, Result<Option<PullRequest>, ForgeError>> {
        Box::pin(async move { pulls::pull_request(self.graphql()?, repository, number, timeout).await })
    }

    fn open_pull_requests<'a>(
        &'a self,
        repository: &'a str,
        head: &'a str,
        base: Option<&'a str>,
        timeout: Option<Duration>,
    ) -> BoxFuture<'a, Result<Vec<PullRequest>, ForgeError>> {
        Box::pin(async move { pulls::open_pull_requests(self.graphql()?, repository, head, base, timeout).await })
    }

    fn draft<'a>(&'a self, repository: &'a str, number: i64) -> BoxFuture<'a, Result<Draft, ForgeError>> {
        Box::pin(async move { pending_review::draft(self.graphql()?, repository, number).await })
    }

    fn create_draft<'a>(
        &'a self,
        draft: &'a Draft,
        commit: &'a str,
        comments: &'a [ReviewComment],
    ) -> BoxFuture<'a, Result<(), ForgeError>> {
        Box::pin(async move {
            pending_review::create_review(self.graphql()?, &draft.pull_request_id, commit, comments).await
        })
    }

    fn add_draft_comment<'a>(
        &'a self,
        draft: &'a Draft,
        comment: &'a ReviewComment,
    ) -> BoxFuture<'a, Result<(), ForgeError>> {
        Box::pin(async move {
            let Some(review_id) = draft.review_id.as_deref() else {
                return Err(ForgeError::new("no pending review to add the comment to", 502));
            };
            pending_review::add_thread(self.graphql()?, review_id, comment).await
        })
    }

    fn update_draft_comment<'a>(
        &'a self,
        _: &'a Draft,
        id: &'a str,
        body: &'a str,
    ) -> BoxFuture<'a, Result<(), ForgeError>> {
        Box::pin(async move { pending_review::update_comment(self.graphql()?, id, body).await })
    }
}
