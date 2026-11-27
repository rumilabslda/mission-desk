import { joinLinkOf } from '../../shared/meetings';
import type { CalEvent, CalGuest, CalPhone, CalReminder } from '../../shared/types';
import { t } from '../../shared/i18n';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.length > 0 ? v : undefined);

const MEET_RE = /^https:\/\/meet\.google\.com\/[a-z]{3,4}-[a-z]{4}-[a-z]{3,4}$/;

/** Calendars the user has ticked in Google Calendar. */
export function pickCalendars(items: unknown[]): string[] {
  return items
    .filter(isObj)
    .filter((c) => c.selected === true && c.deleted !== true && c.hidden !== true)
    .sort((a, b) => Number(b.primary === true) - Number(a.primary === true))
    .map((c) => str(c.id))
    .filter((id): id is string => !!id);
}

export interface CalendarInfo {
  id: string;
  accessRole: string;
  primary: boolean;
}

/** Ticked calendars with the user's access role, primary first. */
export function calendarsInfo(items: unknown[]): CalendarInfo[] {
  return items
    .filter(isObj)
    .filter((c) => c.selected === true && c.deleted !== true && c.hidden !== true && !!str(c.id))
    .sort((a, b) => Number(b.primary === true) - Number(a.primary === true))
    .map((c) => ({ id: str(c.id)!, accessRole: str(c.accessRole) ?? 'reader', primary: c.primary === true }));
}

export const WRITABLE_ROLES = new Set(['owner', 'writer']);

export function meetUrlOf(item: Obj): string | undefined {
  const hangout = str(item.hangoutLink);
  if (hangout && MEET_RE.test(hangout)) return hangout;
  const conf = item.conferenceData;
  const points = isObj(conf) && Array.isArray(conf.entryPoints) ? conf.entryPoints : [];
  for (const p of points) {
    if (isObj(p) && p.entryPointType === 'video') {
      const uri = str(p.uri);
      if (uri && MEET_RE.test(uri)) return uri;
    }
  }
  return undefined;
}

const RESPONSES = new Set<CalGuest['response']>(['accepted', 'declined', 'tentative', 'needsAction']);
const MAX_GUESTS = 200;

/** The guest list, organiser first, then in Google's order; resources (rooms) left out. */
export function guestsOf(item: Obj): CalGuest[] | undefined {
  if (!Array.isArray(item.attendees)) return undefined;
  const out: CalGuest[] = [];
  for (const a of item.attendees) {
    if (!isObj(a) || a.resource === true) continue;
    const email = str(a.email);
    if (!email) continue;
    const g: CalGuest = { email, response: RESPONSES.has(a.responseStatus as CalGuest['response']) ? (a.responseStatus as CalGuest['response']) : 'needsAction' };
    const name = str(a.displayName)?.trim();
    if (name) g.name = name;
    if (a.organizer === true) g.organizer = true;
    if (a.self === true) g.self = true;
    if (a.optional === true) g.optional = true;
    out.push(g);
    if (out.length >= MAX_GUESTS) break;
  }
  out.sort((a, b) => Number(!!b.organizer) - Number(!!a.organizer));
  return out.length ? out : undefined;
}

/** "3413007362948" → "341 300 736 2948" (Google's grouping). */
export function formatPin(pin: string): string {
  const groups = pin.match(/.{1,3}/g) ?? [];
  if (groups.length > 1 && groups[groups.length - 1]!.length === 1) groups.splice(-2, 2, groups[groups.length - 2]! + groups[groups.length - 1]!);
  return groups.join(' ');
}

function entryPoints(item: Obj): Obj[] {
  const conf = item.conferenceData;
  return isObj(conf) && Array.isArray(conf.entryPoints) ? conf.entryPoints.filter(isObj) : [];
}

export function phoneOf(item: Obj): CalPhone | undefined {
  for (const p of entryPoints(item)) {
    if (p.entryPointType !== 'phone') continue;
    const uri = str(p.uri);
    if (!uri || !/^tel:\+?[\d\-\s().]+$/.test(uri)) continue;
    const phone: CalPhone = { number: str(p.label) ?? uri.slice(4), uri };
    const pin = str(p.pin) ?? str(p.accessCode) ?? str(p.passcode);
    if (pin && /^\d+$/.test(pin)) phone.pin = formatPin(pin);
    const region = str(p.regionCode);
    if (region && /^[A-Z]{2}$/.test(region)) phone.region = region;
    return phone;
  }
  return undefined;
}

export function morePhonesUrlOf(item: Obj): string | undefined {
  for (const p of entryPoints(item)) {
    if (p.entryPointType !== 'more') continue;
    const uri = str(p.uri);
    try {
      if (uri && new URL(uri).protocol === 'https:') return uri;
    } catch {
      // not a URL
    }
  }
  return undefined;
}

