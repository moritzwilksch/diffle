//! A GitLab that answers REST requests by method and path.
use std::sync::{Arc, Mutex};
use std::time::Duration;

use diffle::error::ForgeError;
use diffle::forge::Forge;
use diffle::gitlab::Gitlab;
use diffle::gitlab::client::{GitlabClient, Response};
use diffle::gitlab::hosts::GitlabInstance;
use futures::future::BoxFuture;
use reqwest::Method;
use serde_json::Value;

type Handler = Arc<dyn Fn(&str, &str, Option<&Value>) -> (u16, Value) + Send + Sync>;

/// One recorded request.
#[derive(Clone, Debug)]
pub struct Call {
    pub method: String,
    pub path: String,
    pub body: Option<Value>,
}

/// Answers each request through `handler` with a status and a body; records every request.
#[derive(Clone)]
pub struct FakeGitlab {
    calls: Arc<Mutex<Vec<Call>>>,
    handler: Handler,
}

impl FakeGitlab {
    pub fn new(handler: impl Fn(&str, &str, Option<&Value>) -> (u16, Value) + Send + Sync + 'static) -> Self {
        Self { calls: Arc::default(), handler: Arc::new(handler) }
    }

    pub fn calls(&self) -> Vec<Call> {
        self.calls.lock().unwrap().clone()
    }

    /// `METHOD path` of every recorded request.
    pub fn requests(&self) -> Vec<String> {
        self.calls().iter().map(|c| format!("{} {}", c.method, c.path)).collect()
    }

    /// The bodies of the requests made with `method`.
    pub fn bodies(&self, method: &str) -> Vec<Value> {
        self.calls().into_iter().filter(|c| c.method == method).filter_map(|c| c.body).collect()
    }

    /// A run's forge: gitlab.com, answered by this GitLab.
    pub fn forge(&self) -> Arc<dyn Forge> {
        Arc::new(Gitlab::new(GitlabInstance::gitlab_com(), Some(Arc::new(self.clone()))))
    }
}

impl GitlabClient for FakeGitlab {
    fn request(
        &self,
        method: Method,
        path: &str,
        body: Option<Value>,
        _: Option<Duration>,
    ) -> BoxFuture<'_, Result<Response, ForgeError>> {
        let (status, answer) = (self.handler)(method.as_str(), path, body.as_ref());
        self.calls.lock().unwrap().push(Call { method: method.to_string(), path: path.to_owned(), body });
        Box::pin(async move { Ok(Response { status, body: answer, next_page: None }) })
    }
}
