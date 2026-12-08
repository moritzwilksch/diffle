import { isViewed } from '@/client/model.js';
import type { ReviewState } from '@/client/store.js';
import type { ChangedFile, ViewedState } from '@/shared/protocol.js';

// The decoration lane holds one span of colored text parts: the viewed mark as a glyph, then the
// file's +/− counts (the lane takes either text or one icon, not both). The mark leads so it can
// float right of the counts (`treeCss.ts`).
const MARK: Record<ViewedState, { glyph: string; color: string; title: string }> = {
  viewed: {
    glyph: '✓',
    color: 'var(--add)',
    title: 'Viewed · click or v to toggle',
  },
  unviewed: {
    glyph: '○',
    color: 'var(--fg-2)',
    title: 'Not viewed · click or v to toggle',
  },
  restale: {
    glyph: '◐',
    color: 'var(--warn)',
    title: 'Changed since you viewed it · click or v to mark viewed again',
  },
};

export function rowDecoration(f: ChangedFile, state: ViewedState) {
  const mark = MARK[state];
  const parts: { text: string; color?: string }[] = [{ text: mark.glyph, color: mark.color }];
  if (f.additions > 0) parts.push({ text: `+${f.additions}`, color: 'var(--add)' });
  if (f.deletions > 0) parts.push({ text: `−${f.deletions}`, color: 'var(--del)' });
  const counts = f.binary ? 'binary' : `+${f.additions} −${f.deletions}`;
  return {
    text: parts.map((p) => p.text).join(' '),
    parts,
    title: `${counts} · ${mark.title}`,
  };
}

// A directory's mark sums its changed files: a check once all are viewed, else the progress so far.
export function directoryDecoration(viewedCount: number, total: number) {
  if (viewedCount === total) {
    const title = `All ${total} changed file(s) viewed · click to mark them not viewed`;
    return {
      text: MARK.viewed.glyph,
      parts: [{ text: MARK.viewed.glyph, color: MARK.viewed.color }],
      title,
    };
  }
  const parts: { text: string; color?: string }[] = [{ text: MARK.unviewed.glyph, color: MARK.unviewed.color }];
  if (viewedCount > 0) parts.push({ text: `${viewedCount}/${total}`, color: 'var(--fg-2)' });
  const title = `${viewedCount} of ${total} changed file(s) viewed · click to mark all viewed`;
  return { text: parts.map((p) => p.text).join(' '), parts, title };
}

/** Viewed and total changed files per directory (with its trailing slash), counted in one pass. */
export interface DirectoryCount {
  viewed: number;
  total: number;
}

let countsCache: {
  viewed: ReviewState['viewed'];
  config: ReviewState['config'];
  changed: readonly ChangedFile[];
  counts: Map<string, DirectoryCount>;
} | null = null;

/** Per-directory counts, rebuilt only when the marks, the config or the changed files are replaced. */
export function directoryCounts(
  state: Pick<ReviewState, 'viewed' | 'config'>,
  changed: readonly ChangedFile[],
): ReadonlyMap<string, DirectoryCount> {
  const { viewed: marks, config } = state;
  const cache = countsCache;
  if (cache && cache.viewed === marks && cache.config === config && cache.changed === changed) return cache.counts;
  const counts = new Map<string, DirectoryCount>();
  for (const f of changed) {
    const viewed = isViewed(state, f) ? 1 : 0;
    for (let slash = f.path.indexOf('/'); slash !== -1; slash = f.path.indexOf('/', slash + 1)) {
      const dir = f.path.slice(0, slash + 1);
      const c = counts.get(dir);
      if (c) {
        c.viewed += viewed;
        c.total++;
      } else counts.set(dir, { viewed, total: 1 });
    }
  }
  countsCache = { viewed: marks, config, changed, counts };
  return counts;
}
