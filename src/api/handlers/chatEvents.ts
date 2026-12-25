import type { QueryClient } from '@tanstack/react-query';

import type {
  ChatEvent,
  ClubForReadDto,
  ConnectionStatus,
  MessageForReadDto,
  ReactionDto,
  ReadStateDto,
  TypingDto,
  WorkspaceForReadDto,
} from '@app-types';

export const chatKeys = {
  workspace: 'chat/workspace',
  /** [messages, conversation id], and [messages, conversation id, parent id] for a thread. */
  messages: 'chat/messages',
  older: 'chat/older',
  typing: 'chat/typing',
  active: 'chat/active',
  reading: 'chat/reading',
  connection: 'chat/connection',
  photo: 'chat/photo',
  search: 'chat/search',
} as const;

const byTime = (a: MessageForReadDto, b: MessageForReadDto) =>
  a.createdAt === b.createdAt ? (a.id < b.id ? -1 : 1) : a.createdAt < b.createdAt ? -1 : 1;

/**
 * Joins two lists in time order. Where both hold a message, `incoming` wins, so nothing shows twice; what a bare
 * event doesn't carry (reactions, replies) is kept.
 */
export function mergeMessages(current: MessageForReadDto[], incoming: MessageForReadDto[]): MessageForReadDto[] {
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) {
    const known = byId.get(message.id);
    const kept = known && {
      ...(known.reactions && { reactions: known.reactions }),
      ...(known.thread && { thread: known.thread }),
      ...(known.linkPreview && { linkPreview: known.linkPreview }),
    };
    byId.set(message.id, { ...kept, ...message });
  }
  return [...byId.values()].sort(byTime);
}

/** Puts one person's reaction on or takes it off; a reaction nobody has left disappears. */
export function setReaction(reactions: ReactionDto[], emoji: string, personId: string, isOn: boolean): ReactionDto[] {
  const existing = reactions.find((reaction) => reaction.emoji === emoji);
  if (!existing) return isOn ? [...reactions, { emoji, personIds: [personId] }] : reactions;
  const others = existing.personIds.filter((id) => id !== personId);
  // Someone who is already there keeps their place.
  const personIds = !isOn ? others : others.length === existing.personIds.length ? [...others, personId] : existing.personIds;
  return reactions.flatMap((reaction) => (reaction !== existing ? [reaction] : personIds.length ? [{ emoji, personIds }] : []));
}

/** The parent, knowing about one more reply. The same reply twice counts once. */
export function addReply(parent: MessageForReadDto, reply: MessageForReadDto): MessageForReadDto {
  const { replyIds = [], personIds = [], lastAt = '' } = parent.thread ?? {};
  if (replyIds.includes(reply.id)) return parent;
  const author = reply.authorId;
  return {
    ...parent,
    thread: {
      replyIds: [...replyIds, reply.id],
      personIds: author && !personIds.includes(author) ? [...personIds, author] : personIds,
      lastAt: reply.createdAt > lastAt ? reply.createdAt : lastAt,
    },
  };
}

const updateItem = <T extends { id: string }>(items: T[], id: string, update: (item: T) => T): T[] =>
  items.some((item) => item.id === id) ? items.map((item) => (item.id === id ? update(item) : item)) : items;

const updateConversation = (
  workspace: WorkspaceForReadDto,
  id: string,
  update: <T extends ReadStateDto>(item: T) => T,
): WorkspaceForReadDto => ({
  ...workspace,
  clubs: workspace.clubs.map((club): ClubForReadDto => {
    const channels = updateItem(club.channels, id, update);
    const directMessages = updateItem(club.directMessages, id, update);
    return channels === club.channels && directMessages === club.directMessages ? club : { ...club, channels, directMessages };
  }),
});

/** What a conversation shows in the list, given what its reader asked to hear about. */
export function badgeOf({ unread, mentions, notify }: ReadStateDto): { unread: number; mentions: number } {
  if (notify === 'muted') return { unread: 0, mentions: 0 };
  return { unread: notify === 'mentions' ? 0 : unread, mentions };
}

/**
 * The one way in. Every event, from Supabase, from the guest script or from this person's own actions, changes what the
 * screen shows here and nowhere else.
 */
