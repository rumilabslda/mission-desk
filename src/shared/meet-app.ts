import { type SsoAccount, ssoGroups } from './sso';
import type { Space } from './types';

/** Google Meet added as an app of its own, beside the Meet tab every Google account has. */

export function isMeetUrl(raw: string): boolean {
  const url = URL.parse(raw);
  return url?.protocol === 'https:' && url.hostname === 'meet.google.com';
}

/**
 * The Meet app where a Google account's meetings open, or null for the account's own Meet tab.
 * Only one that shares this account's sign-in (joining as someone else would be worse than
 * joining in the tab), and never one in a call.
 */
export function meetAppFor(googleId: string, accounts: SsoAccount[], spaces: Space[], inCall: (id: string) => boolean): string | null {
  const members = ssoGroups(accounts, spaces).find((g) => g.identityId === googleId)?.members ?? [];
  return accounts.find((a) => a.service === 'meet' && members.includes(a.id) && !inCall(a.id))?.id ?? null;
}

/**
 * The first step of Google's sign-in (which account?): nothing typed is lost by leaving it when
 * the sign-in arrives from the space. Later steps (the password, a code) are left alone.
 */
export function waitsForGoogleSignIn(raw: string): boolean {
  const url = URL.parse(raw);
  return url?.hostname === 'accounts.google.com' && /^\/(ServiceLogin|v3\/signin\/identifier)$/.test(url.pathname);
}
