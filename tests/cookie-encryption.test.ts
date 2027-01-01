import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { encryptStoredCookies, rewriteCookies } from '../src/main/cookie-encryption';
import { dataName } from '../src/shared/about';

const cookie = (name: string, extra: object = {}) => ({ name, value: 'v', domain: 'x.test', path: '/', expires: 1e10, size: 5, httpOnly: true, secure: true, session: false, sameSite: 'None', priority: 'Medium', sourceScheme: 'Secure', sourcePort: 443, ...extra });

describe('rewriting stored cookies so they end up encrypted', () => {
  test('every stored cookie is set again exactly as it was', async () => {
    const set: unknown[] = [];
    const part = { partitionKey: { topLevelSite: 'https://top.test', hasCrossSiteAncestor: false } };
    const n = await rewriteCookies(async (method, params) => {
      if (method === 'Network.getAllCookies') return { cookies: [cookie('a'), cookie('b', part), cookie('temp', { session: true, expires: -1 })] };
      set.push(params);
      return { success: true };
    });
    const { size: _s, session: _t, ...a } = cookie('a');
    expect(set).toEqual([a, { ...a, name: 'b', ...part }]); // session cookies are never on disk
    expect(n).toBe(2);
  });
  test('a cookie the browser no longer accepts is left as it is; the rest go on', async () => {
    const seen: string[] = [];
    const n = await rewriteCookies(async (method, params) => {
      if (method === 'Network.getAllCookies') return { cookies: [cookie('bad'), cookie('worse'), cookie('good')] };
      const { name } = params as { name: string };
      seen.push(name);
      if (name === 'bad') throw new Error('invalid');
      return { success: name === 'good' };
    });
    expect(seen).toEqual(['bad', 'worse', 'good']);
    expect(n).toBe(1);
  });
});

describe('once per account, before any page opens', () => {
  const setup = () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'md-cookies-'));
    for (const p of ['acct-1', 'acct-2']) fs.mkdirSync(path.join(dir, 'Partitions', p), { recursive: true });
    fs.writeFileSync(path.join(dir, 'Partitions', '.DS_Store'), '');
    return dir;
  };
  test('each account is done once', async () => {
    const dir = setup();
    const done: string[] = [];
    await encryptStoredCookies(dir, async (p) => void done.push(p));
    await encryptStoredCookies(dir, async (p) => void done.push(p));
    expect(done).toEqual(['persist:acct-1', 'persist:acct-2']);
  });
  test('an account that fails does not stop the others, and is tried again next time', async () => {
    const dir = setup();
    const done: string[] = [];
    await encryptStoredCookies(dir, async (p) => {
      if (p.endsWith('1')) throw new Error('no');
      done.push(p);
    });
    await encryptStoredCookies(dir, async (p) => void done.push(p));
    expect(done).toEqual(['persist:acct-2', 'persist:acct-1']);
  });
  test('a first start has nothing to do', async () => {
    await encryptStoredCookies(path.join(os.tmpdir(), 'md-none-here'), async () => { throw new Error('called'); });
  });
});

// A build that doesn't encrypt cookies deletes the encrypted ones it finds: each kind keeps its own folder.
test('released, local and development builds never share a data folder or keychain entry', () => {
  expect(dataName({ packaged: true, localBuild: false })).toBe('Mission Desk');
  expect(dataName({ packaged: true, localBuild: true })).toBe('Mission Desk Local');
  expect(dataName({ packaged: false, localBuild: false })).toBe('Mission Desk Dev');
});
