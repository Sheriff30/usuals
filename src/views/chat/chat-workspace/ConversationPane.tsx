import { type FC, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { Button, Skeleton } from '@components/ui';

import { Conditional } from '@components/utils';

import { useChatSource } from '@contexts';
import { useClubActions, useDiscardMessage, useLoadOlder, useLoadSince, useMyActions, useSendMessageMutation } from '@hooks/mutations';
import { useHasOlderQuery, useMessagesQuery, useThreadQuery } from '@hooks/queries';
import { useAppTranslation } from '@hooks/shared';

import { cn } from '@utils';
import { badgeOf } from '@api/handlers/chatEvents';

import { Search } from 'lucide-react';

import type { ClubForReadDto, MessageForReadDto, PhotoDto, WorkspaceForReadDto } from '@app-types';

import { ChannelHeader } from '../channel-header';
import { ChannelMenu } from '../channel-menu';
import { Composer } from '../composer';
import type { Conversation } from '../conversation';
import { LiveAnnouncer } from '../live-announcer';
import { EmptyMeetupRow, MeetupRow } from '../meetup-row';
import { MembersPanel } from '../members-panel';
import { MessageList } from '../message-list';
import { ThreadPanel } from '../thread-panel';
import { TypingLine } from '../typing-line';

type ConversationPaneProps = {
  workspace: WorkspaceForReadDto;
  club: ClubForReadDto;
  conversation: Conversation;
  basePath: string;
  onOpenList: () => void;
  onSearch: () => void;
};

const COLUMN = 'tablet:px-6 desktop:px-8 px-4';

/** Finds an older message that search led to, and reads back to it. */
const useTarget = (conversationId: string, targetId: string | null, messages: MessageForReadDto[] | undefined) => {
  const { data: found } = useThreadQuery(conversationId, targetId ?? '', !!targetId);
  const { mutate: loadSince } = useLoadSince(conversationId);

  const at = found?.find((message) => message.id === targetId)?.createdAt;
  const isMissing = !!at && !!messages && !messages.some((message) => message.id === targetId);

  useEffect(() => {
    if (isMissing && at) loadSince(at);
  }, [isMissing, at, loadSince]);
};

const ConversationPane: FC<ConversationPaneProps> = ({ workspace, club, conversation, basePath, onOpenList, onSearch }) => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const source = useChatSource();
  const { t } = useAppTranslation('chat');

  const { id, meetup } = conversation;
  const { meId } = workspace;
  const threadId = params.get('thread');
  const targetId = params.get('message');

  const messages = useMessagesQuery(id);
  const { data: hasOlder } = useHasOlderQuery(id);
  const older = useLoadOlder(id);
  const { mutate: send } = useSendMessageMutation(meId);
  const discard = useDiscardMessage();
  const { react, rsvp, markSeen, stopReading } = useMyActions(meId);
  const { canManage, run } = useClubActions();

  useTarget(id, threadId ?? targetId, messages.data);

  const listHref = `${basePath}/${club.id}`;
  const unreadElsewhere = [...club.channels, ...club.directMessages]
    .filter((item) => item.id !== id)
    .reduce((total, item) => total + (badgeOf(item).unread || badgeOf(item).mentions), 0);
  const people = conversation.memberIds.flatMap((personId) => workspace.people[personId] ?? []);

  const handleSend = (body: string, photos: PhotoDto[], parentId?: string) =>
    send({
      id: crypto.randomUUID(),
      conversationId: id,
      body,
      ...(photos.length && { photos }),
      ...(parentId && { parentId }),
    });
  const handleSendMain = (body: string, photos: PhotoDto[]) => handleSend(body, photos);
  const handleRetry = ({ id: messageId, conversationId, parentId, body, photos }: MessageForReadDto) =>
    send({ id: messageId, conversationId, parentId, body, photos });
  const handleTyping = () => source.sendTyping(id);
  const handleRsvp = (isGoing: boolean) => meetup && rsvp(meetup.id, isGoing);
  const handleReload = () => void messages.refetch();
  const handleLoadOlder = () => {
    const oldest = messages.data?.[0];
    if (oldest && !older.isPending) older.mutate(oldest);
  };
  const handleOpenThread = (messageId: string) => setParams({ thread: messageId });
  const handleCloseThread = () => {
    setParams({}, { replace: true });
    // Back to where the thread was opened from.
    requestAnimationFrame(() => {
      const closed = CSS.escape(threadId ?? '');
      document.querySelector<HTMLElement>(`[data-thread="${closed}"], [data-message="${closed}"]`)?.focus();
    });
  };
  const handleMessage = async (personId: string) => {
    const started = await run((clubs) => clubs.startDirectMessage(club.id, personId));
    if (started) void navigate(`${listHref}/${started.value}`);
  };

  const handlers = { onReact: react, onRetry: handleRetry, onDiscard: discard, onOpenThread: handleOpenThread };
  const meetupRow = meetup && (
    <MeetupRow meetup={meetup} workspace={workspace} colorPair={club.colorPair} canPlan={canManage} onRsvp={handleRsvp} />
  );
  const history = messages.data && (
    <>
      <MessageList
        key={`${id}-list`}
        messages={messages.data}
        conversation={conversation}
        workspace={workspace}
        colorPair={club.colorPair}
        targetId={(threadId ? undefined : targetId) ?? undefined}
        hasOlder={hasOlder}
        isLoadingOlder={older.isPending}
        onLoadOlder={handleLoadOlder}
        onSeen={(at) => markSeen(id, at)}
        onUnseen={stopReading}
        {...handlers}
      />
      <LiveAnnouncer key={`${id}-live`} messages={messages.data} workspace={workspace} />
    </>
  );
  const thread = threadId && (
    <ThreadPanel
      key={threadId}
      parentId={threadId}
      targetId={targetId ?? undefined}
      workspace={workspace}
      club={club}
      conversation={conversation}
      onSend={handleSend}
      onClose={handleCloseThread}
      {...handlers}
    />
  );

  return (
    <div className="relative flex min-w-0 grow">
      <main className="bg-canvas flex h-full min-w-0 grow flex-col">
        <div className="border-border tablet:border-b shrink-0">
          <ChannelHeader
            conversation={conversation}
            unreadElsewhere={unreadElsewhere}
            listHref={listHref}
            onOpenList={onOpenList}
            actions={
              <>
                <button
                  type="button"
                  aria-label={t('search.label', { club: club.name })}
                  title={t('search.title')}
                  onClick={onSearch}
                  className="text-fg-muted max-tablet:text-on-club max-tablet:size-11 hover:bg-hover max-tablet:hover:bg-club-active focus-ring flex size-9 cursor-pointer items-center justify-center rounded-md"
                >
                  <Search aria-hidden="true" className="size-5" strokeWidth={1.75} />
                </button>
                <MembersPanel people={people} meId={meId} colorPair={club.colorPair} onMessage={canManage ? handleMessage : undefined} />
                <ChannelMenu workspace={workspace} club={club} conversation={conversation} basePath={basePath} />
              </>
            }
          />
          {meetupRow}
          <Conditional.If condition={!meetup && !conversation.person && canManage}>
            <EmptyMeetupRow channelId={id} colorPair={club.colorPair} />
          </Conditional.If>
        </div>

        {history}

        <Conditional.If condition={messages.isPending}>
          <div role="status" className={cn(COLUMN, 'flex grow flex-col justify-end gap-6 pb-6')}>
            <span className="sr-only">{t('messages.loading')}</span>
            <Skeleton size="lg" className="w-2/3" />
            <Skeleton size="lg" className="w-1/2" />
            <Skeleton size="lg" className="w-3/5" />
          </div>
        </Conditional.If>

        <Conditional.If condition={messages.isError && !messages.data}>
          <div role="alert" className="type-sm text-fg-muted flex grow flex-col items-center justify-center gap-4 p-6 text-center">
            {t('messages.loadFailed')}
            <Button variant="outline" onClick={handleReload}>
              {t('tryAgain')}
            </Button>
          </div>
        </Conditional.If>

        <div className={cn(COLUMN, 'tablet:pb-5 pb-3')}>
          <TypingLine conversationId={id} people={workspace.people} />
          <Composer
            key={id}
            workspace={workspace}
            club={club}
            conversation={conversation}
            label={t('composer.label', { name: conversation.title })}
            onSend={handleSendMain}
            onTyping={handleTyping}
          />
        </div>
      </main>

      {thread}
    </div>
  );
};

export default ConversationPane;
