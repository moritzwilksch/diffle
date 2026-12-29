import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from './fixtures.js';
import { activePath, gotoFile, header, selectLines } from './browser.js';
import {
  pushTour,
  readPrompt,
  readThreads,
  REPO_ROOT,
  runCli,
  seedReply,
  seedThreads,
  seedTourThread,
  waitForLsp,
} from './server.js';
import type { Page } from '@playwright/test';

const TOUR = `
<h1>Refunds count against sales</h1>
<p>Entries learn a kind, parsing reads it, and refunds that match no sale are reported.</p>
<h2>Entries learn their kind</h2>
<p>An <code>Entry</code> is a sale unless its <code>kind</code> says <strong>refund</strong>; a refund counts negative.</p>
<diffle-diff path="tally/ledger.py" lines="29-34"></diffle-diff>
<h2>Parsing reads the kind column</h2>
<diffle-card id="parse" title="A row defaults to a sale" icon="file-input">
  <p>Any other kind is refused.</p>
  <diffle-diff path="tally/ledger.py" lines="76-79"></diffle-diff>
</diffle-card>
<diffle-callout kind="warning"><p>An unknown kind now fails the whole file.</p></diffle-callout>
<h2>Unmatched refunds</h2>
<p>Refunds of something the account never sold.</p>
<diffle-callout kind="danger"><p>A refund with no matching sale used to count as income.</p></diffle-callout>
<diffle-diff path="tally/refunds.py" lines="12-22"></diffle-diff>
<p>It takes the ledger and hands back entries:</p>
<diffle-code path="tally/refunds.py" line="12">def unmatched_refunds(ledger: Ledger) -&gt; list[Entry]: ...</diffle-code>
<diffle-row>
<diffle-code lang="python" example title="A refund nobody sold">
&gt;&gt;&gt; unmatched_refunds(ledger)
[Entry(account="acme", description="lamp",
       kind="refund", ...)]
</diffle-code>
<diffle-code lang="python">
class Ledger:
    entries: list[Entry]
</diffle-code>
</diffle-row>
<diffle-diagram><svg viewBox="0 0 296 60">
  <rect x="8" y="8" width="280" height="44"/>
  <text x="16" y="22" class="code" lang="python"><tspan x="16" dy="0">def unmatched_refunds(</tspan><tspan x="16" dy="16">    ledger: Ledger) -&gt; list[Entry]</tspan></text>
</svg></diffle-diagram>
<h3><diffle-icon name="folder-tree"></diffle-icon> Where it lives</h3>
<diffle-tree title="Ledger and refunds · Python" icon="package" root="tally" paths="tally/ledger.py
tally/refunds.py
tally/currency.py"><diffle-file path="tally/refunds.py">start here: <diffle-symbol path="tally/refunds.py" line="12" name="unmatched_refunds"></diffle-symbol></diffle-file></diffle-tree>
<p>The CLI now <diffle-jump path="tally/cli.py" line="26">stops on an empty ledger</diffle-jump>.</p>
<table>
  <thead><tr><th>Kind</th><th>Counts as</th></tr></thead>
  <tbody><tr><td><diffle-icon name="circle-plus" tone="success"></diffle-icon> sale</td><td>its amount</td></tr>
  <tr><td><diffle-icon name="circle-minus" tone="error"></diffle-icon> refund</td><td>minus its amount</td></tr>
  <tr><td colspan="2">anything else fails the file</td></tr></tbody>
</table>
<p>Each row parses to an entry; a refund carries its kind:</p>
<diffle-code lang="json" example title="An entry, parsed">
{ "account": "acme", "description": "gadget", "amount": "80.00", "kind": "refund" }
</diffle-code>
<diffle-row>
<div><p>The CLI reads the ledger, and the ledger feeds the new refund check.</p>
<p>Only the refund check is new.</p></div>
<diffle-diagram><svg viewBox="0 0 336 52">
  <g><rect x="8" y="16" width="80" height="28"/><svg data-lucide="terminal" x="16" y="23"/><text x="36" y="30">CLI</text></g>
  <path d="M88 30 H128" class="arrow"/>
  <text x="108" y="20" class="c small">reads</text>
  <g><rect x="128" y="16" width="80" height="28"/><svg data-lucide="book-open" x="136" y="23"/><text x="156" y="30">Ledger</text></g>
  <path d="M208 30 H248" class="arrow"/>
  <text x="228" y="20" class="c small">feeds</text>
  <g class="accent"><rect x="248" y="16" width="80" height="28"/><svg data-lucide="undo-2" x="256" y="23"/><text x="276" y="30">Refunds</text></g>
</svg></diffle-diagram>
</diffle-row>
<h2>Finding unmatched refunds</h2>
<p>The check reads the ledger twice: once for sales, once for refunds.</p>
<diffle-walk path="tally/refunds.py" lines="12-22">
<diffle-note lines="14" title="One set per account">A missing account starts with an empty set.</diffle-note>
<diffle-note lines="15-17" title="Record each sale">Every sale adds its <code>description</code> to its account's set.</diffle-note>
<diffle-note lines="18-22" title="Keep the unmatched refunds">A refund stays when its account never sold that description.</diffle-note>
</diffle-walk>
<p>The same check, as data moves through it:</p>
<diffle-diagram><svg viewBox="0 0 432 52">
  <g step="1"><rect x="8" y="12" width="104" height="28"/><text x="16" y="26">Ledger entries</text></g>
  <g step="2"><path d="M112 26 H144" class="arrow"/><rect x="144" y="12" width="120" height="28"/><text x="152" y="26">Sales by account</text></g>
  <g step="3"><path d="M264 26 H296" class="arrow"/><rect x="296" y="12" width="128" height="28"/><text x="304" y="26">Unmatched refunds</text></g>
</svg>
<diffle-note title="Read every entry">The check reads the ledger's entries twice.</diffle-note>
<diffle-note title="Collect the sales">Each account's sold descriptions go into one set.</diffle-note>
<diffle-note title="Flag the refunds">A refund whose description is not in its account's set is flagged.</diffle-note>
</diffle-diagram>
<p>Before the check runs, the CLI reads each ledger:</p>
<diffle-trace>
<diffle-stop path="tally/cli.py" line="25">The CLI merges one ledger per file it is given.</diffle-stop>
<diffle-stop path="tally/ledger.py" line="95">Reading a file parses each CSV row into an entry.</diffle-stop>
<diffle-stop path="tally/ledger.py" line="77">A row without a <code>kind</code> counts as a sale.</diffle-stop>
</diffle-trace>
<p>The check could have read the ledger once:</p>
<diffle-tabs>
<diffle-tab title="Two passes" kind="chosen"><p>Sales first, then refunds, so a refund listed before its sale still matches.</p>
<diffle-diff path="tally/refunds.py" lines="18-22"></diffle-diff></diffle-tab>
<diffle-tab title="One pass" kind="rejected"><p>One pass flags a refund whose sale comes later in the file.</p></diffle-tab>
<diffle-tab title="A flagged refund" kind="example"><diffle-code lang="json" example>{ "account": "acme", "description": "gadget", "kind": "refund" }</diffle-code></diffle-tab>
</diffle-tabs>
<details><summary>Refunds in another currency</summary>
<p>A refund matches a sale by account and description alone; the currency plays no part.</p>
<diffle-diff path="tally/refunds.py" lines="21"></diffle-diff>
</details>
<p>Before this merges:</p>
<diffle-check>
<diffle-item context="An unknown kind now stops the whole file.">Should a bad row fail the file, or be skipped?</diffle-item>
<diffle-item>Is matching by description strict enough?</diffle-item>
<diffle-item context="The CLI exits 1 on an empty ledger.">Is exit code 1 right for an empty ledger?</diffle-item>
</diffle-check>
`;

/** Two walks, both in view on a laptop's screen. */
const TWO_WALKS = `
<h2>Refunds, in two parts</h2>
<diffle-walk path="tally/refunds.py" lines="14-17">
<diffle-note lines="14" title="One set per account">A missing account starts with an empty set.</diffle-note>
<diffle-note lines="15-17" title="Record each sale">Every sale adds its description.</diffle-note>
</diffle-walk>
<diffle-walk path="tally/refunds.py" lines="18-22">
<diffle-note lines="18-22" title="Keep the unmatched refunds">A refund stays when no sale matches it.</diffle-note>
</diffle-walk>
${'<p>Room to scroll the lower walk to the top.</p>'.repeat(30)}
`;

