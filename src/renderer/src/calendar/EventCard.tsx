import { useModal } from '../modal';
import { useLayoutEffect, useRef, useState } from 'react';
import type { CalGuest, CalReminder, Reply, Todo } from '../../../shared/types';
import type { MeetingAction, MeetingListItem } from '../../../shared/meeting';
import { MeetingSection } from '../meetings/MeetingSection';
import type { OpenCard, Owner } from './CalendarView';
import { addDays, sameDay } from './dates';
import { eventTimes } from './layout';
import { intlLocale, type MessageKey, t } from '../i18n';

const CARD_W = 420;
const dayFmt = new Intl.DateTimeFormat(intlLocale(), { weekday: 'long', day: 'numeric', month: 'long' });
const timeFmt = new Intl.DateTimeFormat(intlLocale(), { hour: '2-digit', minute: '2-digit' });

function whenText(card: OpenCard): string {
  const e = card.event;
  const { start, end } = eventTimes(e);
  if (e.allDay) {
    const last = addDays(end, -1);
    return sameDay(start, last) ? dayFmt.format(start) : `${dayFmt.format(start)} – ${dayFmt.format(last)}`;
  }
  if (sameDay(start, end) || (end.getHours() === 0 && end.getMinutes() === 0 && sameDay(start, addDays(end, -1)))) {
    return `${dayFmt.format(start)} · ${timeFmt.format(start)} – ${timeFmt.format(end)}`;
  }
  return `${dayFmt.format(start)}, ${timeFmt.format(start)} – ${dayFmt.format(end)}, ${timeFmt.format(end)}`;
}

const RESPONSE: Record<string, MessageKey | undefined> = {
  needsAction: 'calendar.card.notReplied',
  tentative: 'calendar.card.repliedMaybe',
};

/** Material icons (24×24 outlined). */
const ICONS = {
  edit: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM5.92 19H5v-.92l9.06-9.06.92.92L5.92 19zM20.71 5.63l-2.34-2.34c-.2-.2-.45-.29-.71-.29s-.51.1-.7.29l-1.83 1.83 3.75 3.75 1.83-1.83a.996.996 0 0 0 0-1.41z',
  delete: 'M16 9v10H8V9h8m-1.5-6h-5l-1 1H5v2h14V4h-3.5l-1-1zM18 7H6v12c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7z',
  open: 'M19 19H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z',
  close: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
  video: 'M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4zM15 16H5V8h10v8z',
  phone:
    'M6.54 5c.06.89.21 1.76.45 2.59l-1.2 1.2c-.41-1.2-.67-2.47-.76-3.79h1.51m9.86 12.02c.85.24 1.72.39 2.6.45v1.49c-1.32-.09-2.59-.35-3.8-.75l1.2-1.19M7.5 3H4c-.55 0-1 .45-1 1 0 9.39 7.61 17 17 17 .55 0 1-.45 1-1v-3.49c0-.55-.45-1-1-1-1.24 0-2.45-.2-3.57-.57a.84.84 0 0 0-.31-.05c-.26 0-.51.1-.71.29l-2.2 2.2a15.149 15.149 0 0 1-6.59-6.59l2.2-2.2c.28-.28.36-.67.25-1.02A11.36 11.36 0 0 1 8.5 4c0-.55-.45-1-1-1z',
  place: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zM7 9c0-2.76 2.24-5 5-5s5 2.24 5 5c0 2.88-2.88 7.19-5 9.88C9.92 16.21 7 11.85 7 9zm5 2.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  people:
    'M16.67 13.13C18.04 14.06 19 15.32 19 17v3h4v-3c0-2.18-3.57-3.47-6.33-3.87zM15 12c2.21 0 4-1.79 4-4s-1.79-4-4-4c-.47 0-.91.1-1.33.24a5.98 5.98 0 0 1 0 7.52c.42.14.86.24 1.33.24zm-6 0c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0-6c1.1 0 2 .9 2 2s-.9 2-2 2-2-.9-2-2 .9-2 2-2zm0 7c-2.67 0-8 1.34-8 4v3h16v-3c0-2.66-5.33-4-8-4zm6 5H3v-.99C3.2 16.29 6.3 15 9 15s5.8 1.29 6 2v1z',
  bell: 'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2zm-2 1H8v-6c0-2.48 1.51-4.5 4-4.5s4 2.02 4 4.5v6z',
  calendar: 'M20 3h-1V1h-2v2H7V1H5v2H4c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 18H4V10h16v11zm0-13H4V5h16v3z',
  copy: 'M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z',
  check: 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
  question:
    'M11.07 12.85c.77-1.39 2.25-2.21 3.11-3.44.91-1.29.4-3.7-2.18-3.7-1.69 0-2.52 1.28-2.87 2.34L6.54 6.96C7.25 4.83 9.18 3 11.99 3c2.35 0 3.96 1.07 4.78 2.41.7 1.15 1.11 3.3.03 4.9-1.2 1.77-2.35 2.31-2.97 3.45-.25.46-.35.76-.35 2.24h-2.89c-.01-.78-.13-2.05.48-3.15zM14 20c0 1.1-.9 2-2 2s-2-.9-2-2 .9-2 2-2 2 .9 2 2z',
} as const;

