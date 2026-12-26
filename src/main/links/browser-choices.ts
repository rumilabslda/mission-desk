import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import type { ChromeProfile } from './chrome-profiles';

/** A browser installed on this Mac: its name and its .app bundle. */
export interface BrowserApp {
  name: string;
  path: string;
}

/** Where a clicked link can go. */
export type BrowserChoice =
  | { kind: 'chrome'; dir: string; name: string }
  | { kind: 'app'; name: string; path: string }
  | { kind: 'default'; name?: string };

/** Browsers looked for in /Applications and ~/Applications (Chrome is offered by profile). */
const KNOWN = ['Safari', 'Firefox', 'Arc', 'Dia', 'Brave Browser', 'Microsoft Edge', 'Opera', 'Vivaldi', 'Zen', 'Zen Browser', 'Orion', 'Chromium', 'Google Chrome'];

/** The browsers installed on this Mac (none elsewhere). */
export function listBrowserApps(): BrowserApp[] {
  if (process.platform !== 'darwin') return [];
  const dirs = ['/Applications', join(homedir(), 'Applications')];
  const found: BrowserApp[] = [];
  for (const name of KNOWN) {
    const path = dirs.map((d) => join(d, `${name}.app`)).find((p) => existsSync(p));
    if (path) found.push({ name, path });
  }
  return found;
}

export interface ChoiceInput {
  profiles: ChromeProfile[];
  apps: BrowserApp[];
  /** The Chrome profile the app's links open in (its space's), or null: the default browser. */
  picked: string | null;
  /** The system's default browser, when known. */
  defaultApp?: BrowserApp;
}

/**
 * The browsers offered for a clicked link, the one it would open in anyway first (preferred: 0):
 * the space's Chrome profile, else the default browser; then the other Chrome profiles, then the
 * other browsers. The default browser is offered once (not again among the browsers).
 */
export function browserChoices({ profiles, apps, picked, defaultApp }: ChoiceInput): BrowserChoice[] {
  const chrome: BrowserChoice[] = profiles.map(({ dir, name }) => ({ kind: 'chrome', dir, name }));
  const def: BrowserChoice = defaultApp ? { kind: 'default', name: defaultApp.name } : { kind: 'default' };
  const others: BrowserChoice[] = apps
    .filter((a) => !defaultApp || (a.path !== defaultApp.path && basename(a.path) !== basename(defaultApp.path))) // Safari may live elsewhere
    .filter((a) => !(basename(a.path) === 'Google Chrome.app' && profiles.length > 0)) // Chrome is there by profile
    .map(({ name, path }) => ({ kind: 'app', name, path }));
  const first = picked ? chrome.find((c) => c.kind === 'chrome' && c.dir === picked) : undefined;
  if (first) return [first, ...chrome.filter((c) => c !== first), def, ...others];
  return [def, ...chrome, ...others];
}

/** `open -a <browser> <url>`: a web link in that browser. False when it can't be done here. */
export function openInApp(url: string, app: BrowserApp, installed: BrowserApp[]): boolean {
  if (!/^https?:\/\//.test(url)) return false;
  if (!installed.some((a) => a.path === app.path)) return false; // only a browser we found ourselves
  execFile('/usr/bin/open', ['-a', app.path, url], () => undefined);
  return true;
}
