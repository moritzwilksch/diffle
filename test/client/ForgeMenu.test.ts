// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ForgeMetadata, Snapshot } from '@/shared/protocol.js';

vi.mock('@/client/api.js', () => ({ api: { forge: () => new Promise(() => {}) } }));
const { useStore } = await import('@/client/store.js');
const { ForgeMenu } = await import('@/client/header/ForgeMenu.js');
const { useKeymap } = await import('@/client/keyboard/useKeymap.js');
const { defineDiffStub } = await import('./views.js');
defineDiffStub();
function App() {
  useKeymap();
  return createElement(ForgeMenu);
}
let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  useStore.setState({
    snapshot: {} as Snapshot,
    forgeMenuOpen: false,
    forge: { status: 'loading' },
    modeMenuOpen: false,
    helpOpen: false,
  });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
});
const press = (key: string) =>
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

it('o opens repository information during lookup; Escape and outside clicks dismiss it', async () => {
  await act(() => root.render(createElement(App)));
  await act(() => press('o'));
  expect(host.querySelector('[role="dialog"]')).not.toBeNull();
  expect(host.textContent).toContain('Loading…');
  expect(host.textContent).not.toContain('No GitHub origin');
  await act(() => press('Escape'));
  expect(host.querySelector('[role="dialog"]')).toBeNull();
  await act(() => host.querySelector('button')!.click());
  await act(() => document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
  expect(host.querySelector('[role="dialog"]')).toBeNull();
});

it('shows PR metadata from another repository, then the origin when no PR matches', async () => {
  const metadata: ForgeMetadata = {
    version: 1,
    forge: 'GitHub',
    repository: 'alice/fork',
    repositoryUrl: 'https://github.com/alice/fork',
    reason: 'The comparison does not match the pull request diff',
    pullRequest: {
      repository: 'upstream/project',
      number: 42,
      title: 'Improve parsing',
      url: 'https://github.com/upstream/project/pull/42',
      state: 'OPEN',
      isDraft: true,
    },
  };
  useStore.setState({ forgeMenuOpen: true, forge: { status: 'ready', data: metadata } });
  await act(() => root.render(createElement(App)));
  expect(host.textContent).toContain('#42 Improve parsing');
  expect(host.textContent).toContain('upstream/project');
  expect(host.textContent).toContain(metadata.reason);
  expect(host.querySelector(`a[href="${metadata.pullRequest!.url}"]`)).not.toBeNull();
  await act(() =>
    useStore.setState({
      forge: {
        status: 'ready',
        data: { ...metadata, pullRequest: null, reason: 'Lookup failed: gh is not installed' },
      },
    }),
  );
  expect(host.textContent).toContain('Lookup failed: gh is not installed');
  expect(host.textContent).toContain('alice/fork');
  expect(host.querySelector('a')?.href).toBe('https://github.com/alice/fork');
});
