import { CopyIcon } from '@/client/ui/CopyIcon.js';
import { TextArea } from '@/client/ui/TextArea.js';
import { twMerge } from 'tailwind-merge';
import { Button } from '@/client/ui/Button.js';
import {
  AlertTriangle,
  Bot,
  Check,
  Copy,
  GitPullRequestArrow,
  Pencil,
  Reply,
  RotateCcw,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { CommentMessage, CommentThread } from '@/shared/protocol.js';
import { api } from '@/client/api.js';
import { ThreadIcon } from '@/client/comments/AgentMark.js';
import { anchorPath } from '@/client/comments/threads.js';
import { useCopied } from '@/client/clipboard.js';
import { Markdown } from '@/client/Markdown.js';
import { anchorLabel, composerKey, exportLabel, forgeName, relativeTime, type ExportOutcome } from '@/client/model.js';
import { useStore } from '@/client/store.js';
import { ButtonLabel } from '@/client/ui/ButtonLabel.js';
import { useConfirm } from '@/client/useConfirm.js';

/**
 * A thread rendered inline under its last anchored line, or beside the tour: messages, reply
 * composer, resolve. `className` adjusts its outer spacing to where it sits.
 */
export function CommentCard({ thread, className }: { thread: CommentThread; className?: string }) {
  const deleteThread = useStore((s) => s.deleteThread);
  const setResolved = useStore((s) => s.setResolved);
  const replying = useStore((s) => s.replyTo === thread.id);
  const openReply = useStore((s) => s.openReply);
  const closeReply = useStore((s) => s.closeReply);
  const focused = useStore((s) => s.focusedThread === thread.id);
  const exportReview = useStore((s) => s.exportReview);
  const canExport = useStore((s) => s.forge.data?.reason === null);
  const forge = useStore((s) => forgeName(s.forge.data));
  const [posting, setPosting] = useState(false);
  const [posted, setPosted] = useState<ExportOutcome | null>(null);
  const del = useConfirm(() => void deleteThread(thread.id));
  const post = useConfirm(() => {
    setPosting(true);
    void exportReview([thread.id])
      .then(setPosted)
      .finally(() => setPosting(false));
  });
  useEffect(() => {
    if (!posted) return;
    const t = setTimeout(() => setPosted(null), 2000);
    return () => clearTimeout(t);
  }, [posted]);
  const a = thread.anchor;

  return (
    <div
      className={twMerge(
        `mx-2 my-1 overflow-hidden rounded-md border border-border bg-card p-0 font-sans text-[0.8125rem] shadow-card [&_.markdown]:[word-break:break-word] ${thread.stale ? 'border-dashed' : ''} ${thread.resolved ? 'opacity-70' : ''} ${focused ? 'border-accent shadow-[0_0_0_1px_var(--accent),_var(--review-card-shadow)]' : ''}`,
        className,
      )}
    >
      <div className="flex items-center gap-2 border-b border-b-border bg-hover py-1 pr-1.5 pl-2.5 text-[0.75rem] text-muted [&>svg]:flex-none [&>svg]:text-accent">
        <ThreadIcon thread={thread} />
        {/* Lines are code; a tour's words are prose, cut to one line in the narrow margin. */}
        <span
          className={`font-semibold text-foreground ${a.kind === 'tour' ? 'min-w-0 truncate font-sans' : 'font-mono'}`}
        >
          {anchorLabel(a)}
        </span>
        {thread.stale && (
          <span
            className="inline-flex items-center gap-0.75 text-warn"
            title={
              a.kind === 'tour'
                ? "Not in the tour: the agent's last push no longer holds it"
                : a.kind === 'file'
                  ? 'Not in the current diff: the file left the review'
                  : 'Not found in the current diff: the text changed or left the changed lines'
            }
          >
            <AlertTriangle size="0.75rem" /> stale
          </span>
        )}
        {thread.resolved && (
          <span className="inline-flex items-center gap-0.75 text-add">
            <Check size="0.75rem" /> resolved
          </span>
        )}
        <span className="flex-1" />
        {canExport && thread.anchor.kind !== 'tour' && (
          <Button
            variant="ghost"
            icon={!post.armed && !posted}
            feedback={post.armed ? 'confirm' : posted ? 'posted' : undefined}
            disabled={posting || thread.stale}
            onClick={post.fire}
            title={
              thread.stale
                ? `Stale threads cannot be added to a ${forge} review`
                : post.armed
                  ? 'Click again to add this thread to the pending review'
                  : `Add this thread to a pending review on the ${forge} pull request; you submit it on ${forge}`
            }
          >
            {posted ? <Check size="0.875rem" /> : <GitPullRequestArrow size="0.875rem" />}
            <ButtonLabel text={post.armed ? 'Add?' : posted && exportLabel(posted)} />
          </Button>
        )}
        <Button
          variant="ghost"
          icon
          onClick={() => (replying ? closeReply() : openReply(thread.id))}
          title={replying ? 'Cancel reply' : 'Reply'}
        >
          {replying ? <X size="0.875rem" /> : <Reply size="0.875rem" />}
        </Button>
        <Button
          variant="ghost"
          icon
          onClick={() => void setResolved(thread.id, !thread.resolved)}
          title={thread.resolved ? 'Reopen (R)' : 'Resolve (R)'}
        >
          {thread.resolved ? <RotateCcw size="0.875rem" /> : <Check size="0.875rem" />}
        </Button>
        <Button
          variant="ghost"
          danger
          icon={!del.armed}
          feedback={del.armed ? 'confirm' : undefined}
          onClick={del.fire}
          title={del.armed ? 'Click again to delete this thread' : 'Delete thread (dd)'}
        >
          <Trash2 size="0.875rem" />
          <ButtonLabel text={del.armed && 'Delete?'} />
        </Button>
      </div>
      {thread.messages.map((m, i) => (
        <Message key={m.id} thread={thread} message={m} first={i === 0} />
      ))}
      {replying && <ReplyComposer threadId={thread.id} />}
    </div>
  );
}

function Message({ thread, message, first }: { thread: CommentThread; message: CommentMessage; first: boolean }) {
  const editMessage = useStore((s) => s.editMessage);
  const deleteMessage = useStore((s) => s.deleteMessage);
  const editing = useStore((s) => s.editingId === message.id);
  const setEditingId = useStore((s) => s.setEditingId);
  // An edit left with Esc is kept and resumed on the next `e`; text equal to the body is no edit.
  const key = useStore((s) => composerKey(s, { kind: 'edit', messageId: message.id }));
  const text = useStore((s) => (key ? (s.unsent[key] ?? message.body) : message.body));
  const setUnsent = useStore((s) => s.setUnsent);
  const setText = (t: string) => key && setUnsent(key, t === message.body ? '' : t);
  const del = useConfirm(() => void deleteMessage(thread.id, message.id));
  const save = () => {
    void editMessage(thread.id, message.id, text);
    setEditingId(null);
  };
  const agent = message.author === 'agent';
  return (
    <div className="group/message px-2.5 pt-2 pb-1 last:pb-2.5">
      <div className="flex items-center gap-2">
        <span
          className={`flex size-5 flex-none items-center justify-center rounded-full ${agent ? 'bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent' : 'bg-hover text-muted'}`}
        >
          {agent ? <Bot size="0.75rem" /> : <User size="0.75rem" />}
        </span>
        <span className="text-[0.75rem] font-semibold text-foreground">{agent ? 'Agent' : 'You'}</span>
        <span className="text-[0.75rem] text-muted" title={new Date(message.createdAt).toLocaleString()}>
          {relativeTime(message.createdAt)}
          {message.updatedAt > message.createdAt && ' · edited'}
        </span>
        <span className="flex-1" />
        {/* Hidden until the message is hovered or focused, unless an edit or a delete is in flight. */}
        <div
          className={`flex items-center gap-0.5 group-focus-within/message:opacity-100 group-hover/message:opacity-100 ${editing || del.armed ? '' : 'opacity-0'}`}
        >
          <CopyMessageButton threadId={thread.id} messageId={message.id} size="0.75rem" />
          <Button
            variant="ghost"
            icon
            onClick={() => setEditingId(editing ? null : message.id)}
            title={editing ? 'Cancel' : 'Edit (e)'}
          >
            {editing ? <X size="0.75rem" /> : <Pencil size="0.75rem" />}
          </Button>
          {!first && (
            <Button
              variant="ghost"
              danger
              icon={!del.armed}
              feedback={del.armed ? 'confirm' : undefined}
              onClick={del.fire}
              title={del.armed ? 'Click again to delete this reply' : 'Delete this reply'}
            >
              <Trash2 size="0.75rem" />
              <ButtonLabel text={del.armed && 'Delete?'} />
            </Button>
          )}
        </div>
      </div>
      {/* Indented past the avatar, under the name. */}
      <div className="pl-7">
        {editing ? (
          <div className="rounded-md border-0 bg-surface p-0">
            <TextArea
              className="min-h-17.5 w-full resize-y rounded-sm border border-border bg-canvas p-1.5 font-mono text-[0.75rem] leading-[1.5]"
              value={text}
              onValueChange={setText}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save();
              }}
              autoFocus
            />
            <div className="mt-1.5 flex items-center justify-end gap-1.5">
              <Button variant="primary" onClick={save}>
                Save
              </Button>
            </div>
          </div>
        ) : (
          <Markdown
            text={message.body}
            path={anchorPath(thread.anchor) ?? undefined}
            quoted={thread.anchor.kind === 'line' ? thread.anchor.quoted : undefined}
          />
        )}
      </div>
    </div>
  );
}

