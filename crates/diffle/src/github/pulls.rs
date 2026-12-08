//! Pull requests over GitHub's GraphQL API, and GitHub's pull request urls.
use std::sync::LazyLock;
use std::time::Duration;

use regex::Regex;
use serde_json::{Value, json};

use super::client::GithubClient;
use crate::error::ForgeError;
use crate::forge::PullRequest;
use crate::protocol::GithubPullRequestState;

const PR_FIELDS: &str =
    "number url title state isDraft baseRefOid baseRefName headRefName headRefOid headRepository{name owner{login}}";

static PR_URL: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?i)^https?://([^/?#]+)/([^/]+)/([^/]+)/pull/(\d+)(?:[/?#]|$)").unwrap());

/// The lowercased host, `owner/repo` and number of a pull request url.
pub fn parse_pr_url(url: &str) -> Option<(String, String, i64)> {
    let m = PR_URL.captures(url)?;
    let host = m[1].rsplit_once('@').map_or(&m[1], |(_, h)| h).to_lowercase();
    Some((host, format!("{}/{}", &m[2], &m[3]), m[4].parse().ok()?))
}

/// `owner` and `repo` of `owner/repo`, as GraphQL takes them.
pub fn split(repository: &str) -> (&str, &str) {
    repository.split_once('/').unwrap_or((repository, ""))
}

pub async fn pull_request(
    github: &dyn GithubClient,
    repository: &str,
    number: i64,
    timeout: Option<Duration>,
) -> Result<Option<PullRequest>, ForgeError> {
    let (owner, repo) = split(repository);
    let query = format!(
        "query($owner:String!,$repo:String!,$number:Int!){{repository(owner:$owner,name:$repo){{pullRequest(number:$number){{{PR_FIELDS}}}}}}}"
    );
    let data = github.graphql(&query, json!({ "owner": owner, "repo": repo, "number": number }), timeout).await?;
    data.pointer("/repository/pullRequest").filter(|v| !v.is_null()).map(parse_pull_request).transpose()
}

/// Open pull requests of `repository` whose head is the named branch, from any head repository,
/// into `base` if given.
pub async fn open_pull_requests(
    github: &dyn GithubClient,
    repository: &str,
    head: &str,
    base: Option<&str>,
    timeout: Option<Duration>,
) -> Result<Vec<PullRequest>, ForgeError> {
    let (owner, repo) = split(repository);
    let query = format!(
        "query($owner:String!,$repo:String!,$head:String!,$base:String){{repository(owner:$owner,name:$repo){{pullRequests(headRefName:$head,baseRefName:$base,states:[OPEN],first:100){{nodes{{{PR_FIELDS}}}}}}}}}"
    );
    let vars = json!({ "owner": owner, "repo": repo, "head": head, "base": base });
    let data = github.graphql(&query, vars, timeout).await?;
    let Some(nodes) = data.pointer("/repository/pullRequests/nodes").and_then(Value::as_array) else {
        return Err(ForgeError::new("unexpected pull request data from GitHub", 502));
    };
    nodes.iter().map(parse_pull_request).collect()
}

/// A pull request node, with the base repository read from its url.
fn parse_pull_request(node: &Value) -> Result<PullRequest, ForgeError> {
    let unexpected = || ForgeError::new("unexpected pull request data from GitHub", 502);
    let text = |key: &str| node.get(key).and_then(Value::as_str).map(str::to_owned).ok_or_else(unexpected);
    let state = match text("state")?.as_str() {
        "OPEN" => GithubPullRequestState::Open,
        "CLOSED" => GithubPullRequestState::Closed,
        "MERGED" => GithubPullRequestState::Merged,
        _ => return Err(unexpected()),
    };
    let head_repository = match node.get("headRepository") {
        Some(Value::Null) => None,
        Some(source) => {
            let name = source.get("name").and_then(Value::as_str).ok_or_else(unexpected)?;
            let login = source.pointer("/owner/login").and_then(Value::as_str).ok_or_else(unexpected)?;
            Some(format!("{login}/{name}"))
        }
        None => return Err(unexpected()),
    };
    let url = text("url")?;
    let (_, repository, _) = parse_pr_url(&url)
        .ok_or_else(|| ForgeError::new(format!("cannot read the repository from the pull request url: {url}"), 502))?;
    Ok(PullRequest {
        repository,
        number: node.get("number").and_then(Value::as_i64).ok_or_else(unexpected)?,
        title: text("title")?,
        state,
        is_draft: node.get("isDraft").and_then(Value::as_bool).ok_or_else(unexpected)?,
        base_ref_oid: text("baseRefOid")?,
        base_ref_name: text("baseRefName")?,
        head_ref_name: text("headRefName")?,
        head_ref_oid: text("headRefOid")?,
        head_repository,
        url,
    })
}
