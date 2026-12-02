import { GitPullRequest, ExternalLink } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { forgeName } from '@/client/model.js';
import { useStore } from '@/client/store.js';
import { Button } from '@/client/ui/Button.js';

/** The forge's repository and pull request; its metadata loads independently of the diff. */
export function ForgeMenu() {
  const open = useStore((s) => s.forgeMenuOpen);
  const setOpen = useStore((s) => s.setForgeMenuOpen);
  const forge = useStore((s) => s.forge);
  const metadata = forge.data;
  const name = forgeName(metadata);
  const repository = metadata?.repository;
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: MouseEvent) => {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', outside);
    return () => document.removeEventListener('mousedown', outside);
  }, [open, setOpen]);
  const pr = metadata?.pullRequest;
  return (
    <div
      className="relative"
      ref={wrap}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }}
    >
      <Button
        ref={trigger}
        variant="ghost"
        title={`${name} information (o)`}
        aria-label={`${name} information`}
        aria-expanded={open}
        aria-controls="forge-menu"
        onClick={() => setOpen(!open)}
      >
        <GitPullRequest size="1rem" /> <span className="max-lg:hidden">{name}</span>
      </Button>
      {open && (
        <section
          id="forge-menu"
          role="dialog"
          aria-label={`${name} information`}
          className="absolute top-[calc(100%+0.375rem)] left-0 z-30 w-80 max-w-[85vw] rounded-lg border border-border bg-surface p-3 text-[0.8125rem] shadow-lg"
        >
          <strong>Repository</strong>
          <p className="mt-1 mb-3 wrap-anywhere">
            {repository && metadata?.repositoryUrl ? (
              <a
                className="inline-flex items-center gap-1 text-accent hover:underline"
                href={metadata.repositoryUrl}
                target="_blank"
                rel="noreferrer"
              >
                {repository}
                <ExternalLink size="0.75rem" />
              </a>
            ) : (
              <span className="text-muted">
                {forge.status === 'loading' ? 'Loading…' : metadata ? `No ${name} origin` : 'Unavailable'}
              </span>
            )}
          </p>
          <strong>Pull request</strong>
          <div aria-live="polite" className="mt-1">
            {forge.status === 'loading' ? (
              <p className="text-muted">Loading…</p>
            ) : forge.status === 'error' ? (
              <p className="text-warn">Lookup failed: {forge.error}</p>
            ) : pr ? (
              <>
                <a className="text-accent hover:underline" href={pr.url} target="_blank" rel="noreferrer">
                  #{pr.number} {pr.title}
                </a>
                <p className="mt-1 text-muted">
                  {pr.state === 'OPEN' ? (pr.isDraft ? 'Draft' : 'Open') : pr.state === 'MERGED' ? 'Merged' : 'Closed'}
                </p>
                {pr.repository !== repository && <p className="text-muted">{pr.repository}</p>}
                {metadata?.reason && <p className="mt-2 text-muted">{metadata?.reason}</p>}
              </>
            ) : (
              <p className="text-muted">{metadata?.reason ?? 'No matching pull request'}</p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
