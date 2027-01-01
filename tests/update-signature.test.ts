import { bannerKey, nextUpdateState } from '../src/shared/updates';
import { type UpdateFiles, verifyUpdate } from '../src/main/updates/signature';
import { handleAvailable } from '../src/main/updates/verified-download';
import { createKey, signUpdateFiles } from '../scripts/update-signing.mjs';

const sha = (c: string): string => Buffer.alloc(64, c).toString('base64');
const yml = (version: string, name = `Mission-Desk-${version}-win-x64.exe`, hash = sha('a')): string =>
  `version: ${version}\nfiles:\n  - url: ${name}\n    sha512: ${hash}\n    size: 12\npath: ${name}\nsha512: ${hash}\nreleaseDate: '2027-01-02T00:00:00.000Z'\n`;
const info = (version: string, name = `Mission-Desk-${version}-win-x64.exe`, hash = sha('a')): UpdateFiles => ({ version, files: [{ url: name, sha512: hash }] });

const key = createKey('a long passphrase');
const signed = signUpdateFiles([yml('0.2.8'), yml('0.2.8', 'Mission-Desk-linux-x86_64.AppImage', sha('b'))], [{ pem: key.privatePem, passphrase: 'a long passphrase' }]);

describe('an update installs only when Rumi Labs signed it', () => {
  test('the files of each system in a signed release are accepted', () => {
    expect(verifyUpdate(info('0.2.8'), signed, [key.publicKey])).toBe(true);
    expect(verifyUpdate(info('0.2.8', 'Mission-Desk-linux-x86_64.AppImage', sha('b')), signed, ['', key.publicKey])).toBe(true);
  });
  test('another file, name, version or an extra file is refused', () => {
    expect(verifyUpdate(info('0.2.8', undefined, sha('x')), signed, [key.publicKey])).toBe(false);
    expect(verifyUpdate(info('0.2.8', 'evil.exe'), signed, [key.publicKey])).toBe(false);
    expect(verifyUpdate({ ...info('0.2.8'), version: '0.2.9' }, signed, [key.publicKey])).toBe(false); // an old release passed off as new
    expect(verifyUpdate({ version: '0.2.8', files: [...info('0.2.8').files!, { url: 'evil.exe', sha512: sha('e') }] }, signed, [key.publicKey])).toBe(false);
  });
  test('anything the updater would download without it being signed is refused', () => {
    expect(verifyUpdate({ ...info('0.2.8'), packages: { x64: { path: 'https://evil.example/p.7z', sha512: sha('e') } } }, signed, [key.publicKey])).toBe(false);
    expect(verifyUpdate({ version: '0.2.8', files: [] }, signed, [key.publicKey])).toBe(false);
    expect(verifyUpdate({ version: '0.2.8' }, signed, [key.publicKey])).toBe(false);
    expect(verifyUpdate({ version: '0.2.8', files: [{ url: 'a\nb', sha512: sha('a') }] }, signed, [key.publicKey])).toBe(false);
  });
  test("someone else's key, no signature, or no known key is refused", () => {
    expect(verifyUpdate(info('0.2.8'), signed, [createKey('another passphrase').publicKey])).toBe(false);
    for (const s of ['', 'garbage', '\n\n', 'AAAA']) expect(verifyUpdate(info('0.2.8'), s, [key.publicKey]), s).toBe(false);
    expect(verifyUpdate(info('0.2.8'), signed, [])).toBe(false);
  });
});

describe('the signing script', () => {
  test('the private key is kept encrypted, and a wrong passphrase signs nothing', () => {
    expect(key.privatePem).toContain('ENCRYPTED PRIVATE KEY');
    expect(() => signUpdateFiles([yml('0.2.8')], [{ pem: key.privatePem, passphrase: 'wrong' }])).toThrow();
    expect(() => createKey('short')).toThrow(/12/);
  });
  test('with an old and a new key, copies that know either one accept the update', () => {
    const next = createKey('the next passphrase');
    const both = signUpdateFiles([yml('0.2.8')], [{ pem: key.privatePem, passphrase: 'a long passphrase' }, { pem: next.privatePem, passphrase: 'the next passphrase' }]);
    expect(verifyUpdate(info('0.2.8'), both, [key.publicKey])).toBe(true);
    expect(verifyUpdate(info('0.2.8'), both, [next.publicKey])).toBe(true);
  });
  test('files of different versions are not signed together', () => {
    expect(() => signUpdateFiles([yml('0.2.8'), yml('0.2.7')], [{ pem: key.privatePem, passphrase: 'a long passphrase' }])).toThrow(/version/);
  });
});

describe('what happens when a new version appears', () => {
  const run = async (mode: 'auto' | 'notify', verify: () => Promise<boolean>) => {
    const events: string[] = [];
    await handleAvailable(info('0.2.8'), { mode, verify, apply: (e) => void events.push(e.type), download: async () => void events.push('DOWNLOAD') });
    return events;
  };
  test('it downloads only after the signature is checked', async () => {
    expect(await run('auto', async () => true)).toEqual(['available', 'DOWNLOAD']);
    expect(await run('auto', async () => false)).toEqual(['available', 'unverified']);
    expect(await run('auto', async () => { throw new Error('net::ERR'); })).toEqual(['available', 'error']);
  });
  test('a .deb hears only about signed versions', async () => {
    expect(await run('notify', async () => true)).toEqual(['available']);
    expect(await run('notify', async () => false)).toEqual(['unverified']);
  });
  test('the message warns, and points to the website (the way out if the key ever changed)', () => {
    const s = nextUpdateState({ kind: 'downloading', version: '0.2.8', percent: 0 }, { type: 'unverified', version: '0.2.8' }, 'auto');
    expect(s).toEqual({ kind: 'error', message: 'Version 0.2.8 isn’t signed by Rumi Labs, so Mission Desk didn’t install it. Before installing it by hand, check missiondesk.rumilabs.pt.' });
    expect(bannerKey(s)).not.toBeNull();
  });
});
