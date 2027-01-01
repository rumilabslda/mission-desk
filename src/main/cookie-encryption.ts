import fs from 'node:fs';
import path from 'node:path';

/**
 * The installed Mac app encrypts the cookies it writes (EnableCookieEncryption, electron-builder.yml) with
 * a key kept in the keychain. Cookies saved by 0.2.6 and before stay readable on disk until their site
 * renews them, which can take months, so each account's are written again once.
 *
 * It's one-way: a build without that setting (0.2.6 or older, development) deletes encrypted cookies it
 * opens, which signs every account out. See dataName in src/shared/about.ts.
 */

/** Chrome DevTools Protocol, on a page of the account's session: unlike Electron's own API it keeps every attribute (partitions, priority, source). */
export type SendCommand = (method: string, params?: object) => Promise<unknown>;

interface StoredCookie {
  session: boolean;
  size: number;
  [attribute: string]: unknown;
}

/** Writes a session's stored cookies again, as they are. Returns how many were written. */
export async function rewriteCookies(send: SendCommand): Promise<number> {
  const { cookies } = (await send('Network.getAllCookies')) as { cookies: StoredCookie[] };
  let written = 0;
  for (const { session, size: _size, ...cookie } of cookies) {
    if (session) continue; // kept in memory only
    // One refused (rules got stricter since it was set) stays as it was.
    const r = (await send('Network.setCookie', cookie).catch(() => null)) as { success?: boolean } | null;
    if (r?.success) written++;
  }
  return written;
}

/** Runs `rewrite` once for each account with saved data (its partition). Before any page opens: a page could renew a cookie meanwhile. */
export async function encryptStoredCookies(userData: string, rewrite: (partition: string) => Promise<unknown>): Promise<void> {
  const file = path.join(userData, 'cookies-encrypted.json');
  let done: string[] = [];
  try {
    const saved: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (Array.isArray(saved)) done = saved.filter((x) => typeof x === 'string');
  } catch {
    // first time
  }
  let dirs: string[] = [];
  try {
    dirs = fs.readdirSync(path.join(userData, 'Partitions'), { withFileTypes: true }).filter((d) => d.isDirectory() && d.name.startsWith('acct-')).map((d) => d.name).sort();
  } catch {
    return; // no accounts yet
  }
  for (const dir of dirs.filter((d) => !done.includes(d))) {
    try {
      await rewrite(`persist:${dir}`);
      done.push(dir);
      fs.writeFileSync(file, JSON.stringify(done), { mode: 0o600 });
    } catch {
      // tried again at the next start
    }
  }
}