/** Copies one message in agent-prompt format; the icon morphs into a check mark after success. */
function CopyMessageButton({ threadId, messageId, size }: { threadId: string; messageId: string; size: string }) {
  const flash = useStore((s) => s.flash);
  const report = useStore((s) => s.report);
  const { done, copy } = useCopied();
  return (
    <Button
      variant="ghost"
      icon
      feedback={done ? 'copied' : undefined}
      className="relative"
      title="Copy this comment as a prompt"
      onClick={async () => {
        let text: string;
        try {
          text = await api.exportComment(threadId, messageId);
        } catch (e) {
          report('Copying comment', e);
          return;
        }
        if (!(await copy(text))) flash('The browser blocked clipboard access');
      }}
    >
      <CopyIcon done={done} size={size}>
        <Copy size={size} />
      </CopyIcon>
    </Button>
  );
}

function ReplyComposer({ threadId }: { threadId: string }) {
  const submitReply = useStore((s) => s.submitReply);
  const closeReply = useStore((s) => s.closeReply);
  const key = useStore((s) => composerKey(s, { kind: 'reply', threadId }));
  const text = useStore((s) => (key ? (s.unsent[key] ?? '') : ''));
  const setUnsent = useStore((s) => s.setUnsent);
  const setText = (t: string) => key && setUnsent(key, t);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  const submit = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      await submitReply(threadId, text);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="@container mx-2.5 mt-0 mb-2.5 rounded-md border border-accent bg-surface p-2">
      <TextArea
        className="min-h-17.5 w-full resize-y rounded-sm border border-border bg-canvas p-1.5 font-mono text-[0.75rem] leading-[1.5]"
        ref={ref}
        value={text}
        placeholder="Reply…"
        onValueChange={setText}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void submit();
        }}
      />
      <div className="mt-1.5 flex flex-wrap items-center justify-end gap-1.5">
        <span className="mr-auto text-[0.75rem] whitespace-nowrap text-muted @max-[26rem]:hidden">
          <kbd>⌘/Ctrl</kbd>+<kbd>Enter</kbd> to send · <kbd>Esc</kbd> to cancel
        </span>
        <Button onClick={closeReply}>Cancel</Button>
        <Button variant="primary" onClick={() => void submit()} disabled={!text.trim() || busy}>
          Reply
        </Button>
      </div>
    </div>
  );
}
