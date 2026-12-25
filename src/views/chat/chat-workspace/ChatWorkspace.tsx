import { type FC, type ReactNode, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';

import * as Dialog from '@radix-ui/react-dialog';
import { useQueryClient } from '@tanstack/react-query';

import { Button, Spinner } from '@components/ui';

import { Toaster } from '@components/shared';
import { Conditional } from '@components/utils';

import { KitLink, useChatSource } from '@contexts';
import { useWorkspaceQuery } from '@hooks/queries';
import { useAppTranslation, useNotifications, useToast } from '@hooks/shared';

import { cn } from '@utils';
import { applyChatEvent, chatKeys } from '@api/handlers/chatEvents';
import { FULL_ROUTES_PATH } from '@routes';

import { UsualsMark } from '@assets/icons';

import type { MessageForReadDto, WorkspaceForReadDto } from '@app-types';

import { ChannelList } from '../channel-list';
import { ClubDialog } from '../club-dialog';
import { ClubSwitcher } from '../club-switcher';
import { ConnectionBar } from '../connection-bar';
import { findConversation } from '../conversation';
import { plainText } from '../messageText';
import { SearchDialog } from '../search-dialog';
import ConversationPane from './ConversationPane';

type ChatWorkspaceProps = {
  /** The path before `/:clubId/:conversationId`. */
  basePath: string;
  banner?: ReactNode;
  onSignOut?: () => void;
};

const Centered: FC<{ children: ReactNode }> = ({ children }) => (
  <main data-club="neutral" className="bg-canvas text-fg flex h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
    {children}
  </main>
);

/** Starts and stops the live events with the screen, and tells someone looking elsewhere about the ones meant for them. */
const useLiveEvents = (workspace: WorkspaceForReadDto | undefined, basePath: string) => {
  const navigate = useNavigate();
  const source = useChatSource();
  const queryClient = useQueryClient();
  const { t } = useAppTranslation('chat');
  const { show } = useNotifications();

  // Which channels I am in and who is in them decide what to listen to; the rest of the workspace changes all the time.
  const topics =
    workspace &&
    JSON.stringify([
      workspace.meId,
      workspace.clubs.map((club) => [
        club.id,
        club.memberIds,
        club.channels.filter((channel) => channel.isMember).map((channel) => [channel.id, channel.memberIds]),
        club.directMessages.map((direct) => direct.id),
      ]),
    ]);

  const notify = (message: MessageForReadDto) => {
    const current = queryClient.getQueryData<WorkspaceForReadDto>([chatKeys.workspace]);
    const club = current?.clubs.find((item) =>
      [...item.channels, ...item.directMessages].some((place) => place.id === message.conversationId),
    );
    const conversation = current && club && findConversation(current, club, message.conversationId);
    if (!conversation || message.authorId === current.meId || conversation.notify === 'muted') return;
    // Direct messages and mentions interrupt; the rest waits to be read.
    if (!conversation.person && !message.body.includes(`<@${current.meId}>`)) return;
    const names = { person: t('messages.formerMember'), channel: t('messages.privateChannel') };
    const author = current.people[message.authorId ?? '']?.displayName ?? names.person;
    show(
      conversation.person ? author : `${author} · ${conversation.title}`,
      plainText(message.body, current, names) || t('photo.one'),
      () => {
        const thread = message.parentId ? `?thread=${message.parentId}` : '';
        void navigate(`${basePath}/${club.id}/${conversation.id}${thread}`);
      },
    );
  };
  const latest = useRef(notify);

  useEffect(() => {
    latest.current = notify;
  });

  useEffect(() => {
    if (!topics || !workspace) return;
    return source.connect(workspace, (event) => {
      applyChatEvent(queryClient, event);
      if (event.type === 'message') latest.current(event.message);
    });
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- reconnect only when the topics change
  }, [source, queryClient, topics]);
};

/** Says so when a meet-up this person is going to is canceled, even from a muted channel. */
const useCanceledMeetups = (workspace: WorkspaceForReadDto | undefined) => {
  const { t } = useAppTranslation('chat');
  const { toast } = useToast();
  const { show } = useNotifications();

  const known = useRef<Map<string, boolean> | null>(null);

  useEffect(() => {
    if (!workspace) return;
    const meetups = workspace.clubs.flatMap((club) => club.meetups);
    for (const meetup of meetups) {
      const wasOn = known.current?.get(meetup.id) === false;
      if (!wasOn || !meetup.canceledReason || !meetup.goingIds.includes(workspace.meId)) continue;
      if (meetup.organizerId === workspace.meId) continue;
      const title = t('meetup.canceledNotice', { title: meetup.title });
      toast({ title, description: meetup.canceledReason, tone: 'warning', autoClose: false });
      show(title, meetup.canceledReason, () => undefined);
    }
    known.current = new Map(meetups.map((meetup) => [meetup.id, !!meetup.canceledReason]));
  }, [workspace, t, toast, show]);
};

/**
 * The whole chat: clubs, channels and one conversation. On a phone it is one screen at a time, and the address says
 * which: with a conversation in it, that conversation; without, the list.
 */
const ChatWorkspace: FC<ChatWorkspaceProps> = ({ basePath, banner, onSignOut }) => {
  const { clubId, conversationId } = useParams();
  const { t } = useAppTranslation('chat');
  const source = useChatSource();
  const queryClient = useQueryClient();
  const { data: workspace, isError, refetch } = useWorkspaceQuery();

  /** The conversation the list was opened over: choosing another one closes it. */
  const [listOver, setListOver] = useState<string | null>(null);

  const [isSearching, setIsSearching] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  useLiveEvents(workspace, basePath);
  useCanceledMeetups(workspace);

  const club = workspace?.clubs.find((item) => item.id === clubId) ?? workspace?.clubs[0];
  const conversation =
    workspace && club
      ? (findConversation(workspace, club, conversationId ?? '') ??
        findConversation(workspace, club, club.channels.find((channel) => channel.isMember)?.id ?? ''))
      : undefined;
  const openId = conversation?.id;

  const handleReload = () => void refetch();
  const handleSearch = () => setIsSearching(true);
  const handleCreate = () => setIsCreating(true);
  const isListOpen = !!openId && listOver === openId;
  const handleListChange = (isOpen: boolean) => setListOver(isOpen && openId ? openId : null);
  const handleOpenList = () => handleListChange(true);

  useEffect(() => {
    if (openId) applyChatEvent(queryClient, { type: 'opened', conversationId: openId });
  }, [openId, queryClient]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
      event.preventDefault();
      setIsSearching(true);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (isError && !workspace) {
    return (
      <Centered>
        <p role="alert" className="type-base">
          {t('loadFailed')}
        </p>
        <Button onClick={handleReload}>{t('tryAgain')}</Button>
      </Centered>
    );
  }

  if (!workspace) {
    return (
      <Centered>
        <Spinner size="lg" />
        <span role="status" className="sr-only">
          {t('loading')}
        </span>
      </Centered>
    );
  }

  if (!club) {
    return (
      <Centered>
        <UsualsMark className="size-12" />
        <h1 className="type-display-lg">{t('club.none')}</h1>
        <p className="type-base text-fg-muted max-w-sm">{t('club.noneHint')}</p>
        <Button tone="accent" size="lg" onClick={handleCreate}>
          {t('clubForm.title')}
        </Button>
        <ClubDialog open={isCreating} onOpenChange={setIsCreating} basePath={basePath} />
        <Toaster />
        <KitLink href={FULL_ROUTES_PATH.GUEST.INDEX} className="focus-ring type-sm-strong rounded-sm underline underline-offset-4">
          {t('guest.label')}
        </KitLink>
        <Conditional.If condition={!!onSignOut}>
          <Button variant="outline" onClick={onSignOut}>
            {t('list.signOut')}
          </Button>
        </Conditional.If>
      </Centered>
    );
  }

  const list = { workspace, club, basePath, onSignOut, onSearch: handleSearch };
  const pane = conversation && (
    <ConversationPane
      workspace={workspace}
      club={club}
      conversation={conversation}
      basePath={basePath}
      onOpenList={handleOpenList}
      onSearch={handleSearch}
    />
  );

  return (
    <div data-club={club.colorPair} className="bg-canvas text-fg flex h-dvh flex-col overflow-hidden">
      {banner}
      <ConnectionBar />

      <div className="tablet:flex-row flex min-h-0 grow flex-col">
        <ClubSwitcher
          clubs={workspace.clubs}
          currentId={club.id}
          basePath={basePath}
          canCreate={!!source.clubs}
          className={cn(!!conversationId && 'max-tablet:hidden')}
        />

        <ChannelList
          {...list}
          currentId={openId}
          className={cn(
            'desktop:flex desktop:w-rail tablet:hidden desktop:shrink-0 max-tablet:grow',
            !!conversationId && 'max-tablet:hidden',
          )}
        />

        <Dialog.Root open={isListOpen} onOpenChange={handleListChange}>
          <Dialog.Portal>
            <Dialog.Overlay data-club={club.colorPair} className="bg-overlay desktop:hidden fixed inset-0 z-40" />
            <Dialog.Content
              data-club={club.colorPair}
              aria-describedby={undefined}
              className="desktop:hidden elevation-lg fixed inset-y-0 start-0 z-50 flex outline-none"
            >
              <Dialog.Title className="sr-only">{t('list.label')}</Dialog.Title>
              <ChannelList {...list} currentId={openId} className="w-rail" />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>

        <div className={cn('flex min-h-0 min-w-0 grow', !conversationId && 'max-tablet:hidden')}>{pane}</div>
      </div>

      <SearchDialog open={isSearching} onOpenChange={setIsSearching} workspace={workspace} club={club} basePath={basePath} />
      <Toaster />
    </div>
  );
};

export default ChatWorkspace;
