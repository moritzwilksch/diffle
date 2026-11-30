//! The transport under every GitLab request diffle makes: REST v4 over HTTPS, with a token from
//! the environment or `glab`.
use std::time::Duration;

use futures::future::BoxFuture;
use reqwest::Method;
use reqwest::header::{AUTHORIZATION, HeaderValue};
use serde_json::Value;

use crate::error::ForgeError;

/// The environment variables holding a GitLab token, in the order diffle reads them, as glab does.
pub const TOKEN_VARIABLES: [&str; 2] = ["GITLAB_TOKEN", "GITLAB_ACCESS_TOKEN"];

/// Said wherever a GitLab feature is asked for without a token for `host`.
pub fn no_token(host: &str) -> String {
    format!("No GitLab token for {host}: set GITLAB_TOKEN or sign in with glab auth login --hostname {host}")
}

/// The token for `host` and where it came from: its environment variables, then the one `glab`
/// holds. None when neither has one: diffle then runs without GitLab.
pub async fn resolve_token(host: &str, env: impl Fn(&str) -> Option<String>) -> Option<(String, String)> {
    resolve_token_with(env, || async move { glab_token(host).await }).await
}

/// `resolve_token` with `glab` standing in for `glab config get token --host <host>`. Test seam.
pub async fn resolve_token_with<F: Future<Output = Option<String>>>(
    env: impl Fn(&str) -> Option<String>,
    glab: impl FnOnce() -> F,
) -> Option<(String, String)> {
    for name in TOKEN_VARIABLES {
        if let Some(token) = env(name).map(|t| t.trim().to_owned()).filter(|t| !t.is_empty()) {
            return Some((token, name.to_owned()));
        }
    }
    glab().await.map(|token| (token, "glab config get token".to_owned()))
}

/// `glab`'s stored token for `host`, or none when glab is missing, signed out, or slow.
async fn glab_token(host: &str) -> Option<String> {
    let mut cmd = tokio::process::Command::new("glab");
    cmd.args(["config", "get", "token", "--host", host]).stdin(std::process::Stdio::null()).kill_on_drop(true);
    let out = tokio::time::timeout(Duration::from_secs(5), cmd.output()).await.ok()?.ok()?;
    let token = String::from_utf8_lossy(&out.stdout).trim().to_owned();
    (out.status.success() && !token.is_empty()).then_some(token)
}

/// One answer: its HTTP status, its JSON body (null when empty), and the next page, if any.
pub struct Response {
    pub status: u16,
    pub body: Value,
    pub next_page: Option<u32>,
}

/// The transport the rest of the server knows: one request under the API root, answered whatever
/// its status. Tests answer requests by path instead.
pub trait GitlabClient: Send + Sync {
    /// `method` on `path` (`projects/…`, with its query), with `body` as JSON.
    fn request(
        &self,
        method: Method,
        path: &str,
        body: Option<Value>,
        timeout: Option<Duration>,
    ) -> BoxFuture<'_, Result<Response, ForgeError>>;
}

/// The real client: reqwest, which reads `HTTPS_PROXY`, `HTTP_PROXY` and `NO_PROXY` as git does.
pub struct HttpClient {
    http: reqwest::Client,
    base: String,
    auth: HeaderValue,
}

impl HttpClient {
    /// A client for the API root `base_url`, such as `https://gitlab.com/api/v4`.
    pub fn new(token: String, base_url: &str) -> Result<Self, ForgeError> {
        let fail = |e: &dyn std::fmt::Display| ForgeError::new(format!("cannot set up the GitLab client: {e}"), 400);
        // Bearer takes personal access tokens and glab's OAuth tokens alike.
        let mut auth = HeaderValue::try_from(format!("Bearer {token}")).map_err(|e| fail(&e))?;
        auth.set_sensitive(true);
        let http = reqwest::Client::builder().user_agent(crate::USER_AGENT).build().map_err(|e| fail(&e))?;
        Ok(Self { http, base: base_url.trim_end_matches('/').to_owned(), auth })
    }
}

impl GitlabClient for HttpClient {
    fn request(
        &self,
        method: Method,
        path: &str,
        body: Option<Value>,
        timeout: Option<Duration>,
    ) -> BoxFuture<'_, Result<Response, ForgeError>> {
        let mut request = self.http.request(method, format!("{}/{path}", self.base)).header(AUTHORIZATION, &self.auth);
        if let Some(body) = body {
            request = request.json(&body);
        }
        if let Some(t) = timeout {
            request = request.timeout(t);
        }
        Box::pin(async move {
            let unreachable = |e: reqwest::Error| {
                let what = if e.is_timeout() { "did not answer in time" } else { "cannot be reached" };
                ForgeError::new(format!("GitLab {what}: {e}"), 502)
            };
            let answer = request.send().await.map_err(unreachable)?;
            let status = answer.status().as_u16();
            let next_page =
                answer.headers().get("x-next-page").and_then(|v| v.to_str().ok()).and_then(|v| v.parse().ok());
            let text = answer.text().await.map_err(unreachable)?;
            let body =
                if text.trim().is_empty() { Value::Null } else { serde_json::from_str(&text).unwrap_or(Value::Null) };
            Ok(Response { status, body, next_page })
        })
    }
}

/// The body of a successful answer. A rejected token or a missing resource is the user's to fix
/// (409); anything else is GitLab's (502).
pub fn ok(r: Response) -> Result<Value, ForgeError> {
    if (200..300).contains(&r.status) {
        return Ok(r.body);
    }
    let detail = match r.body.get("message").or_else(|| r.body.get("error")) {
        Some(Value::String(s)) => s.clone(),
        Some(other) => other.to_string(),
        None => "no message".to_owned(),
    };
    Err(match r.status {
        401 => ForgeError::conflict(format!("GitLab rejected the token (401): {detail}")),
        403 | 404 => ForgeError::conflict(format!("GitLab {}: {detail}", r.status)),
        status => ForgeError::new(format!("GitLab {status}: {detail}"), 502),
    })
}
