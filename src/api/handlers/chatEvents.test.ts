import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import type { MessageForReadDto, TypingDto, WorkspaceForReadDto } from '@app-types';

import { applyChatEvent, chatKeys, badgeOf, mergeMessages, setReaction } from './chatEvents';

const message = (id: string, createdAt: string, extra: Partial<MessageForReadDto> = {}): MessageForReadDto => ({
  id,
  conversationId: 'open',
  authorId: 'fran',
  body: 'hello',
  createdAt,
  ...extra,
});

const channel = (id: string) => ({
  id,
  name: id,
  topic: '',
  isPrivate: false,
  memberIds: [],
  unread: 0,
  mentions: 0,
  notify: 'all' as const,
  isMember: true,
  creatorId: null,
});

const workspace = (): WorkspaceForReadDto => ({
  meId: 'me',
  people: { fran: { id: 'fran', displayName: 'Fran', avatarSeed: 'fran', presence: 'offline' } },
  clubs: [
    {
      id: 'club',
      name: 'Club',
      description: '',
      ownerId: 'fran',
      crest: 'run',
      colorPair: 'towpath',
      memberIds: [],
      channels: [channel('open'), channel('other')],
      directMessages: [],
      meetups: [],
    },
  ],
});

let client: QueryClient;
const messages = (id = 'open') => client.getQueryData<MessageForReadDto[]>([chatKeys.messages, id]);
const other = () => client.getQueryData<WorkspaceForReadDto>([chatKeys.workspace])!.clubs[0].channels[1];

beforeEach(() => {
  client = new QueryClient();
  client.setQueryData([chatKeys.workspace], workspace());
  client.setQueryData([chatKeys.messages, 'open'], []);
  applyChatEvent(client, { type: 'opened', conversationId: 'open' });
  client.setQueryData([chatKeys.reading], 'open');
});

describe('messages', () => {
  it('arrive once and in time order, however often and in whatever order they are delivered', () => {
    const late = message('a', '2026-01-01T10:01:00.000Z');
    const early = message('b', '2026-01-01T10:00:00.000Z');
    for (const item of [late, early, late]) applyChatEvent(client, { type: 'message', message: item });
    expect(messages()?.map((item) => item.id)).toEqual(['b', 'a']);
  });

  it('replace the copy that was still being sent', () => {
    const sending = message('a', '2026-01-01T10:00:00.000Z', { authorId: 'me', delivery: 'sending' });
    expect(mergeMessages([sending], [message('a', '2026-01-01T10:00:01.000Z')])).toEqual([message('a', '2026-01-01T10:00:01.000Z')]);
  });

  it('count as unread elsewhere, with mentions of me apart, and not where I am reading', () => {
    applyChatEvent(client, { type: 'message', message: message('a', '2026-01-01T10:00:00.000Z') });
    applyChatEvent(client, { type: 'message', message: message('b', '2026-01-01T10:00:00.000Z', { conversationId: 'other' }) });
    applyChatEvent(client, {
      type: 'message',
      message: message('c', '2026-01-01T10:00:01.000Z', { conversationId: 'other', body: '<@me> hi' }),
    });
    expect(other()).toMatchObject({ unread: 2, mentions: 1 });
    applyChatEvent(client, { type: 'seen', conversationId: 'other', at: '2026-01-01T10:00:01.000Z' });
    expect(other()).toMatchObject({ unread: 0, mentions: 0 });
  });

  it('of my own, from another device, are never unread', () => {
    applyChatEvent(client, {
      type: 'message',
      message: message('a', '2026-01-01T10:00:00.000Z', { conversationId: 'other', authorId: 'me' }),
    });
    expect(other().unread).toBe(0);
  });
});

describe('typing', () => {
  const typing = () => client.getQueryData<TypingDto[]>([chatKeys.typing]);

  it('clears after a few seconds, or as soon as they send', () => {
    vi.useFakeTimers();
    applyChatEvent(client, { type: 'typing', conversationId: 'open', personId: 'fran', seconds: 4 });
    expect(typing()).toHaveLength(1);
    vi.advanceTimersByTime(4100);
    expect(typing()).toHaveLength(0);
    applyChatEvent(client, { type: 'typing', conversationId: 'open', personId: 'fran', seconds: 4 });
    applyChatEvent(client, { type: 'message', message: message('a', '2026-01-01T10:00:00.000Z') });
    expect(typing()).toHaveLength(0);
    vi.useRealTimers();
  });
});

describe('reactions', () => {
  it('add, remove, and disappear with their last person, however often the event comes', () => {
    const one = setReaction(setReaction([], '🔥', 'me', true), '🔥', 'me', true);
    expect(one).toEqual([{ emoji: '🔥', personIds: ['me'] }]);
    expect(setReaction(one, '🔥', 'fran', true)[0].personIds).toEqual(['me', 'fran']);
    expect(setReaction(one, '🔥', 'me', false)).toEqual([]);
  });

  it('survive the plain copy of a message that real time delivers', () => {
    const reacted = message('a', '2026-01-01T10:00:00.000Z', { reactions: [{ emoji: '🔥', personIds: ['fran'] }] });
    expect(mergeMessages([reacted], [message('a', '2026-01-01T10:00:00.000Z')])[0].reactions).toHaveLength(1);
  });
});

describe('threads', () => {
  it('count a reply once on its parent, and never as unread in the channel unless it mentions me', () => {
    client.setQueryData([chatKeys.messages, 'other'], [message('p', '2026-01-01T10:00:00.000Z', { conversationId: 'other' })]);
    const reply = message('r', '2026-01-01T10:01:00.000Z', { conversationId: 'other', parentId: 'p' });
    applyChatEvent(client, { type: 'message', message: reply });
    applyChatEvent(client, { type: 'message', message: reply });
    expect(messages('other')).toHaveLength(1);
    expect(messages('other')?.[0].thread?.replyIds).toEqual(['r']);
    expect(other()).toMatchObject({ unread: 0, mentions: 0 });
    applyChatEvent(client, { type: 'message', message: { ...reply, id: 'r2', body: '<@me>?' } });
    expect(other()).toMatchObject({ unread: 0, mentions: 1 });
  });
});

describe('badgeOf', () => {
  it('follows what the reader asked to hear about', () => {
    const state = { unread: 5, mentions: 1 };
    expect(badgeOf({ ...state, notify: 'all' })).toEqual({ unread: 5, mentions: 1 });
    expect(badgeOf({ ...state, notify: 'mentions' })).toEqual({ unread: 0, mentions: 1 });
    expect(badgeOf({ ...state, notify: 'muted' })).toEqual({ unread: 0, mentions: 0 });
  });
});
