//! The viewer's pending review over GraphQL: find it, read its comments, create it, extend it.
use serde::Serialize;
use serde_json::{Value, json};

use super::client::GithubClient;
use super::pulls::split;
use crate::error::ForgeError;
use crate::forge::{Anchor, Draft, DraftComment, Lines, ReviewComment};
use crate::protocol::Side;

/// A review comment as GraphQL takes it: on a line range (`DraftPullRequestReviewThread`) or,
/// with `subjectType: FILE`, on a whole file, which only an added thread can carry.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Thread<'a> {
    path: &'a str,
    #[serde(skip_serializing_if = "Option::is_none")]
    line: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    side: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    start_line: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    start_side: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    subject_type: Option<&'static str>,
    body: &'a str,
}

fn thread(c: &ReviewComment) -> Thread<'_> {
    let mut t = Thread {
        path: &c.anchor.path,
        line: None,
        side: None,
        start_line: None,
        start_side: None,
        subject_type: None,
        body: &c.body,
    };
    match c.anchor.lines {
        None => t.subject_type = Some("FILE"),
        Some(Lines { side, start, end }) => {
            let side = if side == Side::Old { "LEFT" } else { "RIGHT" };
            t.line = Some(end);
            t.side = Some(side);
            if start != end {
                t.start_line = Some(start);
                t.start_side = Some(side);
            }
        }
    }
    t
}

fn unreadable(message: impl Into<String>) -> ForgeError {
    ForgeError::new(message, 502)
}

/// The pull request's node id, the viewer's own pending review on it if any, and that review's
/// comments. GitHub hides other people's pending reviews, and the login check makes sure of it:
/// appending to someone else's draft would put our comments in their review.
pub async fn draft(github: &dyn GithubClient, repository: &str, number: i64) -> Result<Draft, ForgeError> {
    let (owner, repo) = split(repository);
    let query = "query($owner:String!,$repo:String!,$number:Int!){viewer{login} repository(owner:$owner,name:$repo){pullRequest(number:$number){id reviews(last:20,states:[PENDING]){nodes{id author{login}}}}}}";
    let data = github.graphql(query, json!({ "owner": owner, "repo": repo, "number": number }), None).await?;
    let Some(pull_request_id) = data.pointer("/repository/pullRequest/id").and_then(Value::as_str) else {
        return Err(unreadable(format!("cannot read pull request {repository}#{number} from GitHub")));
    };
    let login = data.pointer("/viewer/login").and_then(Value::as_str);
    let nodes = data.pointer("/repository/pullRequest/reviews/nodes").and_then(Value::as_array);
    let review_id = nodes.into_iter().flatten().find_map(|node| {
        let id = node.get("id").and_then(Value::as_str)?;
        (login.is_some() && node.pointer("/author/login").and_then(Value::as_str) == login).then(|| id.to_owned())
    });
    let comments = match &review_id {
        Some(id) => pending_comments(github, repository, number, id).await?,
        None => Vec::new(),
    };
    Ok(Draft { pull_request_id: pull_request_id.to_owned(), review_id, comments })
}

/// The pending review's own comments. It has to be `reviewThreads`: the only view that reports a
/// pending comment's real position. A failed or incomplete lookup aborts the export: absence is
/// safe to infer only from a complete read.
async fn pending_comments(
    github: &dyn GithubClient,
    repository: &str,
    number: i64,
    review_id: &str,
) -> Result<Vec<DraftComment>, ForgeError> {
    let (owner, repo) = split(repository);
    let query = "query($owner:String!,$repo:String!,$number:Int!,$after:String){repository(owner:$owner,name:$repo){pullRequest(number:$number){reviewThreads(first:100,after:$after){pageInfo{hasNextPage endCursor} nodes{path line startLine diffSide subjectType comments(first:1){nodes{id body pullRequestReview{id}}}}}}}}";
    let mut found = Vec::new();
    let mut after: Option<String> = None;
    // Bound API work, but never use a partial list to decide which comments to add.
    for _ in 0..10 {
        let vars = json!({ "owner": owner, "repo": repo, "number": number, "after": after });
        let data = github.graphql(query, vars, None).await?;
        let threads = data.pointer("/repository/pullRequest/reviewThreads");
        let nodes = threads.and_then(|t| t.get("nodes")).and_then(Value::as_array);
        let more = threads.and_then(|t| t.pointer("/pageInfo/hasNextPage")).and_then(Value::as_bool);
        let (Some(nodes), Some(more)) = (nodes, more) else {
            return Err(unreadable("cannot read the complete pending review"));
        };
        for thread in nodes {
            let comment = thread.pointer("/comments/nodes/0");
            let (Some(path), Some(id)) =
                (thread.get("path").and_then(Value::as_str), comment.and_then(|c| c.get("id")).and_then(Value::as_str))
            else {
                continue;
            };
            // Only this pending review's own comments: a submitted comment must not be rewritten.
            if comment.and_then(|c| c.pointer("/pullRequestReview/id")).and_then(Value::as_str) != Some(review_id) {
                continue;
            }
            let Some(anchor) = pending_anchor(path, thread) else { continue };
            let body = comment.and_then(|c| c.get("body")).and_then(Value::as_str).unwrap_or_default().to_owned();
            found.push(DraftComment { id: id.to_owned(), anchor, body });
        }
        if !more {
            return Ok(found);
        }
        let cursor = threads.and_then(|t| t.pointer("/pageInfo/endCursor")).and_then(Value::as_str);
        match cursor {
            Some(cursor) if Some(cursor) != after.as_deref() => after = Some(cursor.to_owned()),
            _ => return Err(unreadable("cannot read the next page of the pending review")),
        }
    }
    Err(unreadable("pending review exceeds the 1000-thread lookup limit; export stopped without changes"))
}

