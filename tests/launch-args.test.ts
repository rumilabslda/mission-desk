import { refusedSwitch } from '../src/main/launch-args';

const exe = '/Applications/Mission Desk.app/Contents/MacOS/Mission Desk';

test('the installed Mac app refuses to start with switches that would open up its accounts', () => {
  expect(refusedSwitch([exe, '--remote-debugging-port=9222'])).toBe('--remote-debugging-port');
  expect(refusedSwitch([exe, 'x', '--Remote-Debugging-Pipe'])).toBe('--remote-debugging-pipe');
  // Nothing uses switches there, so any other is refused too (--log-net-log and --ssl-key-log-file also leak sign-ins).
  expect(refusedSwitch([exe, '--log-net-log=/tmp/x'])).toBe('--log-net-log');
  expect(refusedSwitch([exe, '-remote-debugging-port=1'])).toBe('-remote-debugging-port');
  // Chromium trims each argument before it looks for switches.
  for (const space of [' ', '\t', '\n', ' \r\n ']) expect(refusedSwitch([exe, `${space}--remote-debugging-port=9222`])).toBe('--remote-debugging-port');
});

test('a normal start is fine, including what macOS adds', () => {
  expect(refusedSwitch([exe])).toBeNull();
  expect(refusedSwitch([exe, '-psn_0_12345'])).toBeNull();
  expect(refusedSwitch([exe, '-AppleLanguages', '(pt)'])).toBeNull();
  expect(refusedSwitch([exe, '-NSDocumentRevisionsDebugMode', 'YES'])).toBeNull();
  expect(refusedSwitch([exe, '--disable-gpu'])).toBeNull(); // for a Mac whose graphics misbehave
});
