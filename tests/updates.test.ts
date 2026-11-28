import { bannerKey, nextUpdateState, updateMode, type UpdateState } from '../src/shared/updates';

describe('how Mission Desk updates itself', () => {
  test('installed apps update themselves; a .deb only says a new version exists; a dev build never checks', () => {
    expect(updateMode('darwin', {}, true)).toBe('auto');
    expect(updateMode('win32', {}, true)).toBe('auto');
    expect(updateMode('linux', { APPIMAGE: '/home/x/Mission-Desk-linux-x86_64.AppImage' }, true)).toBe('auto');
    expect(updateMode('linux', {}, true)).toBe('notify'); // installed from the .deb: updated by hand
    expect(updateMode('darwin', {}, false)).toBe('off');
  });

  const idle: UpdateState = { kind: 'idle' };

  test('auto: a new version downloads, then waits for a restart', () => {
    let s = nextUpdateState(idle, { type: 'checking', manual: false }, 'auto');
    s = nextUpdateState(s, { type: 'available', version: '1.0.1' }, 'auto');
    expect(s).toEqual({ kind: 'downloading', version: '1.0.1', percent: 0 });
    s = nextUpdateState(s, { type: 'progress', percent: 41.7 }, 'auto');
    expect(s).toEqual({ kind: 'downloading', version: '1.0.1', percent: 42 });
    s = nextUpdateState(s, { type: 'downloaded', version: '1.0.1' }, 'auto');
    expect(s).toEqual({ kind: 'ready', version: '1.0.1' });
    // A later check doesn't hide a downloaded update.
    expect(nextUpdateState(s, { type: 'checking', manual: false }, 'auto')).toEqual(s);
  });

  test('notify: it only says a new version exists', () => {
    expect(nextUpdateState(idle, { type: 'available', version: '1.1.0' }, 'notify')).toEqual({ kind: 'available', version: '1.1.0' });
  });

  test('up to date, and network errors: shown only after a check the user asked for', () => {
    const asked = nextUpdateState(idle, { type: 'checking', manual: true }, 'auto');
    expect(nextUpdateState(asked, { type: 'none' }, 'auto')).toEqual({ kind: 'none' });
    expect(nextUpdateState(asked, { type: 'error', message: 'net::ERR_INTERNET_DISCONNECTED' }, 'auto')).toEqual({ kind: 'error', message: 'Couldn’t reach GitHub to check. Check your connection and try again.' });
    const background = nextUpdateState(idle, { type: 'checking', manual: false }, 'auto');
    expect(nextUpdateState(background, { type: 'error', message: 'offline' }, 'auto')).toEqual({ kind: 'idle' }); // silent
  });

  test('a failed download after it started is shown, so the user can try again', () => {
    const s: UpdateState = { kind: 'downloading', version: '1.0.1', percent: 30 };
    expect(nextUpdateState(s, { type: 'error', message: 'socket hang up' }, 'auto').kind).toBe('error');
  });
});

test('the same error reported twice keeps its message', () => {
  const err: UpdateState = { kind: 'error', message: 'Couldn’t reach GitHub to check. Check your connection and try again.' };
  expect(nextUpdateState(err, { type: 'error', message: 'again' }, 'auto')).toBe(err);
});

describe('after the review', () => {
  test('an install that fails after "ready" (e.g. macOS refusing the new copy) is shown, not stuck on ready', () => {
    const ready: UpdateState = { kind: 'ready', version: '1.0.1' };
    expect(nextUpdateState(ready, { type: 'error', message: 'Code signature did not pass validation' }, 'auto')).toEqual({
      kind: 'error',
      message: 'The update couldn’t be installed. Download the new version from the website instead.',
    });
    expect(nextUpdateState(ready, { type: 'checking', manual: false }, 'auto')).toBe(ready);
  });

  test('a manual check that fails for another reason than the network says so neutrally', () => {
    const asked: UpdateState = { kind: 'checking', manual: true };
    expect(nextUpdateState(asked, { type: 'error', message: 'Cannot find latest-mac.yml (ERR_UPDATER_LATEST_VERSION_NOT_FOUND)' }, 'auto')).toEqual({
      kind: 'error',
      message: 'Couldn’t check for a new version right now. Try again later.',
    });
    expect(nextUpdateState(asked, { type: 'error', message: 'net::ERR_NAME_NOT_RESOLVED' }, 'auto')).toEqual({
      kind: 'error',
      message: 'Couldn’t reach GitHub to check. Check your connection and try again.',
    });
  });

  test('notify: "version X is available" survives a background check that fails', () => {
    const available: UpdateState = { kind: 'available', version: '1.1.0' };
    const s = nextUpdateState(available, { type: 'checking', manual: false }, 'notify');
    expect(nextUpdateState(s, { type: 'error', message: 'offline' }, 'notify')).toEqual(available);
  });
});

describe('failures nobody would see', () => {
  const background: UpdateState = { kind: 'checking', manual: false };
  const cantUpdate = 'This copy of Mission Desk can’t update itself. Download the latest version from the website.';

  test('a copy built locally (no app-update.yml) says it can never update itself, even from a background check', () => {
    const err = "Error: ENOENT: no such file or directory, open '/Applications/Mission Desk.app/Contents/Resources/app-update.yml'";
    expect(nextUpdateState(background, { type: 'error', message: err }, 'auto')).toEqual({ kind: 'error', message: cantUpdate });
  });

  test('a copy macOS refuses to update (signature) says so, even mid-download', () => {
    const downloading: UpdateState = { kind: 'downloading', version: '0.2.4', percent: 100 };
    expect(nextUpdateState(downloading, { type: 'error', message: 'Could not get code signature for running application' }, 'auto')).toEqual({ kind: 'error', message: cantUpdate });
  });

  test('a background check that fails for another reason than the network is shown; offline stays quiet', () => {
    expect(nextUpdateState(background, { type: 'error', message: 'HttpError: 404 (ERR_UPDATER_LATEST_VERSION_NOT_FOUND)' }, 'auto')).toEqual({
      kind: 'error',
      message: 'Couldn’t check for a new version right now. Try again later.',
    });
    expect(nextUpdateState(background, { type: 'error', message: 'net::ERR_INTERNET_DISCONNECTED' }, 'auto')).toEqual({ kind: 'idle' });
  });
});

test('the banner has something to say for a ready or available version and for errors, keyed so closing hides only that', () => {
  expect(bannerKey({ kind: 'ready', version: '0.2.4' })).toBe('ready:0.2.4');
  expect(bannerKey({ kind: 'available', version: '0.2.4' })).toBe('available:0.2.4');
  expect(bannerKey({ kind: 'error', message: 'x' })).toBe('error:x');
  expect(bannerKey({ kind: 'downloading', version: '0.2.4', percent: 3 })).toBeNull();
  expect(bannerKey({ kind: 'none' })).toBeNull();
  expect(bannerKey({ kind: 'idle' })).toBeNull();
});
