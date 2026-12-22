import { expect, test as base } from './fixtures.js';

// Browser zoom is a per-host profile preference, which a browser served over the wire cannot take.
// Blink applies page zoom through the same effective zoom as the CSS `zoom` property, so the root
// is zoomed before the first layout instead; the layout rounding under test is the same.
const ZOOM_110 = 1.1;

const test = base.extend({
  context: async ({ context }, use) => {
    await context.addInitScript((zoom) => {
      document.addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.zoom = String(zoom);
      });
    }, ZOOM_110);
    await use(context);
  },
});

// At 110% zoom Chromium's fixed-point layout leaves boxes a fraction off whole pixels; the tree once
// painted an ellipsis over every name that fit (pierrecomputer/pierre#816). A name counts as cut,
// and gets its path as a tooltip, when its box or a part of it overflows (`cutNames.ts`).
test('regression: names that fit show no ellipsis at 110% browser zoom', async ({ page }) => {
  expect(await page.evaluate(() => Number(getComputedStyle(document.documentElement).zoom))).toBeCloseTo(ZOOM_110, 5);
  const tree = page.locator('file-tree-container');
  await expect(tree.locator('[data-item-type="file"]').first()).toBeVisible();
  // Every fixture name fits the sidebar, so no text may be wider than its box, by any fraction.
  await expect
    .poll(() =>
      tree.locator('[data-item-section="content"] > :first-child').evaluateAll(
        (names) =>
          names.filter((name) =>
            [name, ...name.querySelectorAll('[data-truncate-container]')].some((el) => {
              const text = document.createRange();
              text.selectNodeContents(el);
              return text.getBoundingClientRect().width > el.getBoundingClientRect().width + 0.01;
            }),
          ).length,
      ),
    )
    .toBe(0);
  await expect(page.locator('aside.tree-theme')).toHaveScreenshot('zoomed-tree.png');
});
