import { useSyncExternalStore } from 'react';

/** Sizes offered in Settings, in percent of the default. */
export const SIZES = [80, 90, 100, 110, 125, 150] as const;
export type Size = (typeof SIZES)[number];

/** `text` scales the whole app, not only the text; `code` scales the diff's rows on top of it. */
export type Sizes = { text: Size; code: Size };

const KEYS = { text: 'diffle:text-size', code: 'diffle:code-size' } as const;
let applied: Sizes | null = null;
let rem: number | null = null;
const beforeChange = new Set<() => void>();
const afterChange = new Set<() => void>();

/**
 * Root font size in CSS px. Every size in the client is in rem, so `html { font-size }`
 * in styles.css is the one knob that scales the whole app; layout math that must agree
 * with the stylesheet (row heights, the sticky header, pane widths) multiplies by this.
 * 16 outside a browser, so pure store code can run in node tests.
 */
export function remPx(): number {
  if (typeof document === 'undefined') return 16;
  // Cached: components read it on every render, and a computed style forces a style recalculation.
  if (rem === null) {
    const n = parseFloat(getComputedStyle(document.documentElement).fontSize);
    rem = Number.isFinite(n) && n > 0 ? n : 16;
  }
  return rem;
}

/** The code's size relative to the rest of the app; 1 until sizes are applied. */
export function codeScale(): number {
  return (applied?.code ?? 100) / 100;
}

function subscribe(onChange: () => void): () => void {
  afterChange.add(onChange);
  return () => afterChange.delete(onChange);
}

/** `remPx()` that re-renders its component when the text size changes. */
export function useRemPx(): number {
  return useSyncExternalStore(subscribe, remPx, () => 16);
}

/** `codeScale()` that re-renders its component when the code size changes. */
export function useCodeScale(): number {
  return useSyncExternalStore(subscribe, codeScale, () => 1);
}

/** Calls `listener` just before the sizes change, while the old layout can still be measured. */
export function onSizesChange(listener: () => void): () => void {
  beforeChange.add(listener);
  return () => beforeChange.delete(listener);
}

function readSize(key: string): Size {
  try {
    const stored = Number(localStorage.getItem(key));
    const size = SIZES.find((s) => s === stored);
    if (size) return size;
  } catch {
    /* storage unavailable */
  }
  return 100;
}

export function readSizes(): Sizes {
  return { text: readSize(KEYS.text), code: readSize(KEYS.code) };
}

export function storeSizes(sizes: Sizes): void {
  try {
    localStorage.setItem(KEYS.text, String(sizes.text));
    localStorage.setItem(KEYS.code, String(sizes.code));
  } catch {
    /* ignore */
  }
}

/** Scales the root font size (`html` in `styles/base.css`) and the code; a no-op when `sizes` are already applied. */
export function applySizes(sizes: Sizes): void {
  if (sizes.text === applied?.text && sizes.code === applied.code) return;
  for (const listener of beforeChange) listener();
  applied = sizes;
  document.documentElement.style.setProperty('--diffle-text-scale', String(sizes.text / 100));
  rem = null;
  for (const notify of afterChange) notify();
}
