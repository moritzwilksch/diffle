/**
 * Visible spaces and tabs, like refined-github's: each run of spaces and each tab in a rendered
 * row is wrapped in a `data-ws` span that the viewer's injected CSS (`WHITESPACE_CSS`) paints.
 * The spans keep the original characters, so layout, selection, copying, and the text-node
 * walkers (search, occurrences, word navigation) see the same text as before.
 */

/** Set on the span around a run of spaces (`space`) or a single tab (`tab`). */
export const WHITESPACE_ATTR = 'data-ws';

/** Injected into the viewer's shadow DOM. Paints without taking room, so no row changes height or width. */
export const WHITESPACE_CSS = `
[data-ws] { --ws-color: color-mix(in srgb, var(--fg-2) 30%, transparent); }
/* One centered dot per character cell; in a monospace font a space is 1ch wide. */
[data-ws='space'] {
  background: radial-gradient(circle, var(--ws-color) 0.07em, transparent 0.09em) 0 50% / 1ch 1lh repeat-x;
}
[data-ws='tab'] { position: relative; }
[data-ws='tab']::before {
  content: '→'; position: absolute; left: 0; color: var(--ws-color); pointer-events: none; user-select: none;
}
`;

const RUN = /( +|\t)/;

/** Longer lines stay unmarked, as the viewer leaves them unhighlighted (its `tokenizeMaxLineLength` default). */
export const MAX_MARKED_LINE = 1000;

/** Wrap the whitespace in `row`'s text that is not wrapped yet. */
export function markWhitespace(row: Element): void {
  if ((row.textContent?.length ?? 0) > MAX_MARKED_LINE) return;
  const walker = row.ownerDocument.createTreeWalker(row, NodeFilter.SHOW_TEXT);
  const pending: Text[] = [];
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null)
    if (!n.parentElement?.hasAttribute(WHITESPACE_ATTR) && RUN.test(n.data)) pending.push(n);
  for (const text of pending) {
    const parts = text.data.split(RUN).filter(Boolean);
    text.replaceWith(
      ...parts.map((part) => {
        if (!RUN.test(part)) return part;
        const span = row.ownerDocument.createElement('span');
        span.setAttribute(WHITESPACE_ATTR, part === '\t' ? 'tab' : 'space');
        span.textContent = part;
        return span;
      }),
    );
  }
}

/**
 * Marks the rows `node` holds that are not marked yet; the viewer's `onPostRender` calls it right after
 * it writes them, so each row is styled and laid out once, in its final form. The viewer replaces a
 * row's element whenever it re-renders the row, so a marked element stays marked.
 */
export function markRenderedWhitespace(node: HTMLElement): void {
  for (const row of (node.shadowRoot ?? node).querySelectorAll('[data-line]')) {
    if (marked.has(row)) continue;
    markWhitespace(row);
    marked.add(row);
  }
}

const marked = new WeakSet<Element>();
