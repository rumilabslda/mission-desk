import { app, type BrowserWindow, type WebContents, WebContentsView } from 'electron';

/**
 * Coming back to the window (from another app, a dialog or the Touch ID prompt), macOS gives the
 * keyboard to the window's own page, the sidebar, and not to the app's page that had it: typing
 * went nowhere, and a site signing in with a passkey found itself without focus. This gives it back.
 */
export function keepFocus(win: BrowserWindow): void {
  let last: WebContents | null = null; // the page of this window that had the keyboard last
  let held: WebContents | null = null; // …when the window lost it
  const viewOf = (wc: WebContents): WebContentsView | undefined =>
    win.contentView.children.find((v): v is WebContentsView => v instanceof WebContentsView && v.webContents === wc);

  app.on('web-contents-created', (_e, wc) => {
    wc.on('focus', () => {
      if (win.isDestroyed()) return;
      if (wc === win.webContents || viewOf(wc)) last = wc;
    });
  });
  win.webContents.on('focus', () => (last = win.webContents)); // created before this
  win.on('blur', () => (held = last));
  win.on('focus', () => {
    const wc = held;
    held = null;
    if (!wc || wc === win.webContents || wc.isDestroyed()) return;
    if (viewOf(wc)?.getVisible()) wc.focus(); // still on screen: not replaced or under a dialog meanwhile
  });
}
