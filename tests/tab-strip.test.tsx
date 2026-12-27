// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, expect, test } from 'vitest';
import { GoogleTabStrip } from '../src/renderer/src/GoogleTabStrip';
import type { UiSnapshot } from '../src/shared/ipc';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const calls: unknown[][] = [];
const api = new Proxy({}, { get: (_t, name: string) => (...args: unknown[]) => void calls.push([name, ...args]) });

beforeEach(() => {
  calls.length = 0;
  (window as unknown as { missiondesk: unknown }).missiondesk = api;
});

function render(steps: { back: boolean; forward: boolean }): HTMLButtonElement[] {
  const snapshot = {
    accounts: [{ id: 'a1', service: 'google', name: 'Work' }],
    activeAccountId: 'a1',
    googleTabs: { a1: { tabs: [{ id: 'main', title: 'Gmail' }], active: 'main', ...steps } },
  } as unknown as UiSnapshot;
  const host = document.createElement('div');
  act(() => createRoot(host).render(<GoogleTabStrip snapshot={snapshot} />));
  return [...host.querySelectorAll<HTMLButtonElement>('.tab-steps button')];
}

test('back, forward and reload, in that order', () => {
  expect(render({ back: true, forward: true }).map((b) => b.getAttribute('aria-label'))).toEqual(['Back', 'Forward', 'Reload']);
});

test('reload works on a page with nowhere to go back or forward', () => {
  const [back, forward, reload] = render({ back: false, forward: false });
  expect([back.disabled, forward.disabled, reload.disabled]).toEqual([true, true, false]);
  act(() => reload.click());
  expect(calls).toEqual([['reloadPage']]);
});
