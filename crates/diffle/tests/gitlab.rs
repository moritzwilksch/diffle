//! GitLab as a run's forge: which GitLab, merge requests named and fetched, and threads exported as
//! the viewer's draft notes, positioned in the merge request's diff.
use crate::common;

use std::collections::HashMap;

use common::gitlab::FakeGitlab;
use common::pr::{Fixture, as_git_url};
use common::{TestRepo, git_in};
use diffle::error::{Error, ForgeError};
use diffle::forge::pulls::view_pr;
use diffle::forge::review::{ExportInput, ReviewExporter};
use diffle::gitlab::client::resolve_token_with;
use diffle::gitlab::hosts::{GitlabInstance, choose_instance};
use diffle::mode::resolve::{remote_points_at, resolve_review};
use diffle::protocol::{
    CommentAnchor, CommentMessage, CommentThread, EnterRequest, GithubExportResponse, GithubPullRequest,
    GithubPullRequestState, Review, Side,
};
use serde_json::{Value, json};

const MR_URL: &str = "https://gitlab.com/g/sub/r/-/merge_requests/7";
const MR_PATH: &str = "projects/g%2Fsub%2Fr/merge_requests/7";
/// a.rs: line 3 of the old side became lines 3–4 of the new; the second hunk shifts nothing more.
const DIFF: &str = "@@ -2,4 +2,5 @@ fn a\n keep\n-gone\n+new one\n+new two\n keep too\n@@ -20,2 +21,2 @@\n x\n-y\n+z\n";

/// Merge request 7 as GitLab answers it, with `over` replacing fields.
fn mr(url: &str, base: &str, head: &str, over: Value) -> Value {
    let mut mr = json!({
        "iid": 7, "web_url": url, "title": "Improve feature", "state": "opened", "draft": false,
        "source_branch": "feat", "target_branch": "main", "source_project_id": 1, "target_project_id": 1,
        "diff_refs": { "base_sha": base, "start_sha": base, "head_sha": head },
    });
    for (key, value) in over.as_object().unwrap() {
        mr[key] = value.clone();
    }
    mr
}

/// The fixture's clone with origin reading as gitlab.com/o/r, and merge request 7 published there.
fn on_gitlab(f: &Fixture) {
    git_in(&f.origin, &["update-ref", "refs/merge-requests/7/head", &f.head]);
    git_in(&f.local, &["remote", "set-url", "origin", "https://gitlab.com/o/r"]);
    git_in(&f.local, &["config", &format!("url.{}.insteadOf", as_git_url(&f.origin)), "https://gitlab.com/o/r"]);
}

/// A GitLab knowing merge request 7 of o/r, from branch feat.
fn knows_o_r(f: &Fixture) -> FakeGitlab {
    let mr = mr("https://gitlab.com/o/r/-/merge_requests/7", &f.merge_base, &f.head, json!({}));
    FakeGitlab::new(move |_, path, _| match path {
        "projects/o%2Fr/merge_requests/7" => (200, mr.clone()),
        p if p.starts_with("projects/o%2Fr/merge_requests?state=opened") => (200, json!([{ "iid": 7 }])),
        _ => (404, json!({ "message": "404 Not found" })),
    })
}

#[tokio::test]
async fn names_a_merge_request_by_number_url_and_branch() {
    let f = Fixture::new();
    on_gitlab(&f);
    let (repo, gitlab) = (f.repo().await, knows_o_r(&f));
    let forge = gitlab.forge();
    for selector in ["7", "!7", "https://gitlab.com/o/r/-/merge_requests/7", "feat"] {
        let pr = view_pr(Some(selector), Some(&repo), forge.as_ref(), None).await.unwrap();
        let read = (pr.repository.as_str(), pr.number, pr.head_repository.as_deref(), pr.base_ref_name.as_str());
        assert_eq!(read, ("o/r", 7, Some("o/r"), "main"), "{selector}");
        assert_eq!((pr.base_ref_oid.as_str(), pr.head_ref_oid.as_str()), (f.merge_base.as_str(), f.head.as_str()));
    }
    let err = view_pr(Some("8"), Some(&repo), forge.as_ref(), None).await.unwrap_err();
    assert_eq!(err.to_string(), "no pull request o/r#8");
}