function reminderList(v: unknown): CalReminder[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter(isObj)
    .filter((r) => typeof r.minutes === 'number' && r.minutes >= 0 && (r.method === 'popup' || r.method === 'email'))
    .map((r) => ({ minutes: r.minutes as number, method: r.method as CalReminder['method'] }))
    .sort((a, b) => a.minutes - b.minutes);
}

/** The event's own reminders, or the calendar's defaults when it uses them. */
export function remindersOf(item: Obj, defaults: unknown): CalReminder[] | undefined {
  const r = item.reminders;
  if (!isObj(r)) return undefined;
  const list = r.useDefault === true ? reminderList(defaults) : reminderList(r.overrides);
  return list.length ? list : undefined;
}

/** Google's htmlLink (www.google.com/calendar/event?eid=…) moved to calendar.google.com. */
export function eventOpenUrl(htmlLink: unknown): string | undefined {
  if (typeof htmlLink !== 'string') return undefined;
  let u: URL;
  try {
    u = new URL(htmlLink);
  } catch {
    return undefined;
  }
  const host = u.hostname === 'www.google.com' || u.hostname === 'calendar.google.com';
  const eid = u.searchParams.get('eid');
  if (u.protocol !== 'https:' || !host || u.pathname !== '/calendar/event' || !eid) return undefined;
  return `https://calendar.google.com/calendar/event?eid=${encodeURIComponent(eid)}`;
}

/** The only links the UI may ask main to open from the calendar. */
export function isAllowedCalendarLink(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  if (MEET_RE.test(url)) return true;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  return (
    u.protocol === 'https:' &&
    u.hostname === 'calendar.google.com' &&
    u.pathname === '/calendar/event' &&
    !!u.searchParams.get('eid')
  );
}

function organizerIsSelf(item: Obj): boolean {
  if (!isObj(item.organizer)) return true; // no organiser listed: the calendar's own event
  return item.organizer.self === true;
}

function hasSelfAttendee(item: Obj): boolean {
  return Array.isArray(item.attendees) && item.attendees.some((a) => isObj(a) && a.self === true);
}

function responseOf(item: Obj): CalEvent['response'] | 'declined' {
  const attendees = Array.isArray(item.attendees) ? item.attendees : [];
  const self = attendees.find((a) => isObj(a) && a.self === true) as Obj | undefined;
  switch (self?.responseStatus) {
    case 'declined':
      return 'declined';
    case 'needsAction':
      return 'needsAction';
    case 'tentative':
      return 'tentative';
    case 'accepted':
      return 'accepted';
    default:
      return 'none';
  }
}

function when(v: unknown): { value: string; allDay: boolean } | null {
  if (!isObj(v)) return null;
  const dateTime = str(v.dateTime);
  if (dateTime) return { value: dateTime, allDay: false };
  const date = str(v.date);
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) return { value: date, allDay: true };
  return null;
}

/** API event items → the few fields the UI needs; drops cancelled and declined events. */
export function normalizeEvents(
  items: unknown[],
  accountId: string,
  calendar: { id: string; accessRole: string } = { id: 'primary', accessRole: 'reader' },
  /** The calendar's `defaultReminders`, from the events list. */
  defaultReminders?: unknown,
): CalEvent[] {
  const writable = WRITABLE_ROLES.has(calendar.accessRole);
  const out: CalEvent[] = [];
  for (const item of items) {
    if (!isObj(item) || item.status === 'cancelled') continue;
    if (item.eventType === 'workingLocation') continue; // "Home"/"Office" markers, not events
    const id = str(item.id);
    const start = when(item.start);
    const end = when(item.end);
    if (!id || !start || !end || start.allDay !== end.allDay) continue;
    const response = responseOf(item);
    if (response === 'declined') continue;
    const event: CalEvent = {
      id: `${accountId}:${id}`,
      accountId,
      title: str(item.summary)?.trim() || t('main.calendar.noTitle'),
      start: start.value,
      end: end.value,
      allDay: start.allDay,
      response,
      calendarId: calendar.id,
      eventId: id,
      editable: writable && (organizerIsSelf(item) || item.guestsCanModify === true),
      recurring: !!str(item.recurringEventId),
      invited: hasSelfAttendee(item) && !organizerIsSelf(item),
    };
    if (item.transparency === 'transparent') event.free = true;
    const location = str(item.location);
    if (location) event.location = location;
    const openUrl = eventOpenUrl(item.htmlLink);
    if (openUrl) event.openUrl = openUrl;
    const meetUrl = meetUrlOf(item);
    if (meetUrl) event.meetUrl = meetUrl;
    const join = joinLinkOf(item);
    if (join) event.join = join;
    const guests = guestsOf(item);
    if (guests) event.guests = guests;
    const phone = phoneOf(item);
    if (phone) event.phone = phone;
    const morePhonesUrl = morePhonesUrlOf(item);
    if (morePhonesUrl) event.morePhonesUrl = morePhonesUrl;
    const reminders = remindersOf(item, defaultReminders);
    if (reminders) event.reminders = reminders;
    out.push(event);
  }
  return out;
}
