//! The repository a run reviews, and the forge it talks to: local, or a clone for a foreign pull request.
use std::path::Path;
use std::sync::Arc;

use crate::error::{Error, ForgeError, GitErrorKind, Result};
use crate::forge::Forge;
use crate::forge::pulls::view_pr;
use crate::git::GitRepo;
use crate::github::Github;
use crate::gitlab::Gitlab;
use crate::mode::resolve::remote_points_at;
use crate::protocol::EnterRequest;
use crate::protocol::UserConfig;

pub struct Opened {
    pub repo: Arc<GitRepo>,
    pub forge: Arc<dyn Forge>,
    /// Where the token came from, for the startup line.
    pub token_source: Option<String>,
    /// A foreign pull request's disposable clone, removed when the run drops it.
    pub clone: Option<tempfile::TempDir>,
}

fn is_url(selector: &str) -> bool {
    let lower = selector.to_lowercase();
    lower.starts_with("http://") || lower.starts_with("https://")
}

/// Opens what `req` reviews from `cwd`. Foreign pull requests live in a disposable clone, never in
/// the caller's object database; `req` then names the pull request by url, so a numberless or
/// branch selector stays tied to it.
pub async fn open_review_repository(req: &mut EnterRequest, cwd: &Path, config: &UserConfig) -> Result<Opened> {
    let selector = match &*req {
        EnterRequest::Pr { pr } => pr.clone(),
        _ => None,
    };
    open_review_repository_with(req, cwd, async |local| connect_forge(config, local, selector.as_deref()).await).await
}

/// `open_review_repository`, finding the run's forge through `connect` from the local repository,
/// when there is one. Test seam.
pub async fn open_review_repository_with(
    req: &mut EnterRequest,
    cwd: &Path,
    connect: impl AsyncFnOnce(Option<&GitRepo>) -> Result<(Arc<dyn Forge>, Option<String>)>,
) -> Result<Opened> {
    let selector = match &*req {
        EnterRequest::Pr { pr } => pr.clone(),
        _ => None,
    };
    let local = match GitRepo::open(cwd).await {
        Ok(repo) => Some(repo),
        // Outside a repository only a pull request url can say what to review.
        Err(Error::Git(e)) if e.kind == GitErrorKind::NotRepository && selector.as_deref().is_some_and(is_url) => None,
        Err(e) => return Err(e),
    };
    let (forge, token_source) = connect(local.as_ref()).await?;
    let opened = |repo: GitRepo, forge: Arc<dyn Forge>, clone| Opened {
        repo: Arc::new(repo),
        forge,
        token_source: token_source.clone(),
        clone,
    };
    let EnterRequest::Pr { pr } = req else {
        return Ok(opened(local.expect("a repository outside pr mode"), forge, None));
    };
    if !forge.connected() {
        return Err(ForgeError::conflict(forge.no_token()).into());
    }
    let found = view_pr(pr.as_deref(), local.as_ref(), forge.as_ref(), None).await?;
    if let Some(local) = local {
        let remotes = local.remotes().await?;
        if remotes.iter().any(|r| remote_points_at(&r.url, &found.repository)) {
            return Ok(opened(local, forge, None));
        }
    }
    let dir = tempfile::Builder::new().prefix("diffle-pr-").tempdir()?;
    let repo = GitRepo::clone_into(&forge.clone_url(&found), dir.path()).await?;
    *pr = Some(found.url.clone());
    Ok(opened(repo, forge, Some(dir)))
}

/// The run's one forge, from the pull request url, the remotes and the config, and its one token
/// lookup. Each forge's detection is asked in turn; GitHub's, which always answers, comes last.
async fn connect_forge(
    config: &UserConfig,
    local: Option<&GitRepo>,
    selector: Option<&str>,
) -> Result<(Arc<dyn Forge>, Option<String>)> {
    if let Some(instance) = crate::gitlab::hosts::choose_instance(&config.gitlab_hosts, local, selector).await {
        let (gitlab, source) = Gitlab::connect(instance).await?;
        return Ok((Arc::new(gitlab), source));
    }
    let instance = crate::github::hosts::choose_instance(&config.github_hosts, local, selector).await;
    let (github, source) = Github::connect(instance).await?;
    Ok((Arc::new(github), source))
}
