import type { Account } from '../../shared/types';
import { customHomeHosts } from '../../shared/custom-site';
import { isHomeHost, SERVICES } from '../accounts/services';

const MAX_SUBTITLE = 200;
const MAX_BODY = 500;

const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');

export function formatNotification(
  account: Account,
  payload: { title: string; body?: string },
): { title: string; subtitle: string; body: string } {
  return {
    title: account.service === 'custom' ? account.name : `${account.name} · ${SERVICES[account.service].label}`,
    subtitle: text(payload.title, MAX_SUBTITLE),
    body: text(payload.body, MAX_BODY),
  };
}

/**
 * A notification carries the account's name, so only the account's own sites (`pageUrl`) may show
 * one: a site open in a link tab can't pass for Slack or Gmail.
 */
export function shouldNotify(account: Account, pageUrl: string): boolean {
  if (account.muted) return false;
  const host = URL.parse(pageUrl)?.hostname;
  return !!host && isHomeHost(account.service, host, account.service === 'custom' ? customHomeHosts(account.url, account.siteMoves) : []);
}
