import { app, dialog, safeStorage, session, WebContentsView } from 'electron';
import { resolveLocale, setLocale, t } from '../shared/i18n';
import { encryptStoredCookies, rewriteCookies } from './cookie-encryption';

const ACCOUNT_TIMEOUT_MS = 20_000;

async function rewriteSession(partition: string): Promise<void> {
  const ses = session.fromPartition(partition);
  const view = new WebContentsView({ webPreferences: { session: ses, sandbox: true, contextIsolation: true } });
  const wc = view.webContents;
  let timer: NodeJS.Timeout | undefined;
  try {
    const work = (async () => {
      await wc.loadURL('about:blank');
      wc.debugger.attach('1.3');
      await rewriteCookies((method, params) => wc.debugger.sendCommand(method, params));
      await ses.cookies.flushStore();
    })();
    await Promise.race([work, new Promise((_, reject) => (timer = setTimeout(() => reject(new Error('timed out')), ACCOUNT_TIMEOUT_MS)))]);
  } finally {
    clearTimeout(timer);
    if (!wc.isDestroyed()) wc.close(); // also detaches the debugger
  }
}

/**
 * Before any account opens, in the installed Mac app (the only build that encrypts cookies). False when
 * the keychain can't be used: opening the accounts then would lose their sign-ins, so the app must quit.
 */
export async function protectCookies(): Promise<boolean> {
  if (process.platform !== 'darwin' || !app.isPackaged) return true;
  if (!safeStorage.isEncryptionAvailable()) {
    setLocale(resolveLocale('system', app.getPreferredSystemLanguages()).locale); // too early for the user's own choice
    await dialog.showMessageBox({ type: 'warning', message: t('main.keychain.title'), detail: t('main.keychain.detail'), buttons: [t('main.keychain.quit')] });
    return false;
  }
  await encryptStoredCookies(app.getPath('userData'), rewriteSession);
  return true;
}