#[tokio::test]
async fn fetches_a_merge_request_from_its_merge_requests_ref() {
    let f = Fixture::new();
    on_gitlab(&f);
    let repo = f.repo().await;
    let (req, forge) = (EnterRequest::Pr { pr: Some("7".into()) }, knows_o_r(&f).forge());
    let Review::Range { new, pr, .. } = resolve_review(&req, &repo, forge.as_ref()).await.unwrap() else {
        panic!("a range")
    };
    assert_eq!(git_in(&f.local, &["rev-parse", &new]), f.head);
    assert_eq!(pr.unwrap().url, "https://gitlab.com/o/r/-/merge_requests/7");
}

fn thread(id: &str, anchor: CommentAnchor, body: &str) -> CommentThread {
    let message =
        CommentMessage { id: format!("{id}-m"), body: body.into(), created_at: 1, updated_at: 1, author: None };
    CommentThread {
        anchor,
        id: id.into(),
        messages: vec![message],
        resolved: false,
        resolved_at: None,
        stale: false,
        stale_from_line: None,
    }
}

fn lines(id: &str, side: Side, start_line: i64, end_line: i64, body: &str) -> CommentThread {
    let anchor = CommentAnchor::Line { path: "a.rs".into(), side, start_line, end_line, quoted: "x".into() };
    thread(id, anchor, body)
}

/// A GitLab whose merge request g/sub/r!7 ends at `head` and already holds `notes`, accepting writes.
fn drafts(head: &'static str, notes: Value) -> FakeGitlab {
    FakeGitlab::new(move |method, path, _| match (method, path) {
        ("GET", MR_PATH) => (200, mr(MR_URL, "base", head, json!({}))),
        ("GET", p) if p.starts_with(&format!("{MR_PATH}/draft_notes?")) => (200, notes.clone()),
        ("GET", p) if p.starts_with(&format!("{MR_PATH}/diffs?")) => {
            (200, json!([{ "old_path": "a.rs", "new_path": "a.rs", "diff": DIFF }]))
        }
        ("POST" | "PUT", _) => (201, json!({ "id": 99 })),
        _ => (404, json!({ "message": "404 Not found" })),
    })
}

async fn export(gitlab: &FakeGitlab, threads: Vec<CommentThread>) -> Result<GithubExportResponse, ForgeError> {
    let pull_request = GithubPullRequest {
        repository: "g/sub/r".into(),
        number: 7,
        url: MR_URL.into(),
        title: "Improve feature".into(),
        state: GithubPullRequestState::Open,
        is_draft: false,
    };
    let input = ExportInput { new_sha: "head".into(), pull_request, threads, thread_ids: None, forge: gitlab.forge() };
    ReviewExporter::default().export(|| async { Ok(input) }).await.map_err(|e| match e {
        Error::Forge(e) => e,
        other => panic!("not a forge error: {other}"),
    })
}

#[tokio::test]
async fn posts_each_thread_as_a_draft_note_positioned_in_the_merge_requests_diff() {
    let gitlab = drafts("head", json!([]));
    let threads = vec![
        lines("added", Side::New, 3, 4, "Name both."),
        lines("removed", Side::Old, 3, 3, "Why drop this?"),
        lines("between", Side::New, 10, 10, "Outside the hunks."),
        thread("file", CommentAnchor::File { path: "a.rs".into() }, "Split this file."),
    ];
    let result = export(&gitlab, threads).await.unwrap();
    let payload = json!({ "requests": gitlab.requests(), "notes": gitlab.bodies("POST"), "result": result });
    insta::assert_json_snapshot!(payload);
}

