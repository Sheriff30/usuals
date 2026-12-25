import { describe, expect, it } from 'vite-plus/test';

import type { ClubForReadDto, WorkspaceForReadDto } from '@app-types';

import published from '../../../public/guest-data.json';
import { findConversation } from './conversation';
import { openMention, suggestMentions, toTokens } from './mentions';
import { highlight } from './messageText';
import { channelSchema, meetupSchema, toChannelName } from './schemas';

const workspace = published.workspace as unknown as WorkspaceForReadDto;
const club = workspace.clubs[0] as ClubForReadDto;
const suggest = (channel: string, kind: '@' | '#', query: string) => {
  const id = club.channels.find((item) => item.name === channel)?.id ?? '';
  const conversation = findConversation(workspace, club, id);
  return conversation ? suggestMentions(workspace, club, conversation, { kind, query }).map((item) => item.label) : [];
};

describe('mentions', () => {
  it('opens after a space or at the start, and not inside an email address', () => {
    expect(openMention('hi @fr', 6)).toEqual({ kind: '@', query: 'fr', start: 3 });
    expect(openMention('@Fran Wh', 8)?.query).toBe('Fran Wh');
    expect(openMention('me@example', 10)).toBeNull();
  });

  it('finds people by either name, and never offers me', () => {
    expect(suggest('thursday-run', '@', 'whit')).toEqual(['@Fran Whitlock']);
    expect(suggest('thursday-run', '@', 'guest')).toEqual([]);
  });

  it('finds a channel by any of its words', () => {
    expect(suggest('thursday-run', '#', 'day')).toEqual(['#race-day']);
  });

  it('sends the longest name first', () => {
    const picked = [
      { label: '@Ann', token: '<@1>' },
      { label: '@Anna', token: '<@2>' },
    ];
    expect(toTokens('@Anna and @Ann', picked)).toBe('<@2> and <@1>');
  });
});

describe('search', () => {
  it('marks words from their start only, in any case', () => {
    expect(highlight('Run, trunk, running', 'run').filter((part) => part.isMatch)).toHaveLength(2);
  });
  it('treats what is typed as text, not as a pattern', () => {
    expect(highlight('a.b (c)', '.*(')).toEqual([{ text: 'a.b (c)', isMatch: false }]);
  });
});

describe('forms', () => {
  const messages = { required: 'required', channelName: 'channel', future: 'future' };
  it('names channels in lower case with dashes', () => {
    expect(toChannelName('  Friday Film! ')).toBe('friday-film');
    expect(channelSchema(messages).safeParse({ name: '!!', topic: '', isPrivate: false }).success).toBe(false);
  });
  it('plans only what is still to come', () => {
    const plan = { title: 'Run', place: 'Bridge', measure: '', time: '19:00' };
    expect(meetupSchema(messages).safeParse({ ...plan, date: '2020-01-01' }).success).toBe(false);
    expect(meetupSchema(messages).safeParse({ ...plan, date: '2999-01-01' }).success).toBe(true);
  });
});