function Icon({ name, size = 20 }: { name: keyof typeof ICONS; size?: number }): React.JSX.Element {
  return (
    <svg className="cal-card-icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name]} fill="currentColor" />
    </svg>
  );
}

function Row({ icon, action, children }: { icon: React.ReactNode; action?: React.ReactNode; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="cal-card-row">
      <div className="cal-card-gutter">{icon}</div>
      <div className="cal-card-main">{children}</div>
      {action && <div className="cal-card-side">{action}</div>}
    </div>
  );
}

function CopyButton({ text, label }: { text: string; label: string }): React.JSX.Element {
  const [copied, setCopied] = useState(false);
  const title = copied ? t('calendar.card.copied') : label;
  return (
    <button
      className="cal-card-iconbtn"
      aria-label={title}
      title={title}
      onClick={() =>
        void navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        })
      }
    >
      <Icon name={copied ? 'check' : 'copy'} />
    </button>
  );
}

const AVATAR_COLORS = ['#1e8e3e', '#1a73e8', '#d93025', '#e37400', '#9334e6', '#129eaf', '#c5221f', '#3c8a5c', '#b0549c', '#5f6368'];

function avatarColor(email: string): string {
  let h = 0;
  for (const c of email) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length]!;
}

function Guest({ g }: { g: CalGuest }): React.JSX.Element {
  const name = g.name ?? g.email;
  const sub = [g.organizer && t('calendar.card.organizer'), g.optional && t('calendar.card.optional')].filter(Boolean).join(' · ');
  const badge = g.response === 'accepted' ? 'check' : g.response === 'declined' ? 'close' : g.response === 'tentative' ? 'question' : null;
  return (
    <div className="cal-card-guest" title={g.email}>
      <span className="cal-card-guest-avatar" style={{ background: avatarColor(g.email) }}>
        {name.trim().charAt(0).toUpperCase()}
        {badge && (
          <span className={`cal-card-guest-badge ${g.response}`}>
            <Icon name={badge} size={10} />
          </span>
        )}
      </span>
      <span className="cal-card-guest-text">
        <span className={`cal-card-guest-name${g.response === 'declined' ? ' declined' : ''}`}>{name}</span>
        {sub && <span className="cal-card-guest-sub">{sub}</span>}
      </span>
    </div>
  );
}

function guestSummary(guests: CalGuest[]): string {
  const n = (r: CalGuest['response']): number => guests.filter((g) => g.response === r).length;
  const parts: [number, MessageKey][] = [
    [n('accepted'), 'calendar.card.guestsYes'],
    [n('declined'), 'calendar.card.guestsNo'],
    [n('tentative'), 'calendar.card.guestsMaybe'],
    [n('needsAction'), 'calendar.card.guestsAwaiting'],
  ];
  return parts
    .filter(([count]) => count > 0)
    .map(([count, key]) => t(key, { count }))
    .join(', ');
}

function reminderText(r: CalReminder): string {
  const m = r.minutes;
  const when =
    m >= 10080 && m % 10080 === 0
      ? t('calendar.card.remindWeeks', { count: m / 10080 })
      : m >= 1440 && m % 1440 === 0
        ? t('calendar.card.remindDays', { count: m / 1440 })
        : m >= 60 && m % 60 === 0
          ? t('calendar.card.remindHours', { count: m / 60 })
          : t('calendar.card.remindMinutes', { count: m });
  return r.method === 'email' ? t('calendar.card.remindEmail', { when }) : when;
}