#[tokio::test]
async fn rewrites_an_edited_note_adds_new_ones_and_leaves_the_rest() {
    let held = json!([
        { "id": 11, "note": "old text\n\n<!-- diffle-thread:edited -->", "position": {
            "position_type": "text", "old_path": "a.rs", "new_path": "a.rs", "new_line": 4,
            "line_range": { "start": { "new_line": 3, "type": "new" }, "end": { "new_line": 4, "type": "new" } } } },
        { "id": 12, "note": "Why drop this?\n\n<!-- diffle-thread:same -->", "position": {
            "position_type": "text", "old_path": "a.rs", "new_path": "a.rs", "old_line": 3 } },
        { "id": 13, "note": "A note of the reviewer's own, on the merge request.", "position": null },
    ]);
    let gitlab = drafts("head", held);
    let threads = vec![
        lines("edited", Side::New, 3, 4, "Name both."),
        lines("same", Side::Old, 3, 3, "Why drop this?"),
        lines("new", Side::New, 5, 5, "And this."),
    ];
    let result = export(&gitlab, threads).await.unwrap();
    assert_eq!(
        serde_json::to_value(&result).unwrap(),
        json!({ "url": MR_URL, "posted": 1, "updated": 1, "review": "existing",
                "skipped": [{ "id": "same", "reason": "already in the review" }] })
    );
    assert_eq!(gitlab.requests()[1], format!("PUT {MR_PATH}/draft_notes/11"));
    assert_eq!(gitlab.bodies("PUT"), [json!({ "note": "Name both.\n\n<!-- diffle-thread:edited -->" })]);
    assert_eq!(gitlab.bodies("POST")[0]["position"]["new_line"], json!(5));
}

#[tokio::test]
async fn refuses_to_position_notes_once_the_merge_request_moved_on() {
    let gitlab = drafts("newer", json!([]));
    let err = export(&gitlab, vec![lines("k", Side::New, 3, 3, "hi")]).await.unwrap_err();
    assert_eq!(err.status, 409);
    assert!(err.message.contains("moved on"), "{err}");
    assert!(gitlab.bodies("POST").is_empty());
}

#[tokio::test]
async fn reads_the_token_from_gitlab_token_then_gitlab_access_token_then_glab() {
    fn env(vars: &'static [(&'static str, &'static str)]) -> impl Fn(&str) -> Option<String> {
        move |name: &str| vars.iter().find(|(k, _)| *k == name).map(|(_, v)| (*v).to_owned())
    }
    let glab = || async { Some("from-glab".to_owned()) };
    let both = env(&[("GITLAB_TOKEN", "a"), ("GITLAB_ACCESS_TOKEN", "b")]);
    assert_eq!(resolve_token_with(both, glab).await, Some(("a".into(), "GITLAB_TOKEN".into())));
    let access = env(&[("GITLAB_TOKEN", " "), ("GITLAB_ACCESS_TOKEN", "b")]);
    assert_eq!(resolve_token_with(access, glab).await, Some(("b".into(), "GITLAB_ACCESS_TOKEN".into())));
    let from_glab = resolve_token_with(env(&[]), glab).await;
    assert_eq!(from_glab, Some(("from-glab".into(), "glab config get token".into())));
}

#[tokio::test]
async fn talks_to_gitlab_when_the_merge_request_url_or_origin_is_on_one() {
    let repo_with = |origin: &str| {
        let t = TestRepo::new();
        t.git(&["remote", "add", "origin", origin]);
        t
    };
    let hosts = HashMap::from([("ssh.corp".to_owned(), "gitlab.corp".to_owned())]);
    let corp = GitlabInstance { host: "gitlab.corp".into(), git_hosts: vec!["gitlab.corp".into(), "ssh.corp".into()] };
    let repos =
        [repo_with("git@gitlab.com:g/r.git"), repo_with("git@ssh.corp:g/r.git"), repo_with("git@github.com:o/r")];
    let (com, ssh, github) = (repos[0].open().await, repos[1].open().await, repos[2].open().await);
    assert_eq!(choose_instance(&hosts, Some(&com), None).await, Some(GitlabInstance::gitlab_com()));
    assert_eq!(choose_instance(&hosts, Some(&ssh), None).await, Some(corp));
    assert_eq!(choose_instance(&hosts, Some(&github), None).await, None);
    assert_eq!(choose_instance(&hosts, Some(&com), Some("https://github.com/o/r/pull/7")).await, None);
    assert_eq!(choose_instance(&HashMap::new(), None, Some(MR_URL)).await, Some(GitlabInstance::gitlab_com()));
}

#[test]
fn matches_remotes_to_nested_project_paths() {
    assert!(remote_points_at("git@gitlab.com:g/sub/r.git", "G/Sub/R"));
    assert!(remote_points_at("https://gitlab.com/g/sub/r", "g/sub/r"));
    assert!(!remote_points_at("https://gitlab.com/other/sub/r", "g/sub/r"));
    assert!(!remote_points_at("https://github.com/xo/r", "o/r"));
}
