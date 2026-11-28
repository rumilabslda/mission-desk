import type { UiSnapshot } from '../../shared/ipc';
import { DOWNLOAD_URL } from '../../shared/updates';
import { t } from './i18n';

/**
 * Above everything, so a new version (or an update that failed) can't go unnoticed. Main keeps
 * UPDATE_BANNER_HEIGHT free above the pages while `update.banner` is on.
 */
export function UpdateBanner({ snapshot }: { snapshot: UiSnapshot }): React.JSX.Element | null {
  const { banner, state } = snapshot.update;
  if (!banner) return null;
  const close = (
    <button className="update-banner-close" aria-label={t('app.updateBanner.close')} title={t('app.updateBanner.close')} onClick={() => window.missiondesk.closeUpdateBanner()}>
      ×
    </button>
  );
  const download = (
    <button className="update-banner-action" onClick={() => window.missiondesk.openExternal(DOWNLOAD_URL)}>
      {t('app.updateBanner.download')}
    </button>
  );
  if (state.kind === 'ready') {
    return (
      <div className="update-banner" role="status">
        <span>{t('app.updateBanner.ready', { version: state.version })}</span>
        <button className="update-banner-action primary" onClick={() => window.missiondesk.installUpdate()}>
          {t('app.updateBanner.restart')}
        </button>
        {close}
      </div>
    );
  }
  if (state.kind === 'available') {
    return (
      <div className="update-banner" role="status">
        <span>{t('app.updateBanner.available', { version: state.version })}</span>
        {download}
        {close}
      </div>
    );
  }
  if (state.kind === 'error') {
    return (
      <div className="update-banner failed" role="alert">
        <span>{state.message}</span>
        {download}
        {close}
      </div>
    );
  }
  return null;
}