/// The anchor of a thread already in the review, or none for one GitHub reports without a position.
fn pending_anchor(path: &str, thread: &Value) -> Option<Anchor> {
    if thread.get("subjectType").and_then(Value::as_str) == Some("FILE") {
        return Some(Anchor { path: path.to_owned(), lines: None });
    }
    let end = thread.get("line").and_then(Value::as_i64)?;
    let side = if thread.get("diffSide").and_then(Value::as_str) == Some("LEFT") { Side::Old } else { Side::New };
    let start = thread.get("startLine").and_then(Value::as_i64).unwrap_or(end);
    Some(Anchor { path: path.to_owned(), lines: Some(Lines { side, start, end }) })
}

/// Rewrites one comment where it already sits in the pending review.
pub async fn update_comment(github: &dyn GithubClient, node_id: &str, body: &str) -> Result<(), ForgeError> {
    let mutation = "mutation($input:UpdatePullRequestReviewCommentInput!){updatePullRequestReviewComment(input:$input){pullRequestReviewComment{id}}}";
    github.graphql(mutation, json!({ "input": { "pullRequestReviewCommentId": node_id, "body": body } }), None).await?;
    Ok(())
}

/// Creates the pending review with its line comments in one call (no `event` in the input, so
/// GitHub keeps it pending), then appends the file comments, which only exist as added threads.
pub async fn create_review(
    github: &dyn GithubClient,
    pull_request_id: &str,
    commit_oid: &str,
    comments: &[ReviewComment],
) -> Result<(), ForgeError> {
    let (files, lines): (Vec<&ReviewComment>, Vec<&ReviewComment>) =
        comments.iter().partition(|c| c.anchor.lines.is_none());
    let threads: Vec<Thread> = lines.iter().map(|c| thread(c)).collect();
    let mutation =
        "mutation($input:AddPullRequestReviewInput!){addPullRequestReview(input:$input){pullRequestReview{id}}}";
    let input = json!({ "input": { "pullRequestId": pull_request_id, "commitOID": commit_oid, "threads": threads } });
    let data = github.graphql(mutation, input, None).await?;
    let Some(review_id) = data.pointer("/addPullRequestReview/pullRequestReview/id").and_then(Value::as_str) else {
        return Err(unreadable("GitHub did not return the created review"));
    };
    for (appended, c) in files.into_iter().enumerate() {
        if let Err(e) = add_thread(github, review_id, c).await {
            let message =
                format!("created the pending review with {} comments, then {}", lines.len() + appended, e.message);
            return Err(ForgeError::new(message, 502));
        }
    }
    Ok(())
}

/// Appends one thread to the pending review; the only way to extend one, or to place a file comment.
pub async fn add_thread(github: &dyn GithubClient, review_id: &str, c: &ReviewComment) -> Result<(), ForgeError> {
    let mutation =
        "mutation($input:AddPullRequestReviewThreadInput!){addPullRequestReviewThread(input:$input){thread{id}}}";
    let mut input = serde_json::to_value(thread(c)).expect("comments serialize");
    input["pullRequestReviewId"] = json!(review_id);
    github.graphql(mutation, json!({ "input": input }), None).await?;
    Ok(())
}
