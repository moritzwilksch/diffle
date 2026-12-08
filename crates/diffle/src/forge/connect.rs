//! What every forge's setup shares: its hosts from the config file, and its token from the
//! environment or its command-line tool.
use std::collections::HashMap;
use std::time::Duration;

/// Web host `host` and the git hosts pointing at it: itself first, then every config entry (git
/// host → web host) that maps to it, sorted.
pub fn git_hosts(host: &str, config: &HashMap<String, String>) -> Vec<String> {
    let mut mapped: Vec<&String> = config.iter().filter(|(_, web)| *web == host).map(|(git, _)| git).collect();
    mapped.sort();
    let mut hosts = vec![host.to_owned()];
    hosts.extend(mapped.into_iter().filter(|git| *git != host).cloned());
    hosts
}

/// The web host behind `host` when it is `default` or in the config, as a git or a web host; none
/// for any other host.
pub fn web_host(host: String, default: &str, config: &HashMap<String, String>) -> Option<String> {
    let known = host == default || config.contains_key(&host) || config.values().any(|web| *web == host);
    known.then(|| config.get(&host).cloned().unwrap_or(host))
}

/// The first of `variables` set to a non-blank value, else what `cli` answers (`cli_name` says
/// where that came from): the token, and where it came from. None when neither has one.
pub async fn first_token<F: Future<Output = Option<String>>>(
    variables: &[&str],
    env: impl Fn(&str) -> Option<String>,
    cli: impl FnOnce() -> F,
    cli_name: &str,
) -> Option<(String, String)> {
    for &name in variables {
        if let Some(token) = env(name).map(|t| t.trim().to_owned()).filter(|t| !t.is_empty()) {
            return Some((token, name.to_owned()));
        }
    }
    cli().await.map(|token| (token, cli_name.to_owned()))
}

/// What `program args` prints, trimmed: none when it is missing, fails, prints nothing, or takes
/// longer than five seconds.
pub async fn cli_output(program: &str, args: &[&str]) -> Option<String> {
    let mut cmd = tokio::process::Command::new(program);
    cmd.args(args).stdin(std::process::Stdio::null()).kill_on_drop(true);
    let out = tokio::time::timeout(Duration::from_secs(5), cmd.output()).await.ok()?.ok()?;
    let text = String::from_utf8_lossy(&out.stdout).trim().to_owned();
    (out.status.success() && !text.is_empty()).then_some(text)
}
