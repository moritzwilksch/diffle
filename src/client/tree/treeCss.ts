// Injected into the tree's shadow root. Parts are flex items, so spacing is a gap (leading spaces
// would collapse). `--lane-edge` is how far the lanes stand from the pane's edge, in both modes:
// the library's own padding left them ~20px short of the divider.
//
// With `data-hscroll` on the host a name is never cut: the list grows to its widest row and the
// pane scrolls sideways. The decoration and git lanes pin to the pane's right edge, each with the
// row's opaque background to hide the names passing under it, so the viewed marks stay in one
// column within reach. Without it the tree ellipsizes names as it ships.
export const TREE_CSS = `
[data-file-tree-virtualized-scroll] { padding-right: 0; }
[data-type="item"] { --lane-edge: 0.375rem; padding-right: calc(var(--lane-edge) - var(--trees-item-margin-x)); }
/* A row short of room gives up its counts before its name, and the viewed mark never. The mark, the
 * first part, floats right; the counts beside it are one word (no line break opportunity between
 * digits and signs), which moves below the float, onto a hidden second line, once it no longer fits
 * whole: both counts show, or neither. Under \`nowrap\` Chromium would overflow the float instead. */
[data-item-section="decoration"] { flex: 1 1000 auto; min-width: calc(1ch + 0.375rem); overflow: visible; }
[data-item-section="decoration"] > span {
  display: block; height: 1lh; overflow: hidden; white-space: normal; text-align: end;
  font-variant-numeric: tabular-nums;
}
[data-item-section="decoration"] > span > span { margin-inline-end: 0.375rem; }
[data-item-section="decoration"] > span > span:first-child { float: inline-end; min-width: 1ch; margin: 0; text-align: center; }
/* An unchanged row has nothing to show in its lanes; dropped, they leave the name the whole row, and
 * while scrolling sideways no opaque lane is pinned over its tail. */
[data-type="item"]:has([data-item-section="decoration"]:empty) :is([data-item-section="decoration"], [data-item-section="git"]) { display: none; }
/* The library butts the search box against the toolbar above; give it the toolbar's own vertical rhythm. */
[data-file-tree-search-container] { padding-top: 0.5rem; }
/* An input's intrinsic width (its default 20 characters) would hold it wider than a narrow pane. */
[data-file-tree-search-input] { min-width: 0; }
:host([data-search-empty]) [data-file-tree-virtualized-scroll] { display: none; }

:host([data-hscroll]) {
  /* A swipe past either end must not become the browser's back gesture. */
  [data-file-tree-virtualized-scroll] { overscroll-behavior-x: contain; }
  /* \`pinLanes\` sets \`--scroll-tail\`, how far short of its content's end the browser stops the scroll. */
  [data-file-tree-virtualized-list] {
    width: max-content; min-width: calc(100% - var(--scroll-tail, 0px)); padding-right: var(--scroll-tail, 0px);
  }
  /* The library lays rows out of flow, each translated to its slot; stacked in one grid cell instead,
   * each keeps its offset, and the widest row sets the list's width. */
  [data-file-tree-virtualized-rows] { position: relative; display: grid; }
  [data-file-tree-virtualized-rows] > [data-type="item"] { position: relative; grid-area: 1 / 1; }
  [data-type="item"] {
    /* \`pinLanes\` sets \`--lane-gutter\`: whether a sticky offset counts the scrollbar gutter depends on the browser. */
    --lane-pin: calc(var(--lane-edge) + var(--lane-gutter, 0px));
    overflow: clip;
  }
  /* Keep the focus ring above the lanes. */
  [data-type="item"]:before { z-index: 2; }
  /* The name sets the row's width rather than ellipsizing: no size containment, no clip. The content
   * fills the row, so the decoration it holds can sit at the row's end and stick from there. */
  [data-item-section="content"] { flex: 1 0 auto; max-width: none; overflow: visible; container-type: normal; }
  [data-item-section="content"] > :first-child { flex: none; max-width: none; overflow: visible; }
  [data-item-section="decoration"], [data-item-section="git"] {
    position: sticky; z-index: 1; align-self: stretch; display: flex; align-items: center;
    background-color: inherit;
  }
  [data-item-section="git"] { right: var(--lane-pin); }
  /* Covers the names passing the pane's edge, over the scrollbar gutter too; the row clips the overhang while it is no wider than the pane. */
  [data-item-section="git"]::after { content: ""; position: absolute; top: 0; bottom: 0; left: 100%; width: var(--lane-pin); background-color: inherit; }
  /* The library fades the whole lane; a translucent lane would show the names beneath it. */
  [data-item-contains-git-change="true"] > [data-item-section="git"] { opacity: 1; }
  [data-item-contains-git-change="true"] > [data-item-section="git"] > span { opacity: 0.5; }
  [data-item-section="decoration"] {
    flex: none; margin-left: auto;
    right: calc(var(--lane-pin) + var(--trees-git-lane-width));
    /* The gap to the git lane belongs to this lane, so no name shows between them. */
    margin-right: calc(-1 * var(--trees-item-row-gap)); padding-right: var(--trees-item-row-gap);
  }
  /* Names stop a row gap short of the counts while they slide under, as they do at rest. */
  [data-item-section="decoration"]::before { content: ""; position: absolute; top: 0; bottom: 0; right: 100%; width: var(--trees-item-row-gap); background-color: inherit; }
}
`;