export function applyChatEvent(queryClient: QueryClient, event: ChatEvent): void {
  const setWorkspace = (update: (workspace: WorkspaceForReadDto) => WorkspaceForReadDto) =>
    queryClient.setQueryData<WorkspaceForReadDto>([chatKeys.workspace], (current) => current && update(current));
  const updateMessage = (id: string, update: (message: MessageForReadDto) => MessageForReadDto) =>
    queryClient.setQueriesData<MessageForReadDto[]>(
      { queryKey: [chatKeys.messages] },
      (current) => current && updateItem(current, id, update),
    );
  const active = queryClient.getQueryData<string>([chatKeys.active]);

  switch (event.type) {
    case 'message': {
      const { message } = event;
      const { conversationId, parentId, authorId, body } = message;
      const key = parentId ? [chatKeys.messages, conversationId, parentId] : [chatKeys.messages, conversationId];
      const main = queryClient.getQueryData<MessageForReadDto[]>([chatKeys.messages, conversationId]);
      const isKnown = parentId
        ? !!main?.find((item) => item.id === parentId)?.thread?.replyIds.includes(message.id)
        : !!main?.some((item) => item.id === message.id);

      queryClient.setQueryData<MessageForReadDto[]>(key, (current) => current && mergeMessages(current, [message]));
      if (parentId) updateMessage(parentId, (parent) => addReply(parent, message));
      queryClient.setQueryData<TypingDto[]>([chatKeys.typing], (current = []) =>
        current.filter(
          (typing) => typing.personId !== authorId || typing.conversationId !== conversationId || typing.parentId !== parentId,
        ),
      );

      const isReading = queryClient.getQueryData<string | null>([chatKeys.reading]) === conversationId;
      if (isKnown || isReading) return;
      setWorkspace((workspace) =>
        authorId === workspace.meId
          ? workspace
          : updateConversation(workspace, conversationId, (item) => ({
              ...item,
              // A reply stays in its thread, unless it asks for me.
              unread: item.unread + (parentId ? 0 : 1),
              mentions: item.mentions + (body.includes(`<@${workspace.meId}>`) ? 1 : 0),
            })),
      );
      return;
    }

    case 'preview':
      updateMessage(event.messageId, (message) => ({ ...message, linkPreview: event.preview }));
      return;

    case 'typing': {
      const { conversationId, parentId, personId, seconds } = event;
      const until = Date.now() + seconds * 1000;
      const same = (typing: TypingDto) =>
        typing.personId === personId && typing.conversationId === conversationId && typing.parentId === parentId;
      queryClient.setQueryData<TypingDto[]>([chatKeys.typing], (current = []) =>
        // Someone who keeps typing keeps their place in the line.
        current.some(same)
          ? current.map((typing) => (same(typing) ? { ...typing, until } : typing))
          : [...current, { conversationId, parentId, personId, until }],
      );
      setTimeout(
        () =>
          queryClient.setQueryData<TypingDto[]>([chatKeys.typing], (current = []) =>
            current.some((typing) => typing.until <= Date.now()) ? current.filter((typing) => typing.until > Date.now()) : current,
          ),
        seconds * 1000 + 20,
      );
      return;
    }

    case 'presence':
      setWorkspace((workspace) => {
        const people = { ...workspace.people };
        for (const [id, presence] of Object.entries(event.presence)) {
          if (people[id]) people[id] = { ...people[id], presence };
        }
        return { ...workspace, people };
      });
      return;

    case 'reaction':
      updateMessage(event.messageId, (message) => ({
        ...message,
        reactions: setReaction(message.reactions ?? [], event.emoji, event.personId, event.isOn),
      }));
      return;

    case 'rsvp':
      setWorkspace((workspace) => ({
        ...workspace,
        clubs: workspace.clubs.map((club) => ({
          ...club,
          meetups: updateItem(club.meetups, event.meetupId, (meetup) => {
            const others = meetup.goingIds.filter((id) => id !== event.personId);
            return { ...meetup, goingIds: event.isGoing ? [...others, event.personId] : others };
          }),
        })),
      }));
      return;

    case 'opened': {
      if (event.conversationId === active) return;
      const now = new Date().toISOString();
      queryClient.setQueryData([chatKeys.active], event.conversationId);
      queryClient.setQueryData([chatKeys.reading], null);
      if (!active) return;
      // The New line stays while the conversation is open, and is gone the next time if all of it was read.
      setWorkspace((workspace) => updateConversation(workspace, active, (item) => (item.unread ? item : { ...item, lastReadAt: now })));
      return;
    }

    case 'seen':
      setWorkspace((workspace) =>
        updateConversation(workspace, event.conversationId, (item) => ({
          ...item,
          unread: 0,
          mentions: 0,
          ...(event.conversationId !== active && { lastReadAt: event.at }),
        })),
      );
      return;

    case 'notify':
      setWorkspace((workspace) => updateConversation(workspace, event.conversationId, (item) => ({ ...item, notify: event.level })));
      return;

    case 'connection':
      queryClient.setQueryData<ConnectionStatus>([chatKeys.connection], event.status);
      return;

    case 'workspace':
      void queryClient.invalidateQueries({ queryKey: [chatKeys.workspace] });
      return;

    case 'resync':
      void queryClient.invalidateQueries({ queryKey: [chatKeys.messages, event.conversationId] });
      return;
  }
}
