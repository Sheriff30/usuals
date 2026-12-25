/**
 * Writes public/guest-data.json from data/: what a guest may see, and the script that keeps the club alive.
 * Channels the guest isn't in are left out with their messages, so they never reach the browser. Agents are left out: this build has none.
 *
 *   pnpm guest:build
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import type { ChatEvent, MessageForReadDto, PersonForReadDto, ReadStateDto, WorkspaceForReadDto } from '../../src/types/Chat';
import type { GuestData } from '../../src/api/handlers/guestSource';

const ROOT = path.resolve(import.meta.dirname, '../..');
const GUEST = 'guest';

type SampleMessage = {
  id: string;
  channelId?: string;
  conversationId?: string;
  parentId?: string;
  authorId: string;
  body: string;
  createdAt: string;
  editedAt?: string;
  attachments?: { url: string; width: number; height: number; alt: string }[];
  linkPreview?: {
    url: string;
    title: string;
    description?: string;
    siteName?: string;
    image?: { url: string; width?: number; height?: number };
  };
  reactions?: { emoji: string; userIds: string[] }[];
};

const read = (file: string) => JSON.parse(readFileSync(path.join(ROOT, 'data', file), 'utf8'));
const isAgent = (id: string) => id.startsWith('agent_');
/** Member lists and counts are the club's own people: not the visitor, not its agent. */
const isMember = (id: string) => id !== GUEST && !isAgent(id);
const conversationOf = (message: SampleMessage) => message.channelId ?? message.conversationId ?? '';

export function buildGuestData(): GuestData {
  const sample = read('sample-clubs.json');
  const script = read('guest-script.json');

  const people: Record<string, PersonForReadDto> = {};
  for (const user of [sample.guest, ...sample.users]) {
    if (isAgent(user.id)) continue;
    people[user.id] = {
      id: user.id,
      displayName: user.displayName,
      avatarSeed: user.avatarSeed,
      presence: user.presence,
      ...(user.status && { status: { emoji: user.status.emoji, text: user.status.text } }),
    };
  }

  const joined = new Set<string>(
    sample.clubs
      .flatMap((club: { channels: { id: string; memberIds: string[] }[] }) => club.channels)
      .filter((channel: { memberIds: string[] }) => channel.memberIds.includes(GUEST))
      .map((channel: { id: string }) => channel.id),
  );
  const directMessages = sample.directMessages.filter(
    (dm: { participantIds: string[] }) => dm.participantIds.includes(GUEST) && !dm.participantIds.some(isAgent),
  );
  for (const dm of directMessages) joined.add(dm.id);

  const isShown = (message: SampleMessage) =>
    joined.has(conversationOf(message)) && !isAgent(message.authorId) && !message.body.includes('<@agent_');

  const toMessage = (message: SampleMessage): MessageForReadDto => ({
    id: message.id,
    conversationId: conversationOf(message),
    ...(message.parentId && { parentId: message.parentId }),
    authorId: message.authorId,
    body: message.body,
    createdAt: message.createdAt,
    ...(message.editedAt && { isEdited: true }),
    ...(message.attachments && {
      photos: message.attachments.map(({ url, width, height, alt }) => ({ url, width, height, alt })),
    }),
    ...(message.linkPreview && {
      linkPreview: {
        url: message.linkPreview.url,
        title: message.linkPreview.title,
        description: message.linkPreview.description,
        siteName: message.linkPreview.siteName,
        image: message.linkPreview.image,
      },
    }),
    ...(message.reactions?.length && {
      reactions: message.reactions.map(({ emoji, userIds }) => ({ emoji, personIds: userIds.filter((id) => !isAgent(id)) })),
    }),
  });

  const messages: MessageForReadDto[] = sample.messages.filter(isShown).map(toMessage);

  const readState = (id: string): ReadStateDto => {
    const lastReadAt = sample.readState.find(
      (state: { channelId?: string; conversationId?: string }) => (state.channelId ?? state.conversationId) === id,
    )?.lastReadAt;
    const unread = messages.filter(
      (message) =>
        message.conversationId === id &&
        message.authorId !== GUEST &&
        !message.parentId &&
        !!lastReadAt &&
        Date.parse(message.createdAt) > Date.parse(lastReadAt),
    );
    return {
      notify: 'all',
      lastReadAt,
      unread: unread.length,
      mentions: unread.filter((message) => message.body.includes(`<@${GUEST}>`)).length,
    };
  };

  const workspace: WorkspaceForReadDto = {
    meId: GUEST,
    people,
    clubs: sample.clubs.map((club: Record<string, any>) => {
      const channels = club.channels.filter((channel: { id: string }) => joined.has(channel.id));
      return {
        id: club.id,
        name: club.name,
        description: club.description,
        ownerId: club.ownerId,
        crest: club.crest,
        colorPair: club.colors.pair,
        memberIds: club.members.map((member: { userId: string }) => member.userId).filter(isMember),
        channels: channels.map((channel: Record<string, any>) => ({
          id: channel.id,
          name: channel.name,
          topic: channel.topic ?? '',
          isPrivate: channel.isPrivate,
          isMember: true,
          creatorId: channel.creatorId,
          memberIds: channel.memberIds.filter(isMember),
          ...readState(channel.id),
        })),
        directMessages: directMessages
          .filter((dm: { clubId: string }) => dm.clubId === club.id)
          .map((dm: { id: string; participantIds: string[] }) => ({
            id: dm.id,
            personId: dm.participantIds.find((id) => id !== GUEST),
            ...readState(dm.id),
          })),
        meetups: sample.meetups
          .filter((meetup: { channelId: string }) => channels.some((channel: { id: string }) => channel.id === meetup.channelId))
          .map(({ canceledReason, ...meetup }: Record<string, any>) => ({
            ...meetup,
            ...(canceledReason && { canceledReason }),
          })),
      };
    }),
  };

  const events = script.events.flatMap((item: Record<string, any>): GuestData['script'] => {
    const play = (event: ChatEvent) => [{ at: item.at, event }];
    if (isAgent(item.userId ?? '')) return [];
    switch (item.type) {
      case 'presence':
        return play({ type: 'presence', presence: { [item.userId]: item.presence } });
      case 'typing':
        return play({
          type: 'typing',
          conversationId: item.channelId,
          ...(item.parentId && { parentId: item.parentId }),
          personId: item.userId,
          seconds: item.seconds,
        });
      case 'message':
        return isShown(item.message)
          ? play({ type: 'message', message: toMessage({ ...item.message, createdAt: script.now ?? sample.now }) })
          : [];
      case 'reaction':
        return play({ type: 'reaction', messageId: item.messageId, emoji: item.emoji, personId: item.userId, isOn: true });
      case 'rsvp':
        return play({ type: 'rsvp', meetupId: item.meetupId, personId: item.userId, isGoing: item.going });
      default:
        return [];
    }
  });

  return {
    now: sample.now,
    start: { clubId: script.startClubId, conversationId: script.startChannelId },
    workspace,
    messages,
    script: events,
  };
}

if (process.argv[1] === import.meta.filename) {
  const data = buildGuestData();
  writeFileSync(path.join(ROOT, 'public/guest-data.json'), JSON.stringify(data));
  console.log(`public/guest-data.json: ${data.messages.length} messages, ${data.script.length} events`);
}
