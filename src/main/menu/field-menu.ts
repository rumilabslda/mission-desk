import { type BrowserWindow, Menu, type WebContents } from 'electron';
import { fieldMenuItems } from './field-menu-items';

/**
 * Right-click in a text field of an app's page (a page with its own menu keeps it).
 * On the Mac, naming the frame lets macOS add its AutoFill item, which fills in a password from the
 * Passwords app (iCloud Keychain): macOS asks for Touch ID and types it, Mission Desk never reads the list.
 */
export function showFieldMenu(wc: WebContents, window: BrowserWindow): void {
  wc.on('context-menu', (_e, params) => {
    const items = fieldMenuItems(params);
    if (!items.length || window.isDestroyed()) return;
    Menu.buildFromTemplate(items).popup({ window, frame: params.frame ?? undefined, sourceType: params.menuSourceType });
  });
}
