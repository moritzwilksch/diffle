//! GitLab as a run's forge: which GitLab, its token and REST client, its merge requests and draft
//! notes.
pub mod client;
pub mod draft_notes;
pub mod hosts;
pub mod merge_requests;
pub mod positions;

use std::sync::Arc;
use std::time::Duration;

use futures::future::BoxFuture;

use self::client::{GitlabClient, HttpClient, TOKEN_VARIABLES, no_token, resolve_token};
use self::draft_notes::DiffContext;
use self::hosts::{GitlabInstance, gitlab_repository, parse_mr_url};
use crate::error::{ForgeError, Result};
use crate::forge::{Draft, Forge, PullRequest, ReviewComment};

/// One GitLab (gitlab.com or a self-managed instance), with a REST client when there is a token.
pub struct Gitlab {
    pub instance: GitlabInstance,
    rest: Option<Arc<dyn GitlabClient>>,
    /// The diff the last export positioned its notes in, by merge request; a new export drops it.
    context: tokio::sync::Mutex<Option<(String, Arc<DiffContext>)>>,
}

impl Gitlab {
    pub fn new(instance: GitlabInstance, rest: Option<Arc<dyn GitlabClient>>) -> Self {
        Self { instance, rest, context: tokio::sync::Mutex::new(None) }
    }

    /// `instance` with the token found for it, and where the token came from; without a token,
    /// GitLab's features are off rather than failing later.
    pub async fn connect(instance: GitlabInstance) -> Result<(Self, Option<String>)> {
        let env = |name: &str| std::env::var(name).ok();
        let Some((token, source)) = resolve_token(&instance.host, env).await else {
            return Ok((Self::new(instance, None), None));
        };
        let rest = HttpClient::new(token, &instance.api_base_url())?;
        Ok((Self::new(instance, Some(Arc::new(rest))), Some(source)))
    }

    fn rest(&self) -> Result<&dyn GitlabClient, ForgeError> {
        self.rest.as_deref().ok_or_else(|| ForgeError::conflict(self.no_token()))
    }

    /// The diff to position notes in on `draft`'s merge request, read once per export.
    async fn context(&self, draft: &Draft) -> Result<Arc<DiffContext>, ForgeError> {
        let mut cached = self.context.lock().await;
        if let Some((id, context)) = cached.as_ref()
            && *id == draft.pull_request_id
        {
            return Ok(context.clone());
        }
        let context = Arc::new(draft_notes::diff_context(self.rest()?, &draft.pull_request_id).await?);
        *cached = Some((draft.pull_request_id.clone(), context.clone()));
        Ok(context)
    }
}

impl Forge for Gitlab {
    fn name(&self) -> &'static str {
        "GitLab"
    }

    fn host(&self) -> &str {
        &self.instance.host
    }

    fn label(&self) -> (&'static str, String) {
        let host = &self.instance.host;
        ("🦊", if host == "gitlab.com" { "gitlab".to_owned() } else { format!("gitlab {host}") })
    }

    fn serves(&self, host: &str) -> bool {
        self.instance.git_hosts.iter().any(|h| h == host)
    }

    fn repository(&self, remote_url: &str) -> Option<String> {
        gitlab_repository(remote_url, &self.instance)
    }

    fn repository_url(&self, repository: &str) -> String {
        self.instance.repository_url(repository)
    }

    fn permalink(&self, repository: &str, sha: &str, path: &str, start: i64, end: i64) -> String {
        self.instance.permalink(repository, sha, path, start, end)
    }

    fn parse_pull_request_url(&self, url: &str) -> Option<(String, String, i64)> {
        parse_mr_url(url)
    }

    fn pull_request_head_ref(&self, number: i64) -> String {
        format!("refs/merge-requests/{number}/head")
    }

    fn clone_url(&self, pr: &PullRequest) -> String {
        pr.url[..pr.url.find("/-/merge_requests/").unwrap_or(pr.url.len())].to_owned()
    }

    fn connected(&self) -> bool {
        self.rest.is_some()
    }

    fn no_token(&self) -> String {
        no_token(&self.instance.host)
    }

    fn token_sources(&self) -> String {
        format!("{} or glab config get token --host {}", TOKEN_VARIABLES.join(", "), self.instance.host)
    }

    fn pull_request<'a>(
        &'a self,
        repository: &'a str,
        number: i64,
        timeout: Option<Duration>,
    ) -> BoxFuture<'a, Result<Option<PullRequest>, ForgeError>> {
        Box::pin(async move { merge_requests::merge_request(self.rest()?, repository, number, timeout).await })
    }

    fn open_pull_requests<'a>(
        &'a self,
        repository: &'a str,
        head: &'a str,
        base: Option<&'a str>,
        timeout: Option<Duration>,
    ) -> BoxFuture<'a, Result<Vec<PullRequest>, ForgeError>> {
        Box::pin(
            async move { merge_requests::open_merge_requests(self.rest()?, repository, head, base, timeout).await },
        )
    }

    fn draft<'a>(&'a self, repository: &'a str, number: i64) -> BoxFuture<'a, Result<Draft, ForgeError>> {
        Box::pin(async move {
            // A new export positions its notes in the diff as it is now.
            *self.context.lock().await = None;
            draft_notes::draft(self.rest()?, repository, number).await
        })
    }

    fn create_draft<'a>(
        &'a self,
        draft: &'a Draft,
        commit: &'a str,
        comments: &'a [ReviewComment],
    ) -> BoxFuture<'a, Result<(), ForgeError>> {
        Box::pin(async move {
            let context = self.context(draft).await?;
            if context.refs.head != commit {
                return Err(ForgeError::conflict("The merge request moved on; refresh, then export again"));
            }
            draft_notes::add_all(self.rest()?, &draft.pull_request_id, &context, comments).await
        })
    }

    fn add_draft_comment<'a>(
        &'a self,
        draft: &'a Draft,
        comment: &'a ReviewComment,
    ) -> BoxFuture<'a, Result<(), ForgeError>> {
        Box::pin(async move {
            let context = self.context(draft).await?;
            draft_notes::add(self.rest()?, &draft.pull_request_id, &context, comment).await
        })
    }

    fn update_draft_comment<'a>(
        &'a self,
        draft: &'a Draft,
        id: &'a str,
        body: &'a str,
    ) -> BoxFuture<'a, Result<(), ForgeError>> {
        Box::pin(async move { draft_notes::update(self.rest()?, &draft.pull_request_id, id, body).await })
    }
}
