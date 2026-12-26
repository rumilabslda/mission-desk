import { asksWhere, parseLinkClick, plainClick, wantsBrowser } from '../src/main/links/click';

const at = 1_000_000;
const plain = { meta: false, ctrl: false, middle: false, at };

describe('Cmd-click opens the browser', () => {
  test('Cmd on a Mac, Ctrl elsewhere', () => {
    expect(wantsBrowser({ ...plain, meta: true }, 'foreground-tab', 'darwin', at + 50)).toBe(true);
    expect(wantsBrowser({ ...plain, ctrl: true }, 'foreground-tab', 'darwin', at + 50)).toBe(false); // Ctrl-click is a right-click on a Mac
    expect(wantsBrowser({ ...plain, ctrl: true }, 'foreground-tab', 'win32', at + 50)).toBe(true);
    expect(wantsBrowser({ ...plain, meta: true }, 'foreground-tab', 'linux', at + 50)).toBe(false);
  });

  test('a middle click opens the browser too', () => {
    expect(wantsBrowser({ ...plain, middle: true }, 'foreground-tab', 'darwin', at + 50)).toBe(true);
  });

  test('a plain click stays inside', () => {
    expect(wantsBrowser(plain, 'foreground-tab', 'darwin', at + 50)).toBe(false);
    expect(wantsBrowser(undefined, 'foreground-tab', 'darwin', at)).toBe(false);
  });

  test("Chromium's own background-tab signal counts even without the page's report", () => {
    expect(wantsBrowser(undefined, 'background-tab', 'darwin', at)).toBe(true);
  });

  test('an old click does not count (a link the page opens later on its own)', () => {
    expect(wantsBrowser({ ...plain, meta: true }, 'foreground-tab', 'darwin', at + 5000)).toBe(false);
  });

  test("the page's report is checked (untrusted)", () => {
    expect(parseLinkClick({ meta: true, ctrl: false, middle: false }, at)).toEqual({ meta: true, ctrl: false, middle: false, at });
    expect(parseLinkClick({ meta: 'yes' }, at)).toEqual({ meta: false, ctrl: false, middle: false, at });
    expect(parseLinkClick(null, at)).toBeNull();
  });
});

describe('a plain click', () => {
  test('is a recent one with no modifier', () => {
    expect(plainClick(plain, at + 50)).toBe(true);
    expect(plainClick({ ...plain, meta: true }, at + 50)).toBe(false);
    expect(plainClick({ ...plain, ctrl: true }, at + 50)).toBe(false);
    expect(plainClick({ ...plain, middle: true }, at + 50)).toBe(false);
    expect(plainClick(plain, at + 5000)).toBe(false); // a page opening something on its own later
    expect(plainClick(undefined, at)).toBe(false);
  });
});

describe('a clicked link asks where to open', () => {
  const link = { decision: { kind: 'extra-tab' as const, url: 'https://example.com/' }, click: plain, now: at + 50, home: false, sameSite: false };
  test('when it goes to another website, opening here or in the browser', () => {
    expect(asksWhere(link)).toBe(true);
    expect(asksWhere({ ...link, decision: { kind: 'external', url: 'https://example.com/' } })).toBe(true);
  });
  test("not for the app's own pages, the site a link tab shows, or the page's own navigations", () => {
    expect(asksWhere({ ...link, home: true })).toBe(false); // a Google Doc from Gmail, an attachment, a print window
    expect(asksWhere({ ...link, sameSite: true })).toBe(false);
    expect(asksWhere({ ...link, decision: { kind: 'stay' } })).toBe(false);
    expect(asksWhere({ ...link, decision: { kind: 'auth-popup' } })).toBe(false);
  });
  test('not without a click, nor with ⌘-click (straight to the browser)', () => {
    expect(asksWhere({ ...link, click: undefined })).toBe(false);
    expect(asksWhere({ ...link, click: { ...plain, meta: true } })).toBe(false);
  });
});
