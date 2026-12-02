import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from './fixtures.js';
import { clickLine, fileItem, gotoFile } from './browser.js';

test('searches the current file and highlights the matches', async ({ page }) => {
  await gotoFile(page, 'tally/ledger.py');
  await page.keyboard.press('/');
  const search = page.locator('[data-content-search]');
  await search.fill('refund');
  await search.press('Enter');
  await expect(page.getByText(/^1 \/ \d+$/)).toBeVisible();
  await expect(page).toHaveScreenshot('search.png');
});

test('/ prefills the search with the selected text', async ({ page }) => {
  await gotoFile(page, 'tally/ledger.py');
  // Scoped to the file: other files above it hold `amount` tokens too.
  const ledger = await fileItem(page, 'tally/ledger.py');
  await ledger
    .locator('span[data-char]', { hasText: /^amount$/ })
    .first()
    .dblclick();
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe('amount');
  await page.keyboard.press('/');
  const search = page.locator('[data-content-search]');
  await expect(search).toHaveValue('amount');
  // The prefill is selected, so typing replaces an accidental one.
  await page.keyboard.type('total');
  await expect(search).toHaveValue('total');
});

test('/ prefills the search with the word `w` focused', async ({ page }) => {
  await gotoFile(page, 'tally/ledger.py');
  // Line 33 is `amount = self.unit_price * self.quantity`.
  await clickLine(page, 'tally/ledger.py', 33);
  await page.mouse.move(0, 0);
  await page.keyboard.press('w');
  await page.keyboard.press('w');
  await page.keyboard.press('w');
  await page.keyboard.press('/');
  await expect(page.locator('[data-content-search]')).toHaveValue('unit_price');
});

test('regression: opening and closing local search does not accumulate scroll drift', async ({ page }) => {
  await gotoFile(page, 'tally/ledger.py');
  const scroller = page.locator('.codeview');
  const before = await scroller.evaluate((element) => element.scrollTop);
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('/');
    await expect(page.locator('[data-content-search]')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-content-search]')).toHaveCount(0);
    await expect
      .poll(async () => Math.abs((await scroller.evaluate((element) => element.scrollTop)) - before))
      .toBeLessThanOrEqual(1);
  }
});

test('regression: an unsubmitted search keeps its draft and focus after its header is virtualized', async ({
  page,
}) => {
  await gotoFile(page, 'tally/ledger.py');
  await page.keyboard.press('/');
  const input = page.locator('[data-content-search]');
  await input.fill('unfinished refund query');
  const scroller = page.locator('.codeview');
  const before = await scroller.evaluate((element) => element.scrollTop);
  await scroller.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await expect(input).toHaveCount(0);
  await scroller.evaluate((element, top) => {
    element.scrollTop = top;
  }, before);
  await expect(input).toHaveValue('unfinished refund query');
  await expect(input).toBeFocused();
  await expect
    .poll(async () => Math.abs((await scroller.evaluate((element) => element.scrollTop)) - before))
    .toBeLessThanOrEqual(1);
});

test('regression: a filename filter survives moving focus into the diff', async ({ page }) => {
  await gotoFile(page, 'tally/ledger.py');
  const filter = page.locator('file-tree-container [data-file-tree-search-input]');
  await filter.fill('ledger');
  await page.locator('.codeview').click({ position: { x: 200, y: 100 } });
  await expect(page.locator('.codeview')).toBeFocused();
  await expect(filter).toHaveValue('ledger');
  await expect(page.locator('file-tree-container [data-item-type="file"]')).toHaveCount(2);
});

test.describe('a line the viewer cuts short', () => {
  // An untracked file in working mode, so the fixture's history (and its pinned hashes) stay put.
  const LONG = 'table.js';
  const cells = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `"${prefix}${i}"`).join(',');
  // The viewer cuts a line at 1000 characters; the needle sits past the cut.
  const line = `export const table = [${cells('row', 150)},"NEEDLE",${cells('tail', 10)}];`;
  const withLongLine = test.extend({
    repo: async ({ repo }, use) => {
      await writeFile(join(repo, LONG), `// generated\n${line}\n`);
      await use(repo);
    },
  });
  withLongLine.use({ revs: ['working'] });

  withLongLine('a search landing past the cut shows the line whole and marks the match', async ({ page }) => {
    expect(line.indexOf('NEEDLE')).toBeGreaterThan(1000);
    await gotoFile(page, LONG);
    const item = await fileItem(page, LONG);
    const showFull = item.getByRole('button', { name: 'Show full line' });
    await expect(showFull).toHaveCount(1);
    await page.keyboard.press('/');
    const search = page.locator('[data-content-search]');
    await search.fill('NEEDLE');
    await search.press('Enter');
    await expect(page.getByText(/^1 \/ 1$/)).toBeVisible();
    await expect(showFull).toHaveCount(0);
    await expect
      .poll(() => page.evaluate(() => [...(CSS.highlights.get('diffle-search-current') ?? [])].map(String)))
      .toEqual(['NEEDLE']);
    await expect(item).toHaveScreenshot('long-line-match.png');
  });
});
