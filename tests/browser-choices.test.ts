import { describe, expect, test } from 'vitest';
import { browserChoices } from '../src/main/links/browser-choices';

const profiles = [
  { dir: 'Profile 2', name: 'Client X' },
  { dir: 'Default', name: 'Personal', email: 'me@gmail.com' },
];
const safari = { name: 'Safari', path: '/Applications/Safari.app' };
const firefox = { name: 'Firefox', path: '/Applications/Firefox.app' };
const chrome = { name: 'Google Chrome', path: '/Applications/Google Chrome.app' };

describe('the browsers offered for a clicked link', () => {
  test("the space's Chrome profile comes first, then the rest", () => {
    expect(browserChoices({ profiles, apps: [safari, firefox, chrome], picked: 'Default', defaultApp: safari })).toEqual([
      { kind: 'chrome', dir: 'Default', name: 'Personal' },
      { kind: 'chrome', dir: 'Profile 2', name: 'Client X' },
      { kind: 'default', name: 'Safari' },
      { kind: 'app', name: 'Firefox', path: '/Applications/Firefox.app' },
    ]);
  });

  test('with no profile for the space, the default browser comes first', () => {
    expect(browserChoices({ profiles, apps: [safari, firefox], picked: null, defaultApp: safari })[0]).toEqual({ kind: 'default', name: 'Safari' });
  });

  test('a profile Chrome no longer lists is not first', () => {
    expect(browserChoices({ profiles, apps: [], picked: 'Profile 9' })[0]).toEqual({ kind: 'default' });
  });

  test('without Chrome profiles, Chrome itself is offered', () => {
    expect(browserChoices({ profiles: [], apps: [safari, chrome], picked: null, defaultApp: safari })).toEqual([
      { kind: 'default', name: 'Safari' },
      { kind: 'app', name: 'Google Chrome', path: '/Applications/Google Chrome.app' },
    ]);
  });
});