export function EventCard({
  card,
  owner,
  onClose,
  onEdit,
  onDelete,
  onRespond,
  meeting,
}: {
  card: OpenCard;
  owner?: Owner;
  onClose(): void;
  onEdit(): void;
  onDelete(): void;
  onRespond(reply: Reply): void;
  /** The transcribed meeting of this event, if any. */
  meeting?: { item: MeetingListItem; todos: Todo[]; spaceName: string; defaults: MeetingAction[] };
}): React.JSX.Element {
  useModal(); // the floating assistant and pages stay out of its way
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: -9999, top: 0 });
  const e = card.event;
  const color = owner?.color ?? '#888';

  // Beside the event, inside the window.
  useLayoutEffect(() => {
    const h = ref.current?.offsetHeight ?? 200;
    const { innerWidth: W, innerHeight: H } = window;
    const r = card.rect;
    let left = r.right + 8;
    if (left + CARD_W > W - 8) left = r.left - CARD_W - 8;
    if (left < 8) left = Math.max(8, Math.min(W - CARD_W - 8, r.left));
    const top = Math.max(8, Math.min(H - h - 8, r.top));
    setPos({ left, top });
  }, [card]);

  const open = (url?: string): void => {
    if (!url) return;
    window.missiondesk.openCalendarLink(e.accountId, url);
    onClose();
  };
  const openExternal = (url: string): void => window.missiondesk.openExternal(url);

  const openLabel = owner ? t('calendar.card.openIn', { name: owner.name }) : t('calendar.card.openInAccount');
  const footer = e.invited || !!RESPONSE[e.response];

  return (
    <div className="cal-card-backdrop" onMouseDown={(ev) => ev.target === ev.currentTarget && onClose()}>
      <div className="cal-card cal-event-card" ref={ref} style={{ ...pos, width: CARD_W }} role="dialog" aria-label={e.title}>
        <div className="cal-card-tools">
          {e.editable && (
            <>
              <button className="cal-card-iconbtn" aria-label={t('calendar.card.edit')} title={t('common.edit')} onClick={onEdit}>
                <Icon name="edit" />
              </button>
              <button className="cal-card-iconbtn" aria-label={t('calendar.card.delete')} title={t('common.delete')} onClick={onDelete}>
                <Icon name="delete" />
              </button>
            </>
          )}
          {e.openUrl && (
            <button className="cal-card-iconbtn" aria-label={openLabel} title={openLabel} onClick={() => open(e.openUrl)}>
              <Icon name="open" />
            </button>
          )}
          <button className="cal-card-iconbtn cal-card-close" aria-label={t('common.close')} title={t('common.close')} onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>

        <div className="cal-card-body">
          <Row icon={<span className="sq" style={{ background: color }} />}>
            <div className="cal-card-title">{e.title}</div>
            <div className="cal-card-when">{whenText(card)}</div>
          </Row>

          {e.meetUrl && (
            <Row icon={<Icon name="video" />} action={<CopyButton text={e.meetUrl} label={t('calendar.card.copyMeet')} />}>
              <button className="cal-card-link" onClick={() => open(e.meetUrl)}>
                {t('calendar.card.joinMeet')}
              </button>
              <div className="cal-card-sub">{e.meetUrl.replace(/^https:\/\//, '')}</div>
            </Row>
          )}

          {e.phone && (
            <Row icon={<Icon name="phone" />}>
              <button className="cal-card-link" onClick={() => openExternal(e.phone!.uri)}>
                {t('calendar.card.joinPhone')}
              </button>
              <div className="cal-card-sub">
                {e.phone.region && `(${e.phone.region}) `}
                {e.phone.number}
                {e.phone.pin && ` ${t('calendar.card.phonePin', { pin: e.phone.pin })}`}
              </div>
            </Row>
          )}

          {e.morePhonesUrl && (
            <Row icon={<Icon name="open" />}>
              <button className="cal-card-plain" onClick={() => openExternal(e.morePhonesUrl!)}>
                {t('calendar.card.morePhones')}
              </button>
            </Row>
          )}

          {e.location && (
            <Row icon={<Icon name="place" />}>
              <div className="cal-card-text">{e.location}</div>
            </Row>
          )}

          {e.guests && (
            <Row icon={<Icon name="people" />} action={<CopyButton text={e.guests.map((g) => g.email).join(', ')} label={t('calendar.card.copyGuests')} />}>
              <div className="cal-card-text">{t('calendar.card.guests', { count: e.guests.length })}</div>
              <div className="cal-card-sub">{guestSummary(e.guests)}</div>
              <div className="cal-card-guests">
                {e.guests.map((g) => (
                  <Guest key={g.email} g={g} />
                ))}
              </div>
            </Row>
          )}

          {e.reminders && (
            <Row icon={<Icon name="bell" />}>
              {e.reminders.map((r, i) => (
                <div key={i} className="cal-card-text">
                  {reminderText(r)}
                </div>
              ))}
            </Row>
          )}

          <Row icon={<Icon name="calendar" />}>
            <div className="cal-card-text">{owner?.name ?? t('calendar.card.account')}</div>
          </Row>

          {meeting && (
            <div className="cal-card-meeting">
              <div className="cal-card-meeting-title">{t('meetings.section.title')}</div>
              <MeetingSection {...meeting} />
            </div>
          )}
        </div>

        {footer && (
          <div className="cal-card-footer">
            {e.invited ? (
              <>
                <span>{t('calendar.card.going')}</span>
                <div className="cal-rsvp">
                  {(
                    [
                      ['accepted', 'calendar.card.yes'],
                      ['declined', 'calendar.card.no'],
                      ['tentative', 'calendar.card.maybe'],
                    ] as const
                  ).map(([value, label]) => (
                    <button key={value} className={e.response === value ? 'on' : ''} onClick={() => onRespond(value)}>
                      {t(label)}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <span className="muted">{t(RESPONSE[e.response]!)}</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
