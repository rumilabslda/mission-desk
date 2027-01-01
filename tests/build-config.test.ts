import fs from 'node:fs';
import { createRequire } from 'node:module';

const yaml = createRequire(import.meta.url)('js-yaml') as { load(s: string): Record<string, unknown> };
const read = (f: string): string => fs.readFileSync(f, 'utf8');
const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;

describe('how the app is built', () => {
  test('the Mac app encrypts cookies and cannot be used as a Node runtime', () => {
    expect(yaml.load(read('electron-builder.yml')).electronFuses).toEqual({
      runAsNode: false,
      enableCookieEncryption: true,
      enableNodeOptionsEnvironmentVariable: false,
      enableNodeCliInspectArguments: false,
      enableEmbeddedAsarIntegrityValidation: true,
      onlyLoadAppFromAsar: true,
    });
  });
  test('Windows and Linux keep the script bridge (RunAsNode) and their cookies as they are', () => {
    const c = yaml.load(read('electron-builder.win-linux.yml'));
    expect(c.extends).toBe('electron-builder.yml');
    expect(c.electronFuses).toMatchObject({ runAsNode: true, enableCookieEncryption: false, enableNodeOptionsEnvironmentVariable: false, enableNodeCliInspectArguments: false });
    for (const s of ['dist:win', 'dist:linux']) expect(scripts[s]).toContain('--config electron-builder.win-linux.yml');
    const release = read('.github/workflows/release.yml');
    for (const t of ['--win', '--linux']) expect(release).toContain(`${t} --config electron-builder.win-linux.yml`);
  });
  test('the Mac app carries its Claude bridge; an unsigned local build keeps its own data', () => {
    expect(JSON.stringify(yaml.load(read('electron-builder.yml')).mac)).toContain('"md-bridge"');
    for (const s of ['dist', 'dist:mac']) expect(scripts[s]).toContain('build:bridge');
    expect(read('.github/workflows/release.yml')).toContain('npm run build:bridge');
    expect(scripts.dist).toContain('-c.extraMetadata.localBuild=true');
  });
  test('workflows run only actions pinned to a commit: a moved tag could reach the signing secrets', () => {
    for (const f of fs.readdirSync('.github/workflows')) {
      for (const [, ref] of read(`.github/workflows/${f}`).matchAll(/uses:\s*(\S+)/g)) expect(ref, f).toMatch(/@[0-9a-f]{40}$/);
    }
  });
  test('a release waits for approval before it gets the secrets, and needs the update key', () => {
    const jobs = (yaml.load(read('.github/workflows/release.yml')) as { jobs: Record<string, { environment?: string; permissions?: object }> }).jobs;
    expect(jobs.build.environment).toBe('release');
    expect(JSON.stringify(jobs.draft).match(/secrets\.\w+/g)).toEqual(['secrets.GITHUB_TOKEN']); // runs before the approval
    expect(read('.github/workflows/release.yml')).toContain('update-signing.mjs check');
  });
});