interface Edges {
  /** How far past the inner edge a sticky `right: 0` lands. */
  sticky: number;
  /** How far past the inner edge the content ends once scrolled as far right as it goes. */
  tail: number;
}

/** Where a box styled like the tree's scroller puts its right edges, with or without a vertical scrollbar. */
function measureEdges(shadow: ShadowRoot, scrollsVertically: boolean): Edges {
  const box = document.createElement('div');
  box.setAttribute('data-file-tree-scrollbar-measure', 'true');
  const content = box.appendChild(document.createElement('div'));
  content.style.cssText = `display: flex; width: 200%; height: ${scrollsVertically ? 300 : 50}%`;
  const pin = content.appendChild(document.createElement('span'));
  pin.style.cssText = 'position: sticky; right: 0; margin-left: auto; width: 1px';
  shadow.append(box);
  box.scrollLeft = box.scrollWidth;
  const inner = box.getBoundingClientRect().left + box.clientLeft + box.clientWidth;
  const past = (el: Element) => Math.max(el.getBoundingClientRect().right - inner, 0);
  const edges = { sticky: past(pin), tail: past(content) };
  box.remove();
  return edges;
}

/**
 * Keeps the host's `--lane-gutter` at the offset that pins the lanes where they stand without the
 * scroll, and `--scroll-tail` at the room that lets the rows scroll fully into view. Chromium on
 * Linux counts the scrollbar gutter in a sticky offset; on macOS, while the box has no vertical
 * scrollbar, it does and also stops the scroll a gutter short. Returns the cleanup.
 */
export function pinLanes(host: HTMLElement): () => void {
  const shadow = host.shadowRoot;
  const pane = shadow?.querySelector('[data-file-tree-virtualized-scroll]');
  if (!shadow || !pane) return () => {};
  const edges = { scrolling: measureEdges(shadow, true), still: measureEdges(shadow, false) };
  const update = () => {
    const { sticky, tail } = pane.scrollHeight > pane.clientHeight ? edges.scrolling : edges.still;
    host.style.setProperty('--lane-gutter', `${sticky}px`);
    host.style.setProperty('--scroll-tail', `${tail}px`);
  };
  // The list's height follows its rows, so expanding or filtering re-checks the vertical scrollbar.
  const observer = new ResizeObserver(update);
  observer.observe(pane);
  for (const list of pane.children) observer.observe(list);
  update();
  return () => observer.disconnect();
}
