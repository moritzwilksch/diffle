import { type RefObject, useEffect } from 'react';

/** Whether the box's text is wider than the box. Unlike `scrollWidth`, this sees the fraction of a pixel that already ellipsizes. */
function overflows(el: Element): boolean {
  const text = document.createRange();
  text.selectNodeContents(el);
  return text.getBoundingClientRect().width > el.getBoundingClientRect().width + 0.01;
}

/** Whether the browser's ellipsis cuts the row's name: the name's box, or one of the parts it splits into, overflows. */
function ellipsized(row: HTMLElement): boolean {
  const name = row.querySelector('[data-item-section="content"] > :first-child');
  if (!name) return false;
  // An inline part is as wide as its text; its overflow shows on the block holding it.
  return [name, ...name.querySelectorAll('[data-truncate-container]')].some(overflows);
}

/** Whether a pinned lane covers the tail of the row's name, or the pane's scroll offset hides its head. */
function nameClipped(row: HTMLElement): boolean {
  const name = row.querySelector('[data-item-section="content"]');
  const pane = row.closest('[data-file-tree-virtualized-scroll]');
  if (!name || !pane) return false;
  const { left, right } = name.getBoundingClientRect();
  const view = pane.getBoundingClientRect();
  const lane = row.querySelector('[data-item-section="decoration"], [data-item-section="git"]');
  const edge = lane ? lane.getBoundingClientRect().left : view.left + pane.clientWidth;
  return right > edge + 0.5 || left < view.left - 0.5;
}

// A long name is cut by the tree's ellipsis, or, scrolling sideways, by the pinned lanes over its
// tail and the scroll offset over its head. On entry into a cut row, its full path becomes the
// row's `title`, and `TooltipHost` reads it right after: this capture listener on the shadow root
// runs before the host's. Rows are recycled across paths, so nothing is cached.
export function useCutNameTitles(bodyRef: RefObject<HTMLDivElement | null>): void {
  useEffect(() => {
    const shadow = bodyRef.current?.firstElementChild?.shadowRoot;
    if (!shadow) return;
    const onEnter = (e: Event) => {
      const row = (e.composedPath() as HTMLElement[]).find(
        (n) => n instanceof HTMLElement && n.dataset.itemPath != null,
      );
      const from = (e as PointerEvent | FocusEvent).relatedTarget;
      // Crossing between a row's own parts changes nothing.
      if (!row || (from instanceof Node && row.contains(from))) return;
      const cut = shadow.host.hasAttribute('data-hscroll') ? nameClipped(row) : ellipsized(row);
      if (cut) row.title = (row.dataset.itemPath ?? '').replace(/\/$/, '');
      else row.removeAttribute('title');
    };
    shadow.addEventListener('pointerover', onEnter, true);
    shadow.addEventListener('focusin', onEnter, true);
    return () => {
      shadow.removeEventListener('pointerover', onEnter, true);
      shadow.removeEventListener('focusin', onEnter, true);
    };
  }, [bodyRef]);
}
