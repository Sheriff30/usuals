// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vite-plus/test';

import type { ChatEvent } from '@app-types';

import { buildGuestData } from '../../../scripts/guest/build-guest-data';
import published from '../../../public/guest-data.json';
import { createGuestSource, rebaseTimes } from './guestSource';

describe('guest data', () => {
  it('never holds the private channel the guest is not in', () => {
    const text = JSON.stringify(published);
    expect(text).not.toContain('Wonderful Life');
    expect(published.workspace.clubs.flatMap((club) => club.channels).some((channel) => channel.id === 'ch_film_private')).toBe(false);
  });

  it('is what guest:build writes', () => {
    expect(published).toEqual(JSON.parse(JSON.stringify(buildGuestData())));
  });

  it('puts the run 45 minutes after the guest arrives', () => {
    const arrival = Date.UTC(2030, 0, 1, 9);
    const run = rebaseTimes(buildGuestData(), arrival).workspace.clubs[0].meetups[0];
    expect(Date.parse(run.startsAt) - arrival).toBe(45 * 60_000);
  });
});

describe('guest script', () => {
  it('plays each event once, and waits while the tab is hidden', async () => {
    vi.useFakeTimers();
    const source = createGuestSource(() => Promise.resolve(buildGuestData()));
    const workspace = await source.getWorkspace();
    const events: ChatEvent[] = [];
    const stop = source.connect(workspace, (event) => events.push(event));
    await vi.advanceTimersByTimeAsync(5000);
    expect(events.map((event) => event.type)).toEqual(['presence', 'typing']);

    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(events).toHaveLength(2);
    hidden.mockReturnValue(false);

    // Leaving and coming back (or React mounting twice) carries on rather than starting again.
    stop();
    source.connect(workspace, (event) => events.push(event));
    await vi.advanceTimersByTimeAsync(5000);
    expect(events.map((event) => event.type)).toEqual(['presence', 'typing', 'message']);
    vi.useRealTimers();
  });
});