/** A short tour to comment on. */
const COMMENTED = `
<h1>Refunds count against sales</h1>
<h2>Entries learn their kind</h2>
<p>An <code>Entry</code> is a sale unless its <code>kind</code> says <strong>refund</strong>; a refund counts negative.</p>
<diffle-diff path="tally/ledger.py" lines="29-34"></diffle-diff>
<h2>Parsing reads the kind column</h2>
<p>Any other kind is refused.</p>
`;

/** The blocks that set the old code against the new: a versus, a morph, a contrast diagram, and a term. */
const CHANGES = `
<h2>Refunds count negative</h2>
<p>A refund row used to count as a sale. Each row now carries a <diffle-term def="Whether a row is a sale or a refund: the new kind column, a sale when empty.">kind</diffle-term>, and the total reads it.</p>
<diffle-versus input="A refund row: 1 gadget at 80.00">
<diffle-step path="tally/cli.py" line="25">The CLI reads and merges the ledger.</diffle-step>
<diffle-step>
<diffle-before path="tally/ledger.py" line="64">Parsing knows no kind column.</diffle-before>
<diffle-after path="tally/ledger.py" line="77">Parsing reads the kind, <code>refund</code>.</diffle-after>
</diffle-step>
<diffle-step>
<diffle-before path="tally/ledger.py" line="26" tone="error">The total adds 80.00 as income.</diffle-before>
<diffle-after path="tally/ledger.py" line="34" tone="success">The total subtracts 80.00.</diffle-after>
</diffle-step>
</diffle-versus>
<h2>Rounding moves to the currency module</h2>
<p>Every row's kind decides its sign before the totals are rounded.</p>
<diffle-morph><svg viewBox="0 0 448 112">
  <rect x="8" y="16" width="64" height="28"/><text x="16" y="30">CLI</text>
  <path d="M72 30 H104" class="arrow"/>
  <rect x="104" y="16" width="80" height="28"/><text x="112" y="30">Ledger</text>
  <path d="M184 30 H216" class="arrow"/>
  <rect x="216" y="16" width="80" height="28"/><text x="224" y="30">Totals</text>
  <g in="before"><path d="M256 44 V68" class="arrow"/></g>
  <g in="after"><path d="M296 30 H312 V82 H344" class="arrow"/><rect x="328" y="48" width="112" height="56" class="frame"/><text x="336" y="60" class="eyebrow">currency.py</text></g>
  <g in="after"><path d="M144 44 V68" class="arrow"/><rect x="104" y="68" width="80" height="28"/><text x="112" y="82">Refunds</text></g>
  <g move="128 0"><rect x="216" y="68" width="80" height="28"/><text x="224" y="82">Rounding</text></g>
</svg>
<diffle-before>The ledger rounds its own totals.</diffle-before>
<diffle-after>Rounding lives in the currency module, and a refund check reads the ledger.</diffle-after>
</diffle-morph>
<p>A sale and its refund cancel out:</p>
<diffle-diagram><svg viewBox="0 0 352 52">
  <g class="contrast-a"><rect x="8" y="12" width="104" height="28"/><svg data-lucide="circle-plus" x="16" y="19"/><text x="36" y="26">Sale 80.00</text></g>
  <g class="contrast-b"><rect x="128" y="12" width="112" height="28"/><svg data-lucide="circle-minus" x="136" y="19"/><text x="156" y="26">Refund 80.00</text></g>
  <path d="M240 26 H272" class="arrow"/>
  <rect x="272" y="12" width="72" height="28"/><text x="280" y="26">Total 0</text>
</svg></diffle-diagram>
`;

/** A card and a diagram to comment on as a whole. */
const BLOCKS = `
<h2>Parsing reads the kind column</h2>
<diffle-card id="parse" title="A row defaults to a sale">
  <p>Any other kind is refused.</p>
  <diffle-diff path="tally/ledger.py" lines="76-79"></diffle-diff>
</diffle-card>
<diffle-diagram><svg viewBox="0 0 216 52">
  <rect x="8" y="16" width="80" height="28"/><text x="48" y="30" class="c">CLI</text>
  <path d="M88 30 H128" class="arrow"/>
  <rect x="128" y="16" width="80" height="28"/><text x="168" y="30" class="c">Ledger</text>
</svg></diffle-diagram>
`;

/**
 * A card whose reading text holds "refused. A refund" twice, across two paragraph breaks, and whose
 * code block holds it once more: code and trees are no reading text, on the server or the page.
 */
const OPAQUE = `
<h2>Parsing reads the kind column</h2>
<diffle-card id="kind" title="A row knows its kind">
  <p>Unknown kinds are refused.</p>
  <p>A refund is no sale.</p>
  <diffle-tree title="Where it lives" paths="tally/ledger.py"></diffle-tree>
  <diffle-code lang="python">raise ValueError("refused. A refund")</diffle-code>
  <diffle-diff path="tally/ledger.py" lines="76-79"></diffle-diff>
  <p>Anything else is refused.</p>
  <p>A refund counts negative.</p>
</diffle-card>
`;

/** Selects `words` in the tour's article, as a reader dragging across them would. */
async function select(page: Page, words: string) {
  await page.evaluate((words) => {
    const article = document.querySelector('.tour-article')!;
    const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const at = n.textContent!.indexOf(words);
      if (at < 0) continue;
      const range = document.createRange();
      range.setStart(n, at);
      range.setEnd(n, at + words.length);
      document.getSelection()!.removeAllRanges();
      document.getSelection()!.addRange(range);
      return;
    }
    throw new Error(`"${words}" is not in the tour`);
  }, words);
}

/** The tour view once every card's lines rendered. */
async function showTour(page: Page) {
  const view = page.getByRole('region', { name: 'Tour view' });
  // The push reaches the page over its socket; until then T says there is no tour.
  await expect(async () => {
    if (!(await view.isVisible())) await page.keyboard.press('T');
    await expect(view).toBeVisible({ timeout: 500 });
  }).toPass();
  await expect(view.getByText('Loading…')).toHaveCount(0);
  // The icon map loads on a tour's first icon; until then an icon's place is empty.
  await expect(view.locator('.tour-icon:not(:has(svg))')).toHaveCount(0);
  return view;
}

