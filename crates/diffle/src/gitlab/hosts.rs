//! Which GitLab a run talks to, which remotes point at it, and the urls it names things by.
use std::collections::{BTreeSet, HashMap};
use std::sync::LazyLock;

use regex::Regex;

use crate::git::GitRepo;

/// The one GitLab a run talks to: gitlab.com or a self-managed instance.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct GitlabInstance {
    /// Web host: merge request urls, the UI, the API, `glab config get token --host`.
    pub host: String,
    /// Hosts of remote urls that point at it; the web host is always one.
    pub git_hosts: Vec<String>,
}

impl GitlabInstance {
    pub fn gitlab_com() -> Self {
        Self { host: "gitlab.com".into(), git_hosts: vec!["gitlab.com".into()] }
    }

    pub fn api_base_url(&self) -> String {
        format!("https://{}/api/v4", self.host)
    }

    /// The web page of project `repository` (`group/…/project`).
    pub fn repository_url(&self, repository: &str) -> String {
        format!("https://{}/{repository}", self.host)
    }

    /// The page showing lines `start..=end` of `path` at commit `sha`; each path segment is escaped.
    pub fn permalink(&self, repository: &str, sha: &str, path: &str, start: i64, end: i64) -> String {
        let mut url = url::Url::parse(&self.repository_url(repository)).expect("a valid host");
        url.path_segments_mut().expect("an http url").extend(["-", "blob", sha]).extend(path.split('/'));
        url.set_fragment(Some(&if start == end { format!("L{start}") } else { format!("L{start}-{end}") }));
        url.into()
    }

    /// The instance whose web host is `host`, plus every `gitlabHosts` entry that maps to it.
    fn at(host: &str, gitlab_hosts: &HashMap<String, String>) -> Self {
        let mut git_hosts = vec![host.to_owned()];
        let mut mapped: Vec<&String> =
            gitlab_hosts.iter().filter(|(_, web)| *web == host).map(|(git, _)| git).collect();
        mapped.sort();
        for git in mapped {
            if !git_hosts.contains(git) {
                git_hosts.push(git.clone());
            }
        }
        Self { host: host.to_owned(), git_hosts }
    }
}

/// A project path has a namespace and a name, and namespaces nest: `group/sub/project`.
static REMOTE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(
        r"(?i)^(?:(?:https?|ssh|git\+ssh)://(?:[^/@]+@)?([^/:]+)(?::\d+)?/|(?:[^/@]+@)?([^/:]+):)((?:[^/]+/)+[^/]+?)/?$",
    )
    .unwrap()
});
static MR_URL: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?i)^https?://([^/?#]+)/(.+?)/-/merge_requests/(\d+)(?:[/?#]|$)").unwrap());

fn parse_remote(url: &str) -> Option<(String, String)> {
    let m = REMOTE.captures(url)?;
    let host = m.get(1).or_else(|| m.get(2))?.as_str().to_lowercase();
    let path = &m[3];
    Some((host, path.strip_suffix(".git").unwrap_or(path).to_owned()))
}

/// The project path of a configured HTTPS, SSH, or scp-style remote url on `instance`.
pub fn gitlab_repository(url: &str, instance: &GitlabInstance) -> Option<String> {
    let (host, repository) = parse_remote(url)?;
    instance.git_hosts.contains(&host).then_some(repository)
}

/// The lowercased host, the project path and the iid of a merge request url.
pub fn parse_mr_url(url: &str) -> Option<(String, String, i64)> {
    let m = MR_URL.captures(url)?;
    let host = m[1].rsplit_once('@').map_or(&m[1], |(_, h)| h).to_lowercase();
    Some((host, m[2].to_owned(), m[3].parse().ok()?))
}

/// The GitLab a run talks to, when it talks to one: the merge request url's host, else origin's,
/// when that is gitlab.com or a configured git or web host. Any other run is left to other forges.
pub async fn choose_instance(
    gitlab_hosts: &HashMap<String, String>,
    repo: Option<&GitRepo>,
    selector: Option<&str>,
) -> Option<GitlabInstance> {
    let known: BTreeSet<&str> = std::iter::once("gitlab.com")
        .chain(gitlab_hosts.keys().map(String::as_str))
        .chain(gitlab_hosts.values().map(String::as_str))
        .collect();
    let web = |host: String| known.contains(host.as_str()).then(|| gitlab_hosts.get(&host).cloned().unwrap_or(host));
    // A url names its forge outright: a merge request on a GitLab, or anything else on another.
    if let Some(selector) = selector.filter(|s| s.to_lowercase().starts_with("http")) {
        return parse_mr_url(selector).and_then(|(host, _, _)| web(host)).map(|h| GitlabInstance::at(&h, gitlab_hosts));
    }
    let remotes = match repo {
        Some(repo) => repo.remotes().await.unwrap_or_default(),
        None => Vec::new(),
    };
    let origin = remotes.iter().find(|r| r.name == "origin").and_then(|r| parse_remote(&r.url));
    origin.and_then(|(host, _)| web(host)).map(|h| GitlabInstance::at(&h, gitlab_hosts))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_nested_project_paths_from_remote_and_merge_request_urls() {
        let com = GitlabInstance::gitlab_com();
        for url in ["https://gitlab.com/g/sub/r.git", "git@gitlab.com:g/sub/r", "ssh://git@gitlab.com:22/g/sub/r/"] {
            assert_eq!(gitlab_repository(url, &com).as_deref(), Some("g/sub/r"), "{url}");
        }
        assert_eq!(gitlab_repository("https://github.com/o/r", &com), None);
        let mr = parse_mr_url("https://gitlab.com/g/sub/r/-/merge_requests/7/diffs");
        assert_eq!(mr, Some(("gitlab.com".into(), "g/sub/r".into(), 7)));
        assert_eq!(
            com.permalink("g/r", "abc", "src/a b.rs", 3, 5),
            "https://gitlab.com/g/r/-/blob/abc/src/a%20b.rs#L3-5"
        );
    }
}
