'use client';

import { useAppTranslation } from './useAppTranslation';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
/** From this hour, in the meet-up's own time zone, today is "tonight". */
const EVENING_HOUR = 17;

export type MeetupPhase = 'upcoming' | 'tomorrow' | 'tonight' | 'today' | 'went';

type LocalTime = { day: number; hour: number };

/** The calendar day (as a day number) and hour on the wall clock of `timeZone`. */
const localTime = (at: number, timeZone: string): LocalTime => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(at);
  const read = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value);
  return { day: Date.UTC(read('year'), read('month') - 1, read('day')) / DAY_MS, hour: read('hour') };
};

/** Where a meet-up is in time, by the clock at the place it happens, wherever the reader is. */
export function meetupPhase(startsAt: string, timeZone: string, now: number): MeetupPhase {
  const start = Date.parse(startsAt);
  if (now >= start) return 'went';
  const today = localTime(now, timeZone);
  const days = localTime(start, timeZone).day - today.day;
  if (days === 0 || start - now <= 2 * HOUR_MS) return today.hour >= EVENING_HOUR ? 'tonight' : 'today';
  return days === 1 ? 'tomorrow' : 'upcoming';
}

/** Minutes under two hours, hours from then on; rounded up, so it never says 0 before the start. */
export function countdown(startsAt: string, now: number): { unit: 'minutes' | 'hours'; count: number } {
  const left = Date.parse(startsAt) - now;
  return left < 2 * HOUR_MS ? { unit: 'minutes', count: Math.ceil(left / 60_000) } : { unit: 'hours', count: Math.round(left / HOUR_MS) };
}

/** A meet-up's day, date, time and countdown as the interface writes them. */
export const useMeetupTime = () => {
  const { t, i18n } = useAppTranslation('chat');

  return ({ startsAt, timeZone }: { startsAt: string; timeZone: string }, now: Date) => {
    const phase = meetupPhase(startsAt, timeZone, now.getTime());
    const format = (options: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(i18n.language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { ...options, timeZone }).format(Date.parse(startsAt));
    const left = countdown(startsAt, now.getTime());

    return {
      phase,
      day: phase === 'upcoming' || phase === 'went' ? format({ weekday: 'short' }) : t(`meetup.${phase}`),
      date: format({ day: 'numeric', month: 'short' }),
      time: format({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
      countdown: t(`meetup.in.${left.unit}`, { count: left.count }),
    };
  };
};
