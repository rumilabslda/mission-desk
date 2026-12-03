import { isPermissionAllowed, macAccessToAsk, requestSource } from '../src/main/views/permissions';

test.each([
  ['media', 'https://meet.google.com/abc', true],
  ['display-capture', 'https://meet.google.com/abc', true],
  ['media', 'https://app.slack.com/client', true],
  ['media', 'https://web.whatsapp.com/', true],
  ['media', 'https://mail.google.com/', false],
  ['media', 'https://teams.microsoft.com/v2/', true],
  ['display-capture', 'https://teams.cloud.microsoft/', true],
  ['media', 'https://teams.live.com/v2/', true],
  ['media', 'https://outlook.office.com/mail/', false],
  ['media', 'https://evil.example.com/', false],
  ['notifications', 'https://mail.google.com/', true],
  ['notifications', 'https://anything.example/', true],
  ['clipboard-sanitized-write', 'https://docs.google.com/', true],
  ['fullscreen', 'https://drive.google.com/', true],
  ['geolocation', 'https://meet.google.com/', false],
  ['media', 'not a url', false],
])('%s on %s → %s', (permission, url, expected) => {
  expect(isPermissionAllowed(permission, url)).toBe(expected);
});

// Slack's huddle window is a blank window it fills itself: its requests say "about:blank".
test("a blank window's request counts as its page's origin", () => {
  expect(isPermissionAllowed('media', requestSource('about:blank', 'https://app.slack.com'))).toBe(true);
  expect(isPermissionAllowed('media', requestSource('about:blank', 'https://evil.example.com'))).toBe(false);
  expect(isPermissionAllowed('media', requestSource('about:blank'))).toBe(false);
  // a real page's own URL wins over anything else
  expect(requestSource('https://mail.google.com/', 'https://app.slack.com')).toBe('https://mail.google.com/');
});

// Electron doesn't ask macOS for the camera or microphone itself: a call that wants one macOS was
// never asked about must ask first, or the page gets no video (Meet showed only an avatar).
test('a call asks macOS for the devices it was never asked about', () => {
  const status = { camera: 'not-determined', microphone: 'granted' } as const;
  expect(macAccessToAsk(['video', 'audio'], (d) => status[d])).toEqual(['camera']);
  expect(macAccessToAsk(['audio'], (d) => status[d])).toEqual([]);
  expect(macAccessToAsk(['video', 'audio'], () => 'not-determined')).toEqual(['camera', 'microphone']);
  // denied or restricted: asking again shows nothing, macOS's settings decide
  expect(macAccessToAsk(['video'], () => 'denied')).toEqual([]);
  expect(macAccessToAsk(undefined, () => 'not-determined')).toEqual([]);
});
