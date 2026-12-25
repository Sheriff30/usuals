'use client';

import { useState } from 'react';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useChatSource } from '@contexts';
import { useAppTranslation, useToast } from '@hooks/shared';

import { applyChatEvent, chatKeys, mergeMessages } from '@api/handlers/chatEvents';
import { type ClubActions, PAGE_SIZE } from '@api/handlers/chatSource';

import type { MessageForCreateDto, MessageForReadDto, NotifyLevel } from '@app-types';

/** Shows the message at once, then confirms it or marks it as failed. Sending the same id again is a retry. */
export const useSendMessageMutation = (meId: string) => {
  const source = useChatSource();
  const queryClient = useQueryClient();

  const put = (message: MessageForReadDto) => applyChatEvent(queryClient, { type: 'message', message });
  const pending = (message: MessageForCreateDto, delivery: MessageForReadDto['delivery']) => {
    const key = message.parentId
      ? [chatKeys.messages, message.conversationId, message.parentId]
      : [chatKeys.messages, message.conversationId];
    const pendingMessage = { ...message, authorId: meId, createdAt: new Date().toISOString(), delivery };
    queryClient.setQueryData<MessageForReadDto[]>(key, (current = []) => mergeMessages(current, [pendingMessage]));
  };

  return useMutation({
    mutationKey: ['chat/send'],
    // Offline, fail and say so rather than wait silently.
    networkMode: 'always',
    mutationFn: (message: MessageForCreateDto) => source.sendMessage(message),
    onMutate: (message) => pending(message, 'sending'),
    onSuccess: put,
    onError: (_, message) => pending(message, 'failed'),
  });
};

/** Takes a message that never reached the server off the screen. */
export const useDiscardMessage = () => {
  const queryClient = useQueryClient();
  return ({ id }: MessageForReadDto) =>
    queryClient.setQueriesData<MessageForReadDto[]>({ queryKey: [chatKeys.messages] }, (current) =>
      current?.some((message) => message.id === id) ? current.filter((message) => message.id !== id) : current,
    );
};

/** My own reactions, RSVPs, notification levels and reading. Each shows at once, and is taken back if it fails. */
export const useMyActions = (meId: string) => {
  const source = useChatSource();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { t } = useAppTranslation('chat');

  const failed = () => toast({ title: t('actionFailed'), tone: 'danger' });

  return {
    react: (messageId: string, emoji: string, isOn: boolean) => {
      const show = (value: boolean) => applyChatEvent(queryClient, { type: 'reaction', messageId, emoji, personId: meId, isOn: value });
      show(isOn);
      source.setReaction(messageId, emoji, isOn).catch(() => {
        show(!isOn);
        failed();
      });
    },
    rsvp: (meetupId: string, isGoing: boolean) => {
      const show = (value: boolean) => applyChatEvent(queryClient, { type: 'rsvp', meetupId, personId: meId, isGoing: value });
      show(isGoing);
      source.setGoing(meetupId, isGoing).catch(() => {
        show(!isGoing);
        failed();
      });
    },
    notify: (conversationId: string, level: NotifyLevel, previous: NotifyLevel) => {
      applyChatEvent(queryClient, { type: 'notify', conversationId, level });
      source.setNotify(conversationId, level).catch(() => {
        applyChatEvent(queryClient, { type: 'notify', conversationId, level: previous });
        failed();
      });
    },
    markSeen: (conversationId: string, at: string) => {
      queryClient.setQueryData([chatKeys.reading], conversationId);
      applyChatEvent(queryClient, { type: 'seen', conversationId, at });
      // Not worth a message: the next time the newest message is seen, it is sent again.
      source.markRead(conversationId, at).catch(() => undefined);
    },
    stopReading: () => queryClient.setQueryData([chatKeys.reading], null),
  };
};

/** Reads the page before the oldest message on screen. */
export const useLoadOlder = (conversationId: string) => {
  const source = useChatSource();
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ['chat/older', conversationId],
    mutationFn: async (oldest: MessageForReadDto) => source.getMessages(conversationId, { kind: 'before', message: oldest }),
    onSuccess: (page) => {
      queryClient.setQueryData([chatKeys.older, conversationId], page.length === PAGE_SIZE);
      queryClient.setQueryData<MessageForReadDto[]>([chatKeys.messages, conversationId], (current = []) => mergeMessages(current, page));
    },
  });
};

/** Reads back to a message found by searching, so it opens with everything after it. */
export const useLoadSince = (conversationId: string) => {
  const source = useChatSource();
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ['chat/since', conversationId],
    mutationFn: (at: string) => source.getMessages(conversationId, { kind: 'since', at }),
    onSuccess: (page) => {
      queryClient.setQueryData([chatKeys.older, conversationId], true);
      queryClient.setQueryData<MessageForReadDto[]>([chatKeys.messages, conversationId], (current = []) => mergeMessages(current, page));
    },
  });
};

/** Runs something that changes clubs, channels or meet-ups, then reads them again. Null for a guest. */
export const useClubActions = () => {
  const { clubs } = useChatSource();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { t } = useAppTranslation('chat');

  const [isBusy, setIsBusy] = useState(false);

  /** Resolves with the result, or undefined after saying that it failed. */
  const run = async <T>(action: (clubs: ClubActions) => Promise<T>): Promise<{ value: T } | undefined> => {
    if (!clubs) return undefined;
    setIsBusy(true);
    try {
      const value = await action(clubs);
      await queryClient.invalidateQueries({ queryKey: [chatKeys.workspace] });
      return { value };
    } catch (error) {
      const isTaken = (error as { code?: string } | null)?.code === '23505';
      toast({ title: t(isTaken ? 'alreadyExists' : 'actionFailed'), tone: 'danger' });
      return undefined;
    } finally {
      setIsBusy(false);
    }
  };

  return { canManage: !!clubs, isBusy, run };
};
