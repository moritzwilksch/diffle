// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { MAX_MARKED_LINE, markRenderedWhitespace, markWhitespace } from '@/client/review/whitespace.js';

/** A rendered row as the highlighter emits it: one span per token, a word-diff mark nested in one. */
function row(): HTMLElement {
  const el = document.createElement('div');
  el.dataset.line = '1';
  el.innerHTML =
    '<span data-char="0">\t  </span><span data-char="3">x = </span>' +
    '<span data-char="7">"a<span data-diff-span="">  b</span>"</span><span data-char="13">\t</span>';
  return el;
}

describe('markWhitespace', () => {
  it('wraps each run of spaces and each tab, keeping the text', () => {
    const el = row();
    const text = el.textContent;
    markWhitespace(el);
    expect(el.textContent).toBe(text);
    expect(el.innerHTML).toBe(
      '<span data-char="0"><span data-ws="tab">\t</span><span data-ws="space">  </span></span>' +
        '<span data-char="3">x<span data-ws="space"> </span>=<span data-ws="space"> </span></span>' +
        '<span data-char="7">"a<span data-diff-span=""><span data-ws="space">  </span>b</span>"</span>' +
        '<span data-char="13"><span data-ws="tab">\t</span></span>',
    );
  });

  it('leaves a marked row as it is', () => {
    const el = row();
    markWhitespace(el);
    const html = el.innerHTML;
    markWhitespace(el);
    expect(el.innerHTML).toBe(html);
  });

  it('leaves a line longer than the viewer highlights unmarked', () => {
    const el = document.createElement('div');
    el.textContent = 'a '.repeat(MAX_MARKED_LINE);
    markWhitespace(el);
    expect(el.querySelector('[data-ws]')).toBeNull();
  });
});

describe('markRenderedWhitespace', () => {
  it("marks the rows in an item's shadow root, then only the rows the viewer writes afresh", () => {
    const host = document.createElement('div');
    const root = host.attachShadow({ mode: 'open' });
    const first = row();
    root.append(first);
    markRenderedWhitespace(host);
    expect(first.querySelectorAll('[data-ws]')).toHaveLength(6);
    // A re-render replaces rows; a row already marked is not walked again, so an edit to it stays.
    first.querySelector('[data-ws]')!.removeAttribute('data-ws');
    const second = row();
    root.append(second);
    markRenderedWhitespace(host);
    expect(first.querySelectorAll('[data-ws]')).toHaveLength(5);
    expect(second.querySelectorAll('[data-ws]')).toHaveLength(6);
  });
});
