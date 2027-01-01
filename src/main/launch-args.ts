/** What macOS itself adds (-psn_…, -Apple…, -NS…), and the one switch worth keeping for support. */
const FINE = /^(-psn_|-Apple[A-Z]|-NS[A-Z]|--disable-gpu$)/;

/**
 * The first command-line switch the installed Mac app must not start with, or null. Chromium has switches
 * (--remote-debugging-port, --log-net-log…) that would hand every signed-in account to whichever program
 * started Mission Desk with them, past the keychain. The app needs none.
 */
export function refusedSwitch(argv: readonly string[]): string | null {
  // Chromium trims each argument before it looks for switches.
  const found = argv
    .slice(1)
    .map((a) => a.trim())
    .find((a) => a.startsWith('-') && !FINE.test(a));
  return found ? found.split('=')[0].toLowerCase() : null;
}
