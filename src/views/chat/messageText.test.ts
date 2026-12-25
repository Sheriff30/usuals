import { describe, expect, it } from 'vite-plus/test';

import type { MessageForReadDto } from '@app-types';

import { splitBody, toRows } from './messageText';

const message = (id: string, time: string, authorId = 'fran'): MessageForReadDto => ({
  id,
  conversationId: 'c',
  authorId,
  body: '',
  createdAt: new Date(`2026-11-05T${time}`).toISOString(),
});

describe('splitBody', () => {
  it('finds mentions and links, and leaves the full stop out of a link', () => {
    expect(splitBody('<@u_fran> see <#ch_routes>: https://a.example/map.')).toEqual([
      { type: 'person', id: 'u_fran' },
      { type: 'text', text: ' see ' },
      { type: 'channel', id: 'ch_routes' },
      { type: 'text', text: ': ' },
      { type: 'link', text: 'https://a.example/map' },
      { type: 'text', text: '.' },
    ]);
  });

  it('never makes a link of anything but http and https', () => {
    expect(splitBody('javascript:alert(1)')).toEqual([{ type: 'text', text: 'javascript:alert(1)' }]);
  });
});

describe('toRows', () => {
  it('groups one person within five minutes, and not across the New line', () => {
    const items = [message('a', '17:00:00'), message('b', '17:04:00'), message('c', '17:10:00'), message('d', '17:11:00')];
    expect(toRows(items, 'me', undefined).map((row) => row.isGrouped)).toEqual([false, true, false, true]);
    const rows = toRows(items, 'me', items[2].createdAt);
    expect(rows.map((row) => row.startsNew)).toEqual([false, false, false, true]);
    expect(rows[3].isGrouped).toBe(false);
  });
});
