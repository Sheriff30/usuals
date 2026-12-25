import { describe, expect, it } from 'vite-plus/test';

import { countdown, meetupPhase } from './useMeetupTime';

const LONDON = 'Europe/London';
const phase = (startsAt: string, now: string, zone = LONDON) => meetupPhase(startsAt, zone, Date.parse(now));

describe('meetupPhase', () => {
  const start = '2026-11-05T19:00:00Z';

  it('follows the meet-up from days away to over', () => {
    expect(phase(start, '2026-11-03T12:00:00Z')).toBe('upcoming');
    expect(phase(start, '2026-11-04T23:00:00Z')).toBe('tomorrow');
    expect(phase(start, '2026-11-05T09:00:00Z')).toBe('today');
    expect(phase(start, '2026-11-05T17:00:00Z')).toBe('tonight');
    expect(phase(start, '2026-11-05T19:00:00Z')).toBe('went');
  });

  it('says tonight in the last two hours, even across midnight', () => {
    expect(phase('2026-11-06T00:30:00Z', '2026-11-05T22:45:00Z')).toBe('tonight');
  });

  it('goes by the clock where it happens, not where the reader is', () => {
    // 23:30 on the 4th in London is already the 5th in Tokyo.
    expect(phase('2026-11-05T10:00:00Z', '2026-11-04T23:30:00Z')).toBe('tomorrow');
    expect(phase('2026-11-05T10:00:00Z', '2026-11-04T23:30:00Z', 'Asia/Tokyo')).toBe('today');
  });
});

describe('countdown', () => {
  it('counts minutes under two hours and hours from then on', () => {
    const start = '2026-11-05T19:00:00Z';
    expect(countdown(start, Date.parse('2026-11-05T18:15:00Z'))).toEqual({ unit: 'minutes', count: 45 });
    expect(countdown(start, Date.parse('2026-11-05T18:59:50Z'))).toEqual({ unit: 'minutes', count: 1 });
    expect(countdown(start, Date.parse('2026-11-05T16:00:00Z'))).toEqual({ unit: 'hours', count: 3 });
  });
});