test.describe('the tour', () => {
  test('T shows a pushed tour; n / p walk its sections, a jump opens the diff and Ctrl+o returns', async ({
    page,
    diffle,
  }) => {
    // Without a tour, T says how one comes and stays in the diff.
    await page.keyboard.press('T');
    await expect(page.getByText('No tour yet')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Tour view' })).toBeHidden();

    await expect(page.getByText('No tour yet')).toBeHidden();
    await pushTour(diffle.url, TOUR);
    const view = await showTour(page);
    await expect(view.locator('.tour-diagram-icon')).toHaveCount(3);
    // The comment panel under the contents says how a comment starts in the tour.
    await expect(page.getByText('Select words and press c to comment on them.')).toBeVisible();
    await expect(page).toHaveScreenshot('tour.png');
    const contents = page.getByRole('navigation', { name: 'Contents' });
    await expect(contents).toMatchAriaSnapshot({
      name: 'tour-contents.aria.yml',
    });

    // n takes the first section and scrolls its heading near the top; p does not go before it.
    await page.keyboard.press('n');
    await page.keyboard.press('n');
    await expect(contents.getByRole('button', { name: /Parsing reads/ })).toHaveAttribute('aria-current', 'step');
    await expect(page).toHaveScreenshot('tour-step.png');
    await page.keyboard.press('p');
    await page.keyboard.press('p');
    await expect(contents.getByRole('button', { name: /Entries learn/ })).toHaveAttribute('aria-current', 'step');
    await contents.getByRole('button', { name: /Unmatched refunds/ }).click();
    await expect(contents.getByRole('button', { name: /Unmatched refunds/ })).toHaveAttribute('aria-current', 'step');
    await expect(view.locator('aside[aria-label="danger"]')).toHaveScreenshot('tour-danger.png');
    await expect(view.locator('table')).toHaveScreenshot('tour-table.png');
    await expect(view.locator('.tour-block').filter({ hasText: 'Ledger and refunds · Python' })).toHaveScreenshot(
      'tour-tree.png',
    );
    await expect(view.getByRole('figure', { name: 'An entry, parsed' })).toHaveScreenshot('tour-example.png');
    await expect(view.locator('.tour-row').filter({ has: page.locator('.tour-diagram') })).toHaveScreenshot(
      'tour-row.png',
    );
    await expect(view.locator('.tour-row').filter({ has: page.locator('pre') })).toHaveScreenshot('tour-code.png');
    await expect(view.locator('.tour-diagram').filter({ has: page.locator('text.code') })).toHaveScreenshot(
      'tour-diagram-code.png',
    );

    // A jump leaves for the diff at its line; Ctrl+o comes back to the very offset it left, at once.
    const jumpLink = page.getByRole('button', { name: 'stops on an empty ledger' });
    const scroller = view
      .locator('article.tour-article')
      .locator('xpath=ancestor::div[contains(@class, "overflow-auto")]');
    // Mid-section, off any heading, so a return that lands a heading shows.
    await jumpLink.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    const left = await scroller.evaluate((el) => el.scrollTop);
    await jumpLink.click();
    await expect(view).toBeHidden();
    await expect.poll(() => activePath(page)).toBe('tally/cli.py');
    await page.keyboard.press('Control+o');
    // No polling: a glide would read short of `left` here, and still be moving a frame later.
    const back = await scroller.evaluate((el) => el.scrollTop);
    const later = await scroller.evaluate(
      (el) => new Promise<number>((done) => setTimeout(() => done(el.scrollTop), 300)),
    );
    expect([back, later]).toEqual([left, left]);
    await expect(contents.getByRole('button', { name: /Unmatched refunds/ })).toHaveAttribute('aria-current', 'step');
  });

  test('a file picked in the tree leaves the tour for the diff; Ctrl+o returns, and D leaves from the tree too', async ({
    page,
    diffle,
  }) => {
    await pushTour(diffle.url, TOUR);
    const view = await showTour(page);
    // A file far down the diff, whose card lands at the pane's top though the narrower tour panel widens the diff.
    await page.locator('file-tree-container [data-item-type="file"][data-item-path="tally/refunds.py"]').click();
    await expect(view).toBeHidden();
    await expect.poll(() => activePath(page)).toBe('tally/refunds.py');
    const pane = await page.locator('.codeview').boundingBox();
    await expect
      .poll(async () => Math.abs((await (await header(page, 'tally/refunds.py')).boundingBox())!.y - pane!.y))
      .toBeLessThan(48);
    await page.keyboard.press('Control+o');
    await expect(view).toBeVisible();

    // Focus handed back from the tree lands on the tour, so D reaches the keymap, not the tree's search.
    await page.keyboard.press('ControlOrMeta+Shift+e');
    await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toBe('FILE-TREE-CONTAINER');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('D');
    await expect(view).toBeHidden();
    await expect(page.locator('file-tree-container [data-file-tree-search-input]')).toHaveValue('');
  });

  test('a pushed tour opens its view; a tick, or a push while a comment is written, stays in the diff', async ({
    page,
    diffle,
  }) => {
    const view = page.getByRole('region', { name: 'Tour view' });
    const panel = page.locator('aside').last();
    await expect(view).toBeHidden();
    await pushTour(diffle.url, TOUR);
    await expect(view).toBeVisible();

    // Each wait on a seeded thread orders the check after the tour's own refetch.
    await page.keyboard.press('T');
    await expect(view).toBeHidden();
    const tick = await fetch(new URL('api/tour/ticks', diffle.url), {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ question: 'Is matching by description strict enough?', ticked: true }),
    });
    expect(tick.ok).toBe(true);
    await seedThreads(diffle.url, [{ path: 'tally/ledger.py', startLine: 30, body: 'After the tick.' }]);
    await expect(panel).toContainText('After the tick.');
    await expect(view).toBeHidden();

    await gotoFile(page, 'tally/ledger.py');
    await selectLines(page, 'tally/ledger.py', 3, 4);
    const composer = page.getByPlaceholder('Leave a comment…');
    await composer.fill('Half a thought');
    await pushTour(diffle.url, '<h2>A fresh tour</h2><p>Revised.</p>');
    await seedThreads(diffle.url, [{ path: 'tally/ledger.py', startLine: 31, body: 'After the push.' }]);
    await expect(panel).toContainText('After the push.');
    await expect(view).toBeHidden();
    await expect(composer).toHaveValue('Half a thought');
  });

  test('an icon draws the same live and in an export, an alias as its icon; a name Lucide lacks shows a placeholder naming it', async ({
    page,
    diffle,
    browser,
  }, testInfo) => {
    await pushTour(
      diffle.url,
      `<h2>Icons</h2>
<p><diffle-icon name="database"></diffle-icon> stores, <diffle-icon name="databse"></diffle-icon> was misspelt.</p>
<p><diffle-icon name="home"></diffle-icon> is an old name for <diffle-icon name="house"></diffle-icon>.</p>
<diffle-diagram><svg viewBox="0 0 120 44">
  <g><rect x="8" y="8" width="104" height="28"/><svg data-lucide="no-such-icon" x="16" y="15"/><text x="36" y="22">Store</text></g>
</svg></diffle-diagram>`,
    );
    const view = await showTour(page);
    const unknown = view.locator('svg:has(> title)');
    await expect(unknown.locator('title')).toHaveText(['Unknown icon "databse"', 'Unknown icon "no-such-icon"']);
    await expect(view.locator('article p').first()).toHaveScreenshot('tour-icon-unknown.png');
    const known = await view.locator('svg.lucide-database').evaluate((svg) => svg.outerHTML);
    // An alias Lucide keeps for a renamed icon draws that icon.
    const aliased = view.locator('article p').nth(1).locator('svg');
    const house = await aliased.evaluateAll((svgs) => svgs.map((svg) => svg.outerHTML));
    expect(house).toHaveLength(2);
    expect(house[0]).toBe(house[1]);

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export' }).click(),
    ]);
    const saved = testInfo.outputPath('icons.html');
    await download.saveAs(saved);
    const context = await browser.newContext();
    const file = await context.newPage();
    await file.setContent(await readFile(saved, 'utf8'));
    await expect(file.locator('svg:has(> title) title')).toHaveText([
      'Unknown icon "databse"',
      'Unknown icon "no-such-icon"',
    ]);
    // The file draws a known icon from the markup it baked, exactly as the review drew it.
    expect(await file.locator('svg.lucide-database').evaluate((svg) => svg.outerHTML)).toBe(known);
    expect(
      await file
        .locator('p')
        .nth(1)
        .locator('svg')
        .evaluateAll((svgs) => svgs.map((svg) => svg.outerHTML)),
    ).toEqual(house);
    await context.close();
  });

  test('diffle tour export saves the file Export saves, baked by the open tab, and it reads offline', async ({
    page,
    diffle,
    repo,
    browser,
  }, testInfo) => {
    await pushTour(diffle.url, TOUR);
    await showTour(page);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export' }).click(),
    ]);
    const clicked = testInfo.outputPath('clicked.html');
    await download.saveAs(clicked);
    const exported = testInfo.outputPath('exported.html');
    expect(await runCli(['tour', 'export', exported, '-C', repo])).toBe('');

    const html = await readFile(exported, 'utf8');
    expect(html).toBe(await readFile(clicked, 'utf8'));
    const context = await browser.newContext();
    const requests: string[] = [];
    await context.route('**/*', (route) => {
      requests.push(route.request().url());
      return route.abort();
    });
    const file = await context.newPage();
    await file.setContent(html);
    await expect(file.getByRole('heading', { level: 1, name: 'Refunds count against sales' })).toBeVisible();
    await expect(file.locator('diffs-container').first()).toBeVisible();
    expect(requests).toEqual([]);
    await context.close();
  });

  test('a walk lights one note at a time: l / h, its numbers and its gutter markers step through it; a note takes a comment', async ({
    page,
    diffle,
  }) => {
    await pushTour(diffle.url, TOUR);
    const view = await showTour(page);
    const walk = view.locator('figure[data-walk]');
    const contents = page.getByRole('navigation', { name: 'Contents' });
    await contents.getByRole('button', { name: /Finding unmatched/ }).click();
    await expect(contents.getByRole('button', { name: /Finding unmatched/ })).toHaveAttribute('aria-current', 'step');
    const note = walk.locator('.tour-note');
    // At rest the diff shows plainly, each note's number on the gutter of its first line.
    await expect(note).toHaveCount(0);
    await expect(walk).toHaveScreenshot('tour-walk.png');

    // l takes the walk's first note, then its second: its lines lit, its text under them.
    await page.keyboard.press('l');
    await page.keyboard.press('l');
    await expect(walk.getByRole('button', { name: /^Note 2/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(note).toContainText('Record each sale');
    await expect(walk).toHaveScreenshot('tour-walk-note.png');

    // A number in the header or on the gutter takes its note; h steps back, past the first to rest.
    await walk.getByRole('button', { name: /^Note 3/ }).click();
    await expect(note).toContainText('Keep the unmatched refunds');
    await walk.locator('[data-mark="1"]').click();
    await expect(note).toContainText('One set per account');
    await page.keyboard.press('h');
    await expect(note).toHaveCount(0);

    // The stepper's controls stay where they are on every step: predictable places to click.
    const controls = walk.getByRole('group', { name: 'Notes' }).getByRole('button');
    // Measured from the walk's corner: a step may scroll the page.
    const boxes = () =>
      controls.evaluateAll((els) =>
        els.map((el) => {
          const [box, walk] = [el.getBoundingClientRect(), el.closest('figure')!.getBoundingClientRect()];
          return [box.left - walk.left, box.top - walk.top, box.width, box.height];
        }),
      );
    const atRest = await boxes();
    expect(atRest).toHaveLength(5);
    for (const n of [1, 2, 3]) {
      await walk.getByRole('button', { name: new RegExp(`^Note ${n}`) }).click();
      await expect(note).toHaveCount(1);
      expect(await boxes()).toEqual(atRest);
    }
    await walk.getByRole('button', { name: /^Note 3/ }).click();
    await expect(note).toHaveCount(0);

    // A note's words take a comment like prose.
    await page.keyboard.press('l');
    await select(page, 'starts with an empty set');
    await page.keyboard.press('c');
    await expect(view.getByPlaceholder('Leave a comment…')).toBeFocused();
    await page.keyboard.type('Why a set?');
    await page.keyboard.press('Control+Enter');
    await expect(view.getByText('Why a set?')).toBeVisible();
    expect(await readPrompt(diffle.url)).toContain(
      '(tour) 4. Finding unmatched refunds, in the note "One set per account" in the walk of tally/refunds.py:12-22\n\n> starts with an empty set',
    );
  });

  test('a stepped diagram lights one step at a time, its note under the drawing', async ({ page, diffle }) => {
    await pushTour(diffle.url, TOUR);
    const view = await showTour(page);
    await page
      .getByRole('navigation', { name: 'Contents' })
      .getByRole('button', { name: /Finding unmatched/ })
      .click();
    const diagram = view.locator('figure[data-stepped]');
    const note = diagram.locator('.tour-note');
    await diagram.scrollIntoViewIfNeeded();
    await expect(note).toHaveCount(0);
    await expect(diagram).toHaveScreenshot('tour-diagram-steps.png');

    await diagram.getByRole('button', { name: /^Step 2/ }).click();
    await expect(note).toContainText('Collect the sales');
    await expect(diagram.locator('g[data-lit]')).toHaveCount(1);
    await page.mouse.move(0, 0);
    await expect(diagram).toHaveScreenshot('tour-diagram-step.png');

    // The taken number again returns the drawing to rest.
    await diagram.getByRole('button', { name: /^Step 2/ }).click();
    await expect(note).toHaveCount(0);
    await expect(diagram.locator('svg[data-stepping]')).toHaveCount(0);
  });

  test('a trace shows one stop at a time: its tabs, its numbers and its line lit among its neighbours', async ({
    page,
    diffle,
  }) => {
    await pushTour(diffle.url, TOUR);
    const view = await showTour(page);
    await page
      .getByRole('navigation', { name: 'Contents' })
      .getByRole('button', { name: /Finding unmatched/ })
      .click();
    const trace = view.locator('figure[data-trace]');
    const note = trace.locator('.tour-note');
    await trace.scrollIntoViewIfNeeded();
    // It starts on its first stop.
    await expect(note).toContainText('merges one ledger per file');
    await expect(trace.getByRole('button', { name: /^Stop 1/ })).toHaveAttribute('aria-pressed', 'true');

    await trace.getByRole('button', { name: 'ledger.py' }).first().click();
    await expect(note).toContainText('parses each CSV row');
    await expect(trace.locator('figcaption')).toContainText('95');
    await page.mouse.move(0, 0);
    await expect(trace).toHaveScreenshot('tour-trace.png');
    await trace.getByRole('button', { name: /^Stop 3/ }).click();
    await expect(note).toContainText('counts as a sale');
  });

  test('tabs show one pane at a time, each titled and marked with what it is', async ({ page, diffle }) => {
    await pushTour(diffle.url, TOUR);
    const view = await showTour(page);
    await page
      .getByRole('navigation', { name: 'Contents' })
      .getByRole('button', { name: /Finding unmatched/ })
      .click();
    const tabs = view.locator('.tour-tabs');
    await tabs.scrollIntoViewIfNeeded();
    await expect(tabs.getByRole('tabpanel')).toContainText('Sales first, then refunds');
    await expect(tabs.getByText('Loading…')).toHaveCount(0);
    await expect(tabs).toHaveScreenshot('tour-tabs.png');

    await tabs.getByRole('tab', { name: /One pass/ }).click();
    await expect(tabs.getByRole('tab', { name: /One pass/ })).toHaveAttribute('aria-selected', 'true');
    await expect(tabs.getByRole('tabpanel')).toContainText('flags a refund whose sale comes later');
    await expect(tabs.getByRole('tabpanel')).not.toContainText('Sales first');
  });

  test('details fold away what the main path can do without', async ({ page, diffle }) => {
    await pushTour(diffle.url, TOUR);
    const view = await showTour(page);
    const details = view.locator('details');
    await details.scrollIntoViewIfNeeded();
    await expect(details.getByText('the currency plays no part')).toBeHidden();
    await expect(details).toHaveScreenshot('tour-details.png');
    await details.getByText('Refunds in another currency').click();
    await expect(details.getByText('the currency plays no part')).toBeVisible();
    await expect(details.getByText('Loading…')).toHaveCount(0);
    await page.mouse.move(0, 0);
    await expect(details).toHaveScreenshot('tour-details-open.png');
  });

  test('a checklist takes ticks and answers, and the prompt carries what is open or answered', async ({
    page,
    diffle,
  }) => {
    await pushTour(diffle.url, TOUR);
    const view = await showTour(page);
    const check = view.getByRole('region', { name: 'Checklist' });
    await check.scrollIntoViewIfNeeded();
    await expect(check.getByText('0 of 3 decided')).toBeVisible();
    await expect(check).toHaveScreenshot('tour-check.png');

    await check.getByRole('checkbox', { name: /strict enough/ }).check();
    await expect(check.getByText('1 of 3 decided')).toBeVisible();
    await check
      .getByRole('listitem')
      .filter({ hasText: 'empty ledger' })
      .getByRole('button', { name: 'Answer' })
      .click();
    await expect(view.getByPlaceholder('Leave a comment…')).toBeFocused();
    await page.keyboard.type('Yes: scripts treat it as a failure.');
    await page.keyboard.press('Control+Enter');
    await expect(check.getByRole('button', { name: 'Show answer' })).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(check).toHaveScreenshot('tour-check-answered.png');

    const prompt = await readPrompt(diffle.url, { checklist: true });
    expect(prompt).toContain(
      '(check) 4. Finding unmatched refunds, open\n\n> Should a bad row fail the file, or be skipped?\n\n(no answer yet)',
    );
    expect(prompt).toContain('> Is exit code 1 right for an empty ledger?\n\nYes: scripts treat it as a failure.');
    expect(prompt).not.toContain('strict enough');

    // yy copies the checklist from the tour view alone; the diff view copies the comments.
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
    await page.mouse.click(1, 1);
    await page.keyboard.press('y');
    await page.keyboard.press('y');
    await expect.poll(clipboard).toBe(prompt);
    await page.keyboard.press('T');
    await expect(view).toBeHidden();
    await page.keyboard.press('y');
    await page.keyboard.press('y');
    await expect.poll(clipboard).toBe(await readPrompt(diffle.url));
    expect(await clipboard()).not.toContain('(check)');
  });

  test('a versus runs the old and the new code on one input, side by side, one step lit at a time', async ({
    page,
    diffle,
    browser,
  }, testInfo) => {
    await pushTour(diffle.url, CHANGES);
    const view = await showTour(page);
    const versus = view.locator('figure[data-versus]');
    await versus.scrollIntoViewIfNeeded();
    // Each run shows its own side's line: the old run's as removed, the new run's as added.
    await expect(versus.locator('diffs-container')).toHaveCount(5);
    await expect(versus.locator('.tour-versus-row')).toHaveCount(3);
    await expect(versus.getByLabel('fails', { exact: true })).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(versus).toHaveScreenshot('tour-versus.png');

    await versus
      .getByRole('button', { name: /^Step 3/ })
      .first()
      .click();
    await expect(versus.locator('.tour-versus-row[data-lit]')).toContainText('subtracts 80.00');
    await page.mouse.move(0, 0);
    await expect(versus).toHaveScreenshot('tour-versus-step.png');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(versus).toHaveScreenshot('tour-versus-dark.png');
    await page.emulateMedia({ colorScheme: 'light' });

    // h steps back, and the taken number again returns the runs to rest.
    await page.keyboard.press('h');
    await expect(versus.locator('.tour-versus-row[data-lit]')).toContainText('reads the kind');
    await versus
      .getByRole('button', { name: /^Step 2/ })
      .first()
      .click();
    await expect(versus.locator('.tour-versus-row[data-lit]')).toHaveCount(0);

    // An export keeps each run's line, the morph's states and the terms' definitions.
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export' }).click(),
    ]);
    const saved = testInfo.outputPath('changes.html');
    await download.saveAs(saved);
    const file = await (await browser.newContext()).newPage();
    await file.setContent(await readFile(saved, 'utf8'));
    const baked = file.locator('figure[data-versus]');
    await baked.scrollIntoViewIfNeeded();
    await expect(baked).toHaveScreenshot('tour-export-versus.png');
    await file.locator('figure[data-morph-block]').getByRole('tab', { name: 'Diff' }).click();
    await expect(file.locator('figure[data-morph-block] .tour-legend')).toContainText('where it was');
    await file.locator('dfn.tour-term').hover();
    await expect(file.getByRole('tooltip')).toContainText('sale or a refund');
  });

  test('a morph switches its drawing between before and after, and its Diff colours the change', async ({
    page,
    diffle,
  }) => {
    await pushTour(diffle.url, CHANGES);
    const view = await showTour(page);
    const morph = view.locator('figure[data-morph-block]');
    const state = (name: string) => morph.getByRole('tab', { name });
    await morph.scrollIntoViewIfNeeded();
    await expect(state('Before')).toHaveAttribute('aria-selected', 'true');
    await expect(morph.locator('.tour-note')).toContainText('rounds its own totals');
    await page.mouse.move(0, 0);
    await expect(morph).toHaveScreenshot('tour-morph-before.png');

    await state('After').click();
    await expect(morph.locator('.tour-note')).toContainText('currency module');
    await page.mouse.move(0, 0);
    await expect(morph).toHaveScreenshot('tour-morph-after.png');

    // The Diff shows both states at once, the change coloured over where the moved part was.
    await state('Diff').click();
    await page.mouse.move(0, 0);
    await expect(state('Diff')).toHaveAttribute('aria-selected', 'true');
    await expect(morph.locator('.tour-legend')).toHaveText(/added.*removed.*moved.*where it was/);
    await expect(morph).toHaveScreenshot('tour-morph-diff.png');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(morph).toHaveScreenshot('tour-morph-diff-dark.png');
    await page.emulateMedia({ colorScheme: 'light' });

    const contrast = view.locator('svg.tour-diagram').last();
    await expect(contrast).toHaveScreenshot('tour-diagram-contrast.png');
  });

  test('a term shows its definition on hover, and again at its first use in a later section', async ({
    page,
    diffle,
  }) => {
    await pushTour(diffle.url, CHANGES);
    const view = await showTour(page);
    const defined = view.locator('dfn.tour-term');
    await expect(defined).toHaveText('kind');
    const repeated = view.locator('span.tour-term');
    // The versus's sentences in the first section say "kind" again, plainly; the next section's first use repeats the definition.
    await expect(repeated).toHaveCount(1);
    await expect(repeated).toHaveAttribute('aria-description', /sale or a refund/);
    await expect(view.locator('h2').nth(1).locator('xpath=following-sibling::p[1]')).toContainText('kind decides');

    await defined.hover();
    const tip = page.getByRole('tooltip');
    await expect(tip).toHaveText('Whether a row is a sale or a refund: the new kind column, a sale when empty.');
    // The tip hangs outside the term's line, so the shot spans both, and nothing else on the page.
    // The tip scales in: measure it once it has opened, not while it grows.
    await tip.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));
    const [text, hung] = [(await defined.boundingBox())!, (await tip.boundingBox())!];
    // Whole pixels, the size taken from the tip's own box, which hangs from the term's left edge.
    const [x, y] = [Math.round(hung.x) - 8, Math.round(text.y) - 8];
    const [width, height] = [Math.round(hung.width) + 16, Math.round(hung.y + hung.height - text.y) + 16];
    await expect(page).toHaveScreenshot('tour-term.png', { clip: { x, y, width, height } });
    await page.mouse.move(0, 0);
    await expect(tip).toHaveCount(0);
  });

  test('l and h step one block: the topmost wholly in view, marked so', async ({ page, diffle }) => {
    await pushTour(diffle.url, TWO_WALKS);
    const view = await showTour(page);
    const [upper, lower] = [view.locator('figure[data-walk]').first(), view.locator('figure[data-walk]').last()];
    const stepper = (walk: typeof upper) => walk.getByRole('group', { name: 'Notes' });
    await expect(stepper(upper)).toHaveAttribute('data-targeted');
    await expect(stepper(lower)).not.toHaveAttribute('data-targeted');

    await page.keyboard.press('l');
    await expect(upper.locator('.tour-note')).toContainText('One set per account');
    await expect(lower.locator('.tour-note')).toHaveCount(0);

    // Scrolled past the upper walk, the lower one takes the keys.
    await page.keyboard.press('h');
    await lower.evaluate((el) => {
      const page = el.closest('.overflow-auto')!;
      page.scrollTop += el.getBoundingClientRect().top - page.getBoundingClientRect().top - 8;
    });
    await expect(stepper(lower)).toHaveAttribute('data-targeted');
    await page.keyboard.press('l');
    await expect(lower.locator('.tour-note')).toContainText('Keep the unmatched refunds');
    await expect(upper.locator('.tour-note')).toHaveCount(0);
  });

  test.describe('in a wide window', () => {
    test.use({ viewport: { width: 1680, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });

    test('selected words take a comment in the margin; the agent answers, the prompt carries it, and a revision it loses keeps it below', async ({
      page,
      diffle,
    }) => {
      await pushTour(diffle.url, COMMENTED);
      const view = await showTour(page);
      const button = view.getByRole('button', { name: 'Comment', exact: true });
      // A block's button leaves with the pointer, and waits for a pointer on its way to it.
      const diff = view.locator('figure').first();
      await diff.hover();
      await expect(button).toBeVisible();
      await view.getByText('Any other kind is refused.').hover();
      await expect(button).toBeHidden();
      await diff.hover();
      await button.click();
      await expect(view.getByPlaceholder('Leave a comment…')).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(view.getByPlaceholder('Leave a comment…')).toBeHidden();

      await select(page, 'a refund counts negative');
      const margin = view.getByLabel('Comments');
      await expect(view.getByRole('button', { name: 'Comment', exact: true })).toBeVisible();
      await page.keyboard.press('c');
      await expect(view.getByPlaceholder('Leave a comment…')).toBeFocused();
      await page.keyboard.type('Negative in which total?');
      await page.keyboard.press('Control+Enter');
      const card = margin.locator('.tour-margin-card').filter({ hasText: 'Negative in which total?' });
      await expect(card).toBeVisible();
      await expect(card).toContainText('"a refund counts negative"');

      // The agent answers from its own session; the reply shows on the card, marked as the agent's.
      const [thread] = await readThreads(diffle.url);
      await seedReply(diffle.url, thread!.id, {
        body: 'In the account total.',
        author: 'agent',
      });
      await expect(card).toContainText('In the account total.');
      await page.mouse.click(1, 1);
      await expect(page).toHaveScreenshot('tour-comment.png');
      expect(await readPrompt(diffle.url)).toContain(
        '(tour) 1. Entries learn their kind, in a <p>\n\n> a refund counts negative\n\nNegative in which total?\n\n(agent) In the account total.',
      );

      // yy copies every comment, the code's and the tour's, as in the diff.
      await seedThreads(diffle.url, [{ path: 'tally/ledger.py', startLine: 30, body: 'Why a blank line?' }]);
      await expect(page.getByRole('navigation', { name: 'Contents' })).toBeVisible();
      await page.keyboard.press('y');
      await page.keyboard.press('y');
      await expect(page.getByText('Copied all comments')).toBeVisible();
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      expect(copied).toBe(await readPrompt(diffle.url, { checklist: true }));
      expect(copied).toContain('tally/ledger.py:30');
      expect(copied).toContain('(tour) 1. Entries learn their kind, in a <p>');

      // The tour's side panel lists every thread under the contents, as the diff's does.
      const side = page.getByRole('complementary').filter({ hasText: 'Negative in which total?' });
      await expect(side).toContainText('Why a blank line?');
      await expect(page.getByText('Copied all comments')).toBeHidden();
      await expect(page).toHaveScreenshot('tour-side.png');
      await side.getByText('Negative in which total?').click();
      await expect(margin.locator('.tour-margin-card[data-active]')).toContainText('Negative in which total?');
      await side.getByText('Why a blank line?').click();
      await expect(view).toBeHidden();
      await expect.poll(() => activePath(page)).toBe('tally/ledger.py');
      await page.keyboard.press('T');
      await expect(view).toBeVisible();

      // The comment panel opens the thread back in the tour.
      await page.keyboard.press('T');
      await page.getByRole('complementary').getByText('Negative in which total?').click();
      await expect(view).toBeVisible();

      // A revision that drops the words keeps the thread, below the tour.
      await pushTour(diffle.url, COMMENTED.replace('a refund counts negative', 'refunds subtract'));
      const lost = view.getByRole('region', {
        name: 'Comments not in this tour',
      });
      await expect(lost).toContainText('Negative in which total?');
      await expect(view.getByText('1 comment not in this tour')).toBeVisible();
      await expect(lost).toHaveScreenshot('tour-comment-lost.png');
      await expect(margin.locator('.tour-margin-card')).toHaveCount(0);
    });

    test('a selection across a card that holds a tree and code lands where the server reads it', async ({
      page,
      diffle,
    }) => {
      await pushTour(diffle.url, OPAQUE);
      const view = await showTour(page);
      // From the last paragraph but one into the last: the card holds the selection.
      await page.evaluate(() => {
        const article = document.querySelector('.tour-article')!;
        const text = (words: string) => {
          const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT);
          for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.textContent!.includes(words)) return n;
          throw new Error(`"${words}" is not in the tour`);
        };
        const [from, to] = [text('Anything else is refused.'), text('A refund counts negative.')];
        const range = document.createRange();
        range.setStart(from, from.textContent!.indexOf('refused.'));
        range.setEnd(to, 'A refund'.length);
        document.getSelection()!.removeAllRanges();
        document.getSelection()!.addRange(range);
      });
      await page.keyboard.press('c');
      await page.keyboard.type('Refused how?');
      await page.keyboard.press('Control+Enter');
      await expect(view.locator('.tour-margin-card').filter({ hasText: 'Refused how?' })).toBeVisible();

      const [thread] = await readThreads(diffle.url);
      expect(thread!.stale).toBe(false);
      expect(thread!.anchor).toMatchObject({
        element: { tag: 'diffle-card', handle: 'kind' },
        target: { on: 'text', quoted: 'refused. A refund', occurrence: 1 },
      });
    });
  });

  test.describe("in a wide window, a block's Comment button", () => {
    test.use({ viewport: { width: 1680, height: 900 } });

    test("a block's Comment button takes the free margin beside the thread, never covering it", async ({
      page,
      diffle,
    }) => {
      await pushTour(diffle.url, COMMENTED);
      const view = await showTour(page);
      const button = view.getByRole('button', { name: 'Comment', exact: true });
      const diff = view.locator('figure').first();
      await diff.hover();
      await button.click();
      await expect(view.getByPlaceholder('Leave a comment…')).toBeFocused();
      await page.keyboard.type('Which lines count?');
      await page.keyboard.press('Control+Enter');
      const card = view.locator('.tour-margin-card').filter({ hasText: 'Which lines count?' });
      await expect(card).toBeVisible();

      await diff.hover();
      await expect(button).toBeVisible();
      const [b, c] = [(await button.boundingBox())!, (await card.boundingBox())!];
      expect(b.y >= c.y + c.height || b.y + b.height <= c.y).toBe(true);
      await expect(page).toHaveScreenshot('tour-comment-button-clear.png');
    });

    test('regression: crowded cards stay put under a resting pointer; opening a thread moves its card to its anchor', async ({
      page,
      diffle,
    }) => {
      const questions = ['Skip a bad row?', 'Is matching strict enough?', 'Is exit code 1 right?'];
      await pushTour(
        diffle.url,
        `<h2>Before this merges</h2><p>Three questions.</p><diffle-check>${questions.map((q) => `<diffle-item>${q}</diffle-item>`).join('')}</diffle-check>`,
      );
      await seedTourThread(diffle.url, [2, 0], 'Skip it and report it at the end, with its line number. '.repeat(4));
      await seedTourThread(diffle.url, [2, 1], 'yes');
      await seedTourThread(diffle.url, [2, 2], 'no');
      const view = await showTour(page);
      const cards = view.locator('.tour-margin-card');
      await expect(cards).toHaveCount(3);
      const tops = () => cards.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
      const before = await tops();

      // The last card's lower edge: the card would leave the pointer if hovering moved it to its anchor.
      const last = (await cards.nth(2).boundingBox())!;
      await page.mouse.move(last.x + last.width / 2, last.y + last.height - 4);
      await expect(cards.nth(2)).toHaveAttribute('data-active');
      const seen = await cards.evaluateAll(async (els) => {
        const layouts = new Set<string>();
        for (let i = 0; i < 30; i++) {
          await new Promise(requestAnimationFrame);
          layouts.add(els.map((el) => Math.round(el.getBoundingClientRect().top)).join(' '));
        }
        return [...layouts];
      });
      expect(seen).toEqual([before.join(' ')]);

      await page.getByRole('complementary').getByText('no', { exact: true }).click();
      await expect.poll(async () => (await tops())[2]!).toBeLessThan(before[2]!);
    });

    test("a deep block's Comment button opens the composer level with it, without moving the page", async ({
      page,
      diffle,
    }) => {
      const filler = Array.from(
        { length: 6 },
        (_, i) => `<h2>Step ${i + 1}</h2><p>${'Context the reader needs first. '.repeat(30)}</p>`,
      ).join('');
      await pushTour(
        diffle.url,
        `${filler}<h2>Parsing</h2>${BLOCKS}`.replace('<h2>Parsing reads the kind column</h2>', ''),
      );
      const view = await showTour(page);
      const card = view.locator('[data-card="parse"]');
      await card.scrollIntoViewIfNeeded();
      const scroller = view.locator('.tour-layout').locator('..');
      const before = await scroller.evaluate((el) => el.scrollTop);
      expect(before).toBeGreaterThan(500);
      await card.locator('p').hover();
      await view.getByRole('button', { name: 'Comment', exact: true }).click();

      const composer = view.getByPlaceholder('Leave a comment…');
      await expect(composer).toBeFocused();
      await expect(composer).toBeInViewport();
      const top = async (el: typeof card) => (await el.boundingBox())!.y;
      expect(Math.abs((await top(view.locator('.tour-margin-card'))) - (await top(card)))).toBeLessThanOrEqual(1);
      expect(Math.abs((await scroller.evaluate((el) => el.scrollTop)) - before)).toBeLessThanOrEqual(1);
    });

    test("a diff in a card keeps its button while the pointer crosses the card to it; selected code takes the diff's comment", async ({
      page,
      diffle,
    }) => {
      await pushTour(diffle.url, BLOCKS);
      const view = await showTour(page);
      const button = view.getByRole('button', { name: 'Comment', exact: true });
      const diff = view.locator('[data-card="parse"] figure');
      const composer = view.getByPlaceholder('Leave a comment…');

      // From the diff to its button, the pointer crosses the card's padding: the card's own button
      // must not take the diff's place on the way.
      await diff.hover();
      const to = (await button.boundingBox())!;
      const from = (await diff.boundingBox())!;
      expect(Math.abs(to.y - from.y)).toBeLessThanOrEqual(1);
      await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 });
      await page.mouse.down();
      await page.mouse.up();
      await expect(composer).toBeFocused();
      await page.keyboard.type('Why these lines?');
      await page.keyboard.press('Control+Enter');
      await expect(view.locator('.tour-margin-card').filter({ hasText: 'Why these lines?' })).toBeVisible();

      // Code dragged across in the diff, its rows in a shadow tree, takes a comment on the diff as a whole.
      const rows = diff.locator('diffs-container');
      const box = (await rows.boundingBox())!;
      await page.mouse.move(box.x + 60, box.y + 30);
      await page.mouse.down();
      await page.mouse.move(box.x + 300, box.y + 30, { steps: 10 });
      await page.mouse.up();
      await expect(button).toHaveAttribute('title', 'Comment on this block as a whole (c)');
      await page.keyboard.press('c');
      await expect(composer).toBeFocused();
      await page.keyboard.type('And the code?');
      await page.keyboard.press('Control+Enter');
      await expect(view.locator('.tour-margin-card').filter({ hasText: 'And the code?' })).toBeVisible();

      const threads = await readThreads(diffle.url);
      const onDiff = { element: { tag: 'diffle-diff' }, target: { on: 'element' } };
      expect(threads.map((t) => [t.messages[0]!.body, t.anchor]).sort()).toMatchObject([
        ['And the code?', onDiff],
        ['Why these lines?', onDiff],
      ]);
    });
  });

  test('a diagram box takes a comment with a click and a card with its button; a narrow page shows them under their blocks', async ({
    page,
    diffle,
  }) => {
    await pushTour(diffle.url, BLOCKS);
    const view = await showTour(page);
    await view.locator('.tour-diagram').getByText('Ledger').click();
    await expect(view.getByPlaceholder('Leave a comment…')).toBeFocused();
    await page.keyboard.type('Does the ledger check this?');
    await page.keyboard.press('Control+Enter');
    await view.locator('[data-card="parse"] p').hover();
    await view.getByRole('button', { name: 'Comment', exact: true }).click();
    await expect(view.getByPlaceholder('Leave a comment…')).toBeFocused();
    await page.keyboard.type('Why a sale by default?');
    await page.keyboard.press('Control+Enter');

    const threads = view.locator('.tour-inline-threads');
    await expect(threads).toHaveCount(2);
    await expect(threads.first()).toContainText('card "A row defaults to a sale"');
    await expect(threads.last()).toContainText('box "Ledger"');
    const contents = page.getByRole('navigation', { name: 'Contents' });
    await expect(contents.getByRole('button', { name: /Parsing reads/ })).toContainText('2');
    await page.mouse.move(1, 1);
    await expect(page).toHaveScreenshot('tour-comment-inline.png');
    const prompt = await readPrompt(diffle.url);
    expect(prompt).toContain(
      '(tour) 1. Parsing reads the kind column, on the card #parse\n\n> A row defaults to a sale',
    );
    expect(prompt).toContain('(tour) 1. Parsing reads the kind column, on a box in the diagram\n\n> Ledger');
  });

  test.describe('over the working tree', () => {
    test.use({ revs: ['working'], args: ['--watch'] });

    test('a card whose lines left the review says so in place, and a new push replaces the tour', async ({
      page,
      diffle,
      repo,
    }) => {
      await pushTour(
        diffle.url,
        `<h2>Refunds come out sorted</h2>
        <diffle-diff path="tally/refunds.py" lines="18-25"></diffle-diff>
        <h2>Net per account</h2>
        <diffle-card id="net" title="Net is sales minus refunds">
          <p>Each account nets its refunds against its sales.</p>
          <diffle-diff path="tally/refunds.py" lines="28-30"></diffle-diff>
        </diffle-card>`,
      );
      const view = await showTour(page);
      await expect(view.getByText('stale')).toHaveCount(0);

      // The agent keeps editing: the file shrinks under the second card.
      const file = join(repo, 'tally/refunds.py');
      const lines = (await readFile(file, 'utf8')).split('\n');
      await writeFile(file, lines.slice(0, 26).join('\n'));
      const stale = page.locator('[data-card="net"]');
      await expect(stale.getByText('are no longer in the review')).toBeVisible({
        timeout: 15000,
      });
      await expect(view.getByText('1 stale diff')).toBeVisible();
      const contents = page.getByRole('navigation', { name: 'Contents' });
      await expect(contents.getByRole('button', { name: /Net per account/ })).toContainText('stale');
      await expect(contents.getByRole('button', { name: /Refunds come out sorted/ })).not.toContainText('stale');
      await expect(stale).toHaveScreenshot('tour-stale-card.png');

      // A push replaces the tour in place; the contents follow.
      await pushTour(diffle.url, '<h2>A fresh tour</h2><p>Revised.</p>');
      await expect(contents.getByRole('button')).toHaveText(['1A fresh tour']);
      await expect(view.getByText('1 stale diff')).toBeHidden();
    });
  });

  test.describe('with a language server', () => {
    // The fake server finds references by whole words, as in the graph's scenarios.
    test.use({
      args: [
        '--lsp',
        `python=${JSON.stringify(process.execPath)} ${JSON.stringify(join(REPO_ROOT, 'test/lsp/fake-lsp.mjs'))}`,
      ],
      env: { PATH: '/usr/bin:/bin', FAKE_LSP_GRAPH: '1' },
    });

    test('Export saves the tour as one file that reads offline: its rows coloured, its blocks stepping, nothing that needs diffle', async ({
      page,
      diffle,
      browser,
    }, testInfo) => {
      await waitForLsp(diffle.url);
      await pushTour(diffle.url, TOUR);
      const view = await showTour(page);
      const decided = view.getByRole('checkbox', { name: 'Decided: Should a bad row fail the file, or be skipped?' });
      // The export bakes the ticks the page read back.
      const readBack = page.waitForResponse((r) => r.url().endsWith('/api/tour') && r.request().method() === 'GET');
      await decided.check();
      await readBack;
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: 'Export' }).click(),
      ]);
      expect(download.suggestedFilename()).toBe('refunds-count-against-sales.html');
      const saved = testInfo.outputPath('tour.html');
      await download.saveAs(saved);
      await expect(view).toBeVisible();
      await diffle.stop();

      const html = await readFile(saved, 'utf8');
      // It opens by naming the packages its script bundles, as the export build lists them.
      expect(html).toMatch(
        /^<!doctype html>\n<!--\nThis page was exported from diffle\.[^]*\nreact-dom \d+\.\d+\.\d+ \(MIT\)\n/,
      );
      // It closes with every licence that list owes, in full, each text once; no `--` ends a comment early.
      const [, opening, closing] = /^<!doctype html>\n(<!--\n[^]*?\n-->)\n[^]*\n(<!--\n[^]*\n-->)\n$/.exec(html) ?? [];
      for (const notice of [opening, closing]) expect(notice?.slice(4, -3)).not.toContain('--');
      expect(`${opening}\n\n${closing}`).toMatchSnapshot('tour-export-licences.txt');
      // Nothing in it names a place to load from.
      expect(html).not.toMatch(/\b(?:src|href|action)\s*=\s*["']?(?:https?:|\/\/)/i);
      expect(html).not.toMatch(/url\(\s*["']?(?:https?:|\/\/)/i);
      const context = await browser.newContext({ viewport: page.viewportSize() });
      const requests: string[] = [];
      await context.route('**/*', (route) => {
        requests.push(route.request().url());
        return route.abort();
      });
      const file = await context.newPage();
      await file.setContent(html);
      await file.evaluate(() => document.fonts.ready);
      await expect(file.locator('diffs-container').first()).toBeVisible();

      // Every control steps a block or takes a section; nothing opens a diff, comments or ticks.
      expect(await file.locator('input, textarea').count()).toBe(0);
      // The one link names who made the file: diffle's repository, in a tab of its own.
      const links = await file
        .locator('a')
        .evaluateAll((all) =>
          all.map((a) => [a.getAttribute('href'), a.getAttribute('target'), a.getAttribute('rel')]),
        );
      expect(links).toEqual([['https://github.com/moritzwilksch/diffle', '_blank', 'noopener']]);
      const buttons = await file
        .locator('button')
        .evaluateAll((all) => all.map((b) => b.getAttribute('aria-label') ?? b.getAttribute('title') ?? b.textContent));
      expect(buttons.join('\n')).toMatchSnapshot('tour-export-buttons.txt');
      await expect(file).toHaveScreenshot('tour-export.png');

      // The walk lights its first note, its sentence under its lines.
      const walk = file.locator('[data-walk]');
      await walk.scrollIntoViewIfNeeded();
      await file.keyboard.press('l');
      await expect(walk.locator('.tour-note')).toContainText('One set per account');
      await expect(walk).toHaveScreenshot('tour-export-walk.png');
      await file.emulateMedia({ colorScheme: 'dark' });
      await expect(walk).toHaveScreenshot('tour-export-walk-dark.png');
      await file.emulateMedia({ colorScheme: 'light' });

      // A symbol chip keeps the hover its language server gave at export. `l` revealed its note by a
      // smooth scroll, which Playwright does not freeze: placing the chip mid-glide lands it elsewhere.
      const scroller = file.locator('.tour-export-page');
      const settle = () =>
        scroller.evaluate(
          (page) =>
            new Promise<void>((done) => {
              let last = NaN;
              const watch = () =>
                page.scrollTop === last ? done() : ((last = page.scrollTop), setTimeout(watch, 100));
              watch();
            }),
        );
      const chip = file.locator('.tour-chip');
      await settle();
      await chip.scrollIntoViewIfNeeded();
      await chip.hover();
      await expect(chip.getByRole('tooltip')).toContainText('def f() -> None');
      await expect(file).toHaveScreenshot('tour-export-hover.png');

      // The checklist shows what was decided at export, as marks.
      const check = file.getByRole('region', { name: 'Checklist' });
      await check.scrollIntoViewIfNeeded();
      await expect(check).toHaveScreenshot('tour-export-check.png');

      // On a phone the contents wait behind a bar under the article, in larger type. Its next and
      // previous take sections; a second tap while the first still scrolls moves on from the one it took.
      await file.setViewportSize({ width: 390, height: 844 });
      await scroller.evaluate((page) => page.scrollTo({ top: 0 }));
      await settle();
      const where = file.locator('.tour-export-where');
      await expect(where).toHaveText('Refunds count against sales');
      await expect(file).toHaveScreenshot('tour-export-phone.png');
      const next = file.getByRole('button', { name: 'Next section' });
      await next.click();
      await next.click();
      await expect(where).toHaveText(/^2\/4\s*Parsing reads the kind column$/);
      await settle();
      // The section opens the contents as a sheet; taking an entry closes it.
      await where.click();
      const sheet = file.locator('.tour-export-sheet');
      await expect(sheet.locator('[aria-current]')).toContainText('Parsing reads the kind column');
      await expect(file).toHaveScreenshot('tour-export-phone-contents.png');
      await sheet
        .getByRole('button')
        .filter({ hasText: /^3\s*Unmatched refunds$/ })
        .click();
      await expect(sheet).toBeHidden();
      await expect(where).toHaveText(/^3\/4\s*Unmatched refunds$/);
      await settle();
      await file.emulateMedia({ colorScheme: 'dark' });
      await expect(file).toHaveScreenshot('tour-export-phone-dark.png');
      // Between a phone and the sidebar, the bar with the desktop's type.
      await file.setViewportSize({ width: 720, height: 844 });
      await settle();
      await expect(file).toHaveScreenshot('tour-export-narrow.png');

      // A host that wraps the file in its own page and reset, as claude.ai does (a light
      // color-scheme, a 14px system font on body), changes none of the tour's look, here in dark.
      const article = file.locator('.tour-article');
      const look = () =>
        article.evaluate((a) => {
          const own = getComputedStyle(a);
          return {
            font: `${own.fontSize} ${own.fontFamily}`,
            color: own.color,
            background: getComputedStyle(a.closest('.tour-export')!).backgroundColor,
            scheme: getComputedStyle(document.documentElement).colorScheme,
          };
        });
      const bare = await look();
      await file.setContent(
        `<!doctype html><html><head><style>:root{color-scheme:light}body{margin:0;font:14px system-ui}</style></head><body>${html}</body></html>`,
      );
      expect(await look()).toEqual(bare);
      expect(bare.scheme).toBe('dark');
      expect(requests).toEqual([]);
      await context.close();
    });

    test('a symbol chip is coloured as in the diff, hovers, and opens the symbol menu; on the old side it only shows', async ({
      page,
      diffle,
    }) => {
      await waitForLsp(diffle.url);
      await pushTour(
        diffle.url,
        `<h2>Parsing reads the kind</h2>
        <p><diffle-symbol path="tally/ledger.py" line="75" name="parse_row"></diffle-symbol> turns a row into an
        <diffle-symbol path="tally/ledger.py" line="15" name="Entry" side="old"></diffle-symbol>.</p>`,
      );
      const view = await showTour(page);
      await expect(view.locator('code[title="Symbol navigation works on the new side only"]')).toHaveText('Entry');
      // Both chips take the colours the highlighter gives them on their lines.
      await expect(view.locator('article p')).toHaveScreenshot('tour-symbols.png');

      // Hovering the chip with a server shows the diff's hover card.
      const chip = view.getByRole('button', { name: 'parse_row' });
      await chip.hover();
      await expect(page.locator('.hover-markdown')).toContainText('def f() -> None');
      await expect(page).toHaveScreenshot('tour-symbol-hover.png');

      // A click opens the diff's symbol menu over the tour; References lists them there.
      await chip.click();
      const menu = page.getByRole('menu');
      await expect(menu).toBeVisible();
      await expect(page).toHaveScreenshot('tour-symbol-menu.png');
      await menu.getByRole('button', { name: /References/ }).click();
      await expect(menu).toHaveCount(0);
      const list = page.getByRole('dialog', { name: 'References' });
      await expect(list).toBeVisible();
      await expect(list).toMatchAriaSnapshot({
        name: 'tour-references.aria.yml',
      });

      // Esc returns to the tour; Enter jumps to the diff, and Ctrl+o comes back.
      await page.keyboard.press('Escape');
      await expect(list).toBeHidden();
      await expect(view).toBeVisible();
      // The list opens once its request answers; Enter before that would reach nothing, and the open
      // list would hide the tour from role queries, so the jump is checked where it lands.
      await chip.click();
      await expect(menu).toBeVisible();
      await page.keyboard.type('gA');
      await expect(list).toBeVisible();
      await page.keyboard.press('Enter');
      await expect(list).toBeHidden();
      await expect.poll(() => activePath(page)).toBe('tally/ledger.py');
      await expect(view).toBeHidden();
      await page.keyboard.press('Control+o');
      await expect(view).toBeVisible();

      // gd from the menu goes to the definition, which the fake server puts on line 2 of the same file.
      await chip.click();
      await expect(menu).toBeVisible();
      await page.keyboard.type('gd');
      await expect(menu).toHaveCount(0);
      await expect(view).toBeHidden();
      await expect(page.locator('[data-line][data-selected-line]').first()).toHaveAttribute('data-line', '2');
    });

    test("an excerpt's symbols hover, tint where they recur and open the symbol menu as in the diff; code the agent wrote stays inert", async ({
      page,
      diffle,
    }) => {
      await waitForLsp(diffle.url);
      await pushTour(
        diffle.url,
        `<h2>Parsing reads the kind</h2>
        <diffle-diff path="tally/ledger.py" lines="75-76"></diffle-diff>
        <diffle-code lang="python" example>parse_row({})</diffle-code>`,
      );
      const view = await showTour(page);
      const [excerpt, code] = [view.locator('figure').nth(0), view.locator('figure').nth(1)];
      const symbol = (block: typeof excerpt) => block.locator('span[data-char]', { hasText: /^parse_row$/ }).first();

      // The excerpt's lines are the file's: hovering a symbol asks its language server.
      const tooltip = page.locator('.hover-markdown');
      await expect(async () => {
        await page.mouse.move(0, 0);
        await symbol(excerpt).hover();
        await expect(tooltip).toContainText('def f() -> None', { timeout: 2000 });
      }).toPass({ timeout: 10000 });
      await expect(page).toHaveScreenshot('tour-excerpt-hover.png');

      // Resting on a symbol tints where it recurs in the excerpt, as the diff does; leaving clears it.
      const tinted = () =>
        page.evaluate(() => {
          const registry = (CSS as unknown as { highlights: Map<string, Iterable<AbstractRange>> }).highlights;
          const texts = (name: string) => [...(registry.get(name) ?? [])].map((range) => range.toString());
          return { read: texts('diffle-tour-occurrence-read'), write: texts('diffle-tour-occurrence-write') };
        });
      await excerpt.locator('span[data-char]', { hasText: /^row$/ }).first().hover();
      await expect.poll(tinted).toEqual({ read: ['row', 'row'], write: [] });
      await expect(excerpt).toHaveScreenshot('tour-excerpt-occurrences.png');
      await page.mouse.move(0, 0);
      await expect.poll(tinted).toEqual({ read: [], write: [] });

      // A click opens the diff's symbol menu over the tour; gd goes to the definition in the diff.
      await symbol(excerpt).click();
      const menu = page.getByRole('menu');
      await expect(menu).toBeVisible();
      await expect(menu).toContainText('parse_row');
      await page.keyboard.type('gd');
      await expect(menu).toHaveCount(0);
      await expect(view).toBeHidden();
      await expect(page.locator('[data-line][data-selected-line]').first()).toHaveAttribute('data-line', '2');
      await page.keyboard.press('Control+o');
      await expect(view).toBeVisible();

      // The agent's own code names no line of the review: no hover, no menu.
      await symbol(code).hover();
      await page.waitForTimeout(600);
      await expect(tooltip).toHaveCount(0);
      await symbol(code).click();
      await expect(menu).toHaveCount(0);
    });
  });
});
