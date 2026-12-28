import { isHomeHost, SERVICES } from '../src/main/accounts/services';
import { readsPhoto } from '../src/main/avatars/sources';
import { parseNewAccount } from '../src/main/ipc-validation';
import { chainStep, routeLink, routeRedirect, signInFor } from '../src/main/links/router';
import { parseUnread } from '../src/main/unread/parsers';
import { googleSignInUserAgent, userAgentFor } from '../src/main/views/user-agent';
import { defaultAccountName } from '../src/shared/account-name';
import { isMeetUrl, meetAppFor, waitsForGoogleSignIn } from '../src/shared/meet-app';
import { ssoGroups } from '../src/shared/sso';
import type { ServiceId, Space } from '../src/shared/types';

const MEETING = 'https://meet.google.com/abc-defg-hij';
const acc = (id: string, service: ServiceId, spaceId?: string) => ({ id, service, ...(spaceId ? { spaceId } : {}) });
const space = (id: string, extra: Partial<Space> = {}): Space => ({ id, name: id, ...extra });
const free = (): boolean => false;

describe('Google Meet as its own app', () => {
  test('an account is accepted, named after the service, with its logo as icon and no unread count', () => {
    expect(parseNewAccount({ service: 'meet', name: 'Meet', color: '#111111' })).toEqual({ service: 'meet', name: 'Meet', color: '#111111' });
    expect(defaultAccountName('meet')).toBe('Google Meet');
    expect(readsPhoto('meet')).toBe(false);
    expect(parseUnread('meet', '(3) Meet')).toBeNull();
  });

  test('only Meet is its own page: other Google pages and lookalikes are not', () => {
    expect(isHomeHost('meet', 'meet.google.com')).toBe(true);
    expect(isHomeHost('meet', 'mail.google.com')).toBe(false);
    expect(isHomeHost('meet', 'meet.google.com.evil.example')).toBe(false);
  });

  test('it starts at a sign-in that returns to Meet (signed out, Meet itself shows an advert page)', () => {
    const start = SERVICES.meet.startUrl;
    expect(new URL(start).hostname).toBe('accounts.google.com');
    expect(signInFor('meet', start)).toBe(true);
    const chain = chainStep('meet', start, { signIn: false, trusted: true });
    expect(routeRedirect({ service: 'meet', url: 'https://meet.google.com/', chain })).toBe('allow');
  });

  test("Google's sign-in and a company's stay in the app; a sign-in for another site doesn't", () => {
    const google = 'https://accounts.google.com/v3/signin/identifier?continue=https://meet.google.com/';
    expect(routeLink({ service: 'meet', url: google, disposition: 'navigate' })).toEqual({ kind: 'stay' });
    expect(routeLink({ service: 'meet', url: 'https://idp.acme.example/sso', disposition: 'navigate', currentUrl: google, signingIn: true })).toEqual({ kind: 'stay' });
    const other = 'https://accounts.google.com/o/oauth2/auth?redirect_uri=https%3A%2F%2Fevil.example';
    expect(routeLink({ service: 'meet', url: other, disposition: 'navigate' })).toEqual({ kind: 'external', url: other });
  });

  test('a meeting it opens in a new window becomes a tab, so a call in progress is never replaced', () => {
    expect(routeLink({ service: 'meet', url: MEETING, disposition: 'navigate' })).toEqual({ kind: 'stay' });
    expect(routeLink({ service: 'meet', url: MEETING, disposition: 'new-window' })).toEqual({ kind: 'extra-tab', url: MEETING });
  });

  test("it presents the user agent Google accepts, as Google accounts do", () => {
    const ua = 'Mozilla/5.0 Chrome/140.0.0.0 Electron/45.3.4 Safari/537.36';
    expect(userAgentFor('meet', ua)).toBe(ua);
    expect(googleSignInUserAgent('meet', 'https://accounts.google.com/', ua)).toBeNull();
  });

  test("it joins its space's Google sign-in", () => {
    expect(ssoGroups([acc('g', 'google', 'S'), acc('m', 'meet', 'S')], [space('S')])).toEqual([{ spaceId: 'S', identityId: 'g', members: ['g', 'm'] }]);
  });
});

describe('meetAppFor: the Meet app that opens a Google account’s meetings', () => {
  test('the one in the same space, signed in as that account', () => {
    expect(meetAppFor('g', [acc('g', 'google', 'S'), acc('m', 'meet', 'S')], [space('S')], free)).toBe('m');
  });

  test("none in another space, or outside spaces: it may be another person's sign-in", () => {
    expect(meetAppFor('g', [acc('g', 'google', 'S'), acc('m', 'meet', 'T')], [space('S'), space('T')], free)).toBeNull();
    expect(meetAppFor('g', [acc('g', 'google'), acc('m', 'meet')], [], free)).toBeNull();
  });

  test('none for a second Google account of the space, whose sign-in is not the shared one', () => {
    const accounts = [acc('g', 'google', 'S'), acc('g2', 'google', 'S'), acc('m', 'meet', 'S')];
    expect(meetAppFor('g2', accounts, [space('S')], free)).toBeNull();
    expect(meetAppFor('g2', accounts, [space('S', { googleAccountId: 'g2' })], free)).toBe('m');
  });

  test('none when the space does not share its Google sign-in', () => {
    expect(meetAppFor('g', [acc('g', 'google', 'S'), acc('m', 'meet', 'S')], [space('S', { shareGoogle: false })], free)).toBeNull();
  });

  test('never one that is in a call', () => {
    const accounts = [acc('g', 'google', 'S'), acc('m', 'meet', 'S'), acc('m2', 'meet', 'S')];
    expect(meetAppFor('g', accounts.slice(0, 2), [space('S')], (id) => id === 'm')).toBeNull();
    expect(meetAppFor('g', accounts, [space('S')], (id) => id === 'm')).toBe('m2');
  });
});

test('isMeetUrl: Meet over https only', () => {
  expect(isMeetUrl(MEETING)).toBe(true);
  expect(isMeetUrl('https://meet.google.com/new')).toBe(true);
  for (const u of ['http://meet.google.com/abc-defg-hij', 'https://meet.google.com.evil.example/', 'https://calendar.google.com/', 'nope']) expect(isMeetUrl(u)).toBe(false);
});

test("waitsForGoogleSignIn: only Google's first step, where nothing has been typed yet", () => {
  expect(waitsForGoogleSignIn('https://accounts.google.com/v3/signin/identifier?continue=https://meet.google.com/')).toBe(true);
  for (const u of ['https://accounts.google.com/v3/signin/challenge/pwd?x=1', 'https://meet.google.com/', 'https://evil.example/v3/signin/identifier', '']) expect(waitsForGoogleSignIn(u)).toBe(false);
});
