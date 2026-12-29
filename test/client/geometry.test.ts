import { describe, expect, it } from 'vitest';
import { overflow, reviewGeometry } from '@/client/review/geometry.js';

describe('review geometry', () => {
  it.each([
    { rem: 14.4, lineHeight: 18, spacing: 7, diffHeaderHeight: 39, hunkSeparatorHeight: 29 },
    { rem: 16, lineHeight: 20, spacing: 8, diffHeaderHeight: 44, hunkSeparatorHeight: 32 },
    { rem: 18, lineHeight: 23, spacing: 9, diffHeaderHeight: 50, hunkSeparatorHeight: 36 },
  ])('shares row, header and separator sizes with CSS at $rem px/rem', ({ rem, ...metrics }) => {
    const { itemMetrics, css } = reviewGeometry(rem, 1);
    expect(itemMetrics).toEqual(metrics);
    expect(css).toContain(`--diffs-line-height: ${metrics.lineHeight}px;`);
    expect(css).toContain(`--diffs-gap-block: ${metrics.spacing}px;`);
    expect(css).toContain(`--diffs-gap-inline: ${metrics.spacing}px;`);
    expect(css).toContain(`height: ${metrics.diffHeaderHeight}px;`);
    expect(css).toContain(`min-height: ${metrics.diffHeaderHeight}px;`);
    expect(css).toContain(`[data-separator='line-info'] { height: ${metrics.hunkSeparatorHeight}px; }`);
  });

  it('scales the code rows alone, leaving headers and separators at the app size', () => {
    const { itemMetrics, css } = reviewGeometry(16, 1.5);
    expect(itemMetrics).toEqual({ lineHeight: 30, spacing: 8, diffHeaderHeight: 44, hunkSeparatorHeight: 32 });
    expect(css).toContain('--diffs-font-size: 20px;');
  });

  it('quantizes primitive sizes before composing them, so fractional roots cannot accumulate row drift', () => {
    const { itemMetrics, layout, edge } = reviewGeometry(13.37, 1);
    for (const value of [...Object.values(itemMetrics), ...Object.values(layout), edge]) {
      expect(Number.isInteger(value)).toBe(true);
    }
    expect(itemMetrics.diffHeaderHeight).toBe(itemMetrics.lineHeight + 3 * itemMetrics.spacing);
  });
});

describe('overflow', () => {
  const view = { top: 100, bottom: 400 };

  it('is zero for a row fully inside the region below the sticky header', () => {
    expect(overflow(view, { top: 130, bottom: 150 }, 30)).toBe(0);
    expect(overflow(view, { top: 380, bottom: 400 }, 30)).toBe(0);
  });

  it('is negative by the part hidden under the sticky header, even when the row is inside the scroller box', () => {
    expect(overflow(view, { top: 110, bottom: 130 }, 30)).toBe(-20);
    expect(overflow(view, { top: 90, bottom: 110 })).toBe(-10);
  });

  it('is positive by the part past the bottom edge', () => {
    expect(overflow(view, { top: 390, bottom: 410 }, 30)).toBe(10);
  });
});
