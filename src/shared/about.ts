import { t } from './i18n';

/** Who makes Mission Desk and under which terms (About panel, Settings, docs). */
/** The name people see: windows, menus, About, notifications, installers. */
export const APP_NAME = 'Mission Desk';
/**
 * The data folder and the keychain entry. Only released builds use the real ones, and each kind has its
 * own: a build that doesn't encrypt cookies (development) deletes the encrypted ones it opens, signing
 * every account out (src/main/cookie-encryption.ts). `localBuild`: made by `npm run dist`.
 */
export const dataName = (b: { packaged: boolean; localBuild: boolean }): string => (!b.packaged ? `${APP_NAME} Dev` : b.localBuild ? `${APP_NAME} Local` : APP_NAME);
/**
 * The app's id: electron-builder.yml's appId and, on Windows, the AppUserModelId notifications need.
 * Installed copies only accept an update with the same id. Never change it.
 */
export const APP_ID = 'pt.rumilabs.missiondesk';
/** The Apple Developer team that signs the Mac app (Developer ID Application: RUMI LABS, LDA). */
export const APPLE_TEAM_ID = 'WY943M5DF7';
export const COMPANY = 'Rumi Labs, Lda.';
export const COPYRIGHT = `© 2026 ${COMPANY}`;
/** Mission Desk's own website: downloads, features, questions. */
export const SITE = 'https://missiondesk.rumilabs.pt';
/** The company's website. */
export const WEBSITE = 'https://rumilabs.pt';
export const LICENSE_NAME = 'GNU General Public License v3.0 or later (GPL-3.0-or-later)';
/** The license in plain words, in the interface language. */
export const licenseSummary = (): string => t('main.about.licenseSummary');
