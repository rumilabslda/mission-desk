import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { startSocketServer } from '../src/main/claude/server';

// md-bridge (native/bridge) is macOS's; it is plain POSIX C, so any system with a C compiler can test it.
describe.skipIf(process.platform === 'win32')('md-bridge', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'md-bridge-'));
  const bin = path.join(dir, 'md-bridge');
  beforeAll(() => void execFileSync('cc', ['-Wall', '-Wextra', '-Werror', '-o', bin, 'native/bridge/md-bridge.c']));
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  const run = (env: Record<string, string>) => {
    const child = spawn(bin, [], { env, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    return { child, out: () => out, err: () => err, exit: new Promise<number | null>((r) => child.on('close', r)) };
  };
  const initialize = `${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } })}\n`;

  test('reaches the app with the right token, and ends when its client goes away', async () => {
    const sock = path.join(dir, 'a.sock');
    const server = await startSocketServer(sock, () => async () => ({ text: 'ok' }), [], 'secret');
    const b = run({ MISSIONDESK_SOCKET: sock, MISSIONDESK_TOKEN: 'secret' });
    b.child.stdin.write(initialize);
    await vi.waitFor(() => expect(JSON.parse(b.out()).result.serverInfo.name).toBe('missiondesk'), 10_000); // a program just compiled can be slow to start the first time
    b.child.stdin.end();
    expect(await b.exit).toBe(0);
    await server.close();
  });
  test('a wrong token gets nothing', async () => {
    const sock = path.join(dir, 'b.sock');
    const server = await startSocketServer(sock, () => async () => ({ text: 'ok' }), [], 'secret');
    const b = run({ MISSIONDESK_SOCKET: sock, MISSIONDESK_TOKEN: 'nope' });
    b.child.stdin.on('error', () => {});
    b.child.stdin.write(initialize);
    expect(await b.exit).toBe(1);
    expect(b.err()).toMatch(/Connect Claude/); // or Claude would just have no tools, without a word
    expect(b.out()).toBe('');
    await server.close();
  });
  test('carries large messages both ways unchanged', async () => {
    const sock = path.join(dir, 'c.sock');
    const echo = net.createServer((s) => void s.pipe(s));
    await new Promise<void>((r) => echo.listen(sock, r));
    const b = run({ MISSIONDESK_SOCKET: sock });
    const big = `${'0123456789'.repeat(300_000)}\n`;
    b.child.stdin.end(big);
    await b.exit;
    expect(b.out() === big).toBe(true);
    echo.close();
  });
  test('says what to do when Mission Desk is not there', async () => {
    const b = run({ HOME: dir });
    expect(await b.exit).toBe(1);
    expect(b.err()).toMatch(/Mission Desk is not running/);
  });
});
