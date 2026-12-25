'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useChatSource } from '@contexts';

import { chatKeys, mergeMessages } from '@api/handlers/chatEvents';
import { PAGE_SIZE } from '@api/handlers/chatSource';

import type { ConnectionStatus, MessageForReadDto, PhotoDto, ReadStateDto, TypingDto, WorkspaceForReadDto } from '@app-types';

// Real-time events keep these up to date (applyChatEvent), so they never go stale by themselves.
const LIVE = { staleTime: Infinity, gcTime: Infinity } as const;

/** Signed addresses last an hour; ask again a little before. */
const PHOTO_FRESH_MS = 50 * 60_000;

export const useWorkspaceQuery = () => {
  const source = useChatSource();
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: [chatKeys.workspace],
    queryFn: async (): Promise<WorkspaceForReadDto> => {
      const fetched = await source.getWorkspace();
      const current = queryClient.getQueryData<WorkspaceForReadDto>([chatKeys.workspace]);
      if (!current) return fetched;

      // Presence arrives live, and the open conversation keeps its New line; the rest is as the server says.
      const active = queryClient.getQueryData<string>([chatKeys.active]);
      const reading = queryClient.getQueryData<string | null>([chatKeys.reading]);
      const before = current.clubs.flatMap((club) => [...club.channels, ...club.directMessages]).find((item) => item.id === active);
      const keep = <T extends ReadStateDto & { id: string }>(item: T): T => ({
        ...item,
        ...(item.id === active && before && { lastReadAt: before.lastReadAt }),
        ...(item.id === reading && { unread: 0, mentions: 0 }),
      });
      return {
        ...fetched,
        people: Object.fromEntries(
          Object.entries(fetched.people).map(([id, person]) => [
            id,
            { ...person, presence: current.people[id]?.presence ?? person.presence },
          ]),
        ),
        clubs: fetched.clubs.map((club) => ({
          ...club,
          channels: club.channels.map(keep),
          directMessages: club.directMessages.map(keep),
        })),
      };
    },
    ...LIVE,
  });
};

export const useMessagesQuery = (conversationId: string) => {
  const source = useChatSource();
  const queryClient = useQueryClient();
  const queryKey = [chatKeys.messages, conversationId];
  return useQuery({
    queryKey,
    queryFn: async () => {
      const oldest = queryClient.getQueryData<MessageForReadDto[]>(queryKey)?.find((message) => !message.delivery);
      const fetched = await source.getMessages(
        conversationId,
        // Again after a drop: everything from the oldest message on screen, so there is no gap.
        oldest ? { kind: 'since', at: oldest.createdAt } : { kind: 'latest' },
      );
      if (!oldest) queryClient.setQueryData([chatKeys.older, conversationId], fetched.length === PAGE_SIZE);
      // Read after the fetch: a message that arrived (or is still being sent) meanwhile stays.
      return mergeMessages(queryClient.getQueryData<MessageForReadDto[]>(queryKey) ?? [], fetched);
    },
    ...LIVE,
  });
};

/** Whether there are messages before the ones on screen. */
export const useHasOlderQuery = (conversationId: string) =>
  useQuery({
    queryKey: [chatKeys.older, conversationId],
    queryFn: () => false,
    initialData: false,
    ...LIVE,
  });

export const useThreadQuery = (conversationId: string, parentId: string, enabled = true) => {
  const source = useChatSource();
  const queryClient = useQueryClient();
  const queryKey = [chatKeys.messages, conversationId, parentId];
  return useQuery({
    queryKey,
    queryFn: async () => {
      const fetched = await source.getThread(conversationId, parentId);
      return mergeMessages(queryClient.getQueryData<MessageForReadDto[]>(queryKey) ?? [], fetched);
    },
    enabled: enabled && !!parentId,
    ...LIVE,
  });
};

export const useTypingQuery = (conversationId: string, parentId?: string) =>
  useQuery({
    queryKey: [chatKeys.typing],
    queryFn: (): TypingDto[] => [],
    initialData: [],
    select: (typing: TypingDto[]) => typing.filter((item) => item.conversationId === conversationId && item.parentId === parentId),
    ...LIVE,
  });

export const useConnectionQuery = () =>
  useQuery({
    queryKey: [chatKeys.connection],
    queryFn: (): ConnectionStatus => 'online',
    initialData: 'online' as ConnectionStatus,
    ...LIVE,
  });

export const useSearchQuery = (clubId: string, terms: string) => {
  const source = useChatSource();
  return useQuery({
    queryKey: [chatKeys.search, clubId, terms],
    queryFn: () => source.search(clubId, terms),
    enabled: terms.length > 1,
    // The last results stay until the next ones are in, so the list doesn't blink with every letter.
    placeholderData: (previous) => previous,
  });
};

export const usePhotoUrlQuery = ({ path, url }: PhotoDto) => {
  const source = useChatSource();
  return useQuery({
    queryKey: [chatKeys.photo, path],
    queryFn: () => source.getPhotoUrl(path ?? ''),
    enabled: !!path,
    staleTime: PHOTO_FRESH_MS,
    gcTime: PHOTO_FRESH_MS,
    refetchInterval: PHOTO_FRESH_MS,
    ...(url && { initialData: url }),
  });
};
