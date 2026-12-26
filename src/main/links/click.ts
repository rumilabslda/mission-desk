import type { LinkDecision } from './router';

/** The last mouse button pressed in a service page, as its preload reported it. */
export interface LinkClick {
  meta: boolean;
  ctrl: boolean;
  middle: boolean;
  /** When main received it (ms). */
  at: number;
}

/** A window opened this long after the click still belongs to it. */
const CLICK_WINDOW_MS = 2000;

/** The page's report (untrusted): only true booleans count. */
export function parseLinkClick(raw: unknown, now: number): LinkClick | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const o = raw as Record<string, unknown>;
  return { meta: o.meta === true, ctrl: o.ctrl === true, middle: o.middle === true, at: now };
}

/**
 * The user asked for the browser: Cmd-click on a Mac (Ctrl-click elsewhere; on a Mac Ctrl-click is a
 * right-click), a middle click, or Chromium's own "background tab" for a modified click.
 */
export function wantsBrowser(click: LinkClick | undefined, disposition: string, platform: NodeJS.Platform, now: number): boolean {
  if (disposition === 'background-tab') return true;
  if (!click || now - click.at > CLICK_WINDOW_MS) return false;
  return click.middle || (platform === 'darwin' ? click.meta : click.ctrl);
}

/** A plain click just now (no ⌘, Ctrl or middle button). */
export function plainClick(click: LinkClick | undefined, now: number): boolean {
  return !!click && now - click.at <= CLICK_WINDOW_MS && !click.meta && !click.ctrl && !click.middle;
}

export interface AskInput {
  decision: LinkDecision;
  click: LinkClick | undefined;
  now: number;
  /** The link is one of the app's own pages (a Google Doc from Gmail, an attachment, a print window). */
  home: boolean;
  /** The link goes on in the site a link tab is showing. */
  sameSite: boolean;
}

/**
 * Whether a link asks where to open: a plain click on a link to another website. The app's own pages
 * don't (in a browser they'd miss its sign-in), nor what a page opens by itself.
 */
export function asksWhere({ decision, click, now, home, sameSite }: AskInput): boolean {
  if (decision.kind !== 'external' && decision.kind !== 'extra-tab') return false;
  return !home && !sameSite && plainClick(click, now);
}
