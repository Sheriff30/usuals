import { type FC, useEffect, useRef } from 'react';

import { Button, Spinner } from '@components/ui';

import { Conditional } from '@components/utils';

import { useChatSource } from '@contexts';
import { useThreadQuery } from '@hooks/queries';
import { useAppTranslation } from '@hooks/shared';

import { X } from 'lucide-react';

import type { ClubForReadDto, PhotoDto, WorkspaceForReadDto } from '@app-types';

import { Composer } from '../composer';
import type { Conversation } from '../conversation';
import { type MessageHandlers, MessageItem } from '../message-item';
import { plainText } from '../messageText';
import { TypingLine } from '../typing-line';

type ThreadPanelProps = MessageHandlers & {
  parentId: string;
  /** A reply to bring into view. */
  targetId?: string;
  workspace: WorkspaceForReadDto;
  club: ClubForReadDto;
  conversation: Conversation;
  onSend: (body: string, photos: PhotoDto[], parentId: string) => void;
  onClose: () => void;
};

/** One message and its replies: a column on a wide screen, over the conversation on a smaller one. */
const ThreadPanel: FC<ThreadPanelProps> = ({ parentId, targetId, workspace, club, conversation, onSend, onClose, ...handlers }) => {
  const source = useChatSource();
  const { t } = useAppTranslation('chat');
  const { data: messages, isError, refetch } = useThreadQuery(conversation.id, parentId);

  const close = useRef<HTMLButtonElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const [parent, ...replies] = messages ?? [];
  const newestId = messages?.at(-1)?.id;
  const quote = parent
    ? plainText(parent.body, workspace, { person: t('messages.formerMember'), channel: t('messages.privateChannel') })
    : '';

  const handleTyping = () => source.sendTyping(conversation.id, parentId);
  const handleSend = (body: string, photos: PhotoDto[]) => onSend(body, photos, parentId);
  const handleReload = () => void refetch();

  useEffect(() => {
    close.current?.focus();
  }, []);

  useEffect(() => {
    const element = scroller.current;
    const target = targetId && element?.querySelector(`[data-message="${CSS.escape(targetId)}"]`);
    if (target) target.scrollIntoView({ block: 'center' });
    else element?.scrollTo({ top: element.scrollHeight });
  }, [newestId, targetId]);

  return (
    <aside
      data-slot="thread-panel"
      aria-label={t('thread.label', { text: quote.slice(0, 80) })}
      className="bg-canvas border-border elevation-lg wide:static wide:w-thread wide:shadow-none wide:shrink-0 tablet:w-thread absolute inset-y-0 end-0 z-20 flex w-full flex-col border-s"
    >
      <header className="border-border flex shrink-0 items-center gap-2 border-b py-2 ps-5 pe-2">
        <h2 className="type-display-md text-fg grow">{t('thread.title')}</h2>
        <button
          ref={close}
          type="button"
          aria-label={t('thread.close')}
          onClick={onClose}
          className="text-fg-muted hover:bg-hover focus-ring flex size-11 items-center justify-center rounded-md"
        >
          <X aria-hidden="true" className="size-5" strokeWidth={1.75} />
        </button>
      </header>

      <div ref={scroller} className="flex min-h-0 grow flex-col overflow-x-hidden overflow-y-auto px-5 pb-3">
        <Conditional.If condition={!messages && !isError}>
          <span className="flex justify-center py-8">
            <Spinner />
          </span>
        </Conditional.If>
        <Conditional.If condition={isError && !messages}>
          <div role="alert" className="type-sm text-fg-muted flex flex-col items-center gap-3 py-8">
            {t('messages.loadFailed')}
            <Button variant="outline" onClick={handleReload}>
              {t('tryAgain')}
            </Button>
          </div>
        </Conditional.If>

        <ul>
          {[parent, ...replies].filter(Boolean).map((message, index) => [
            <MessageItem
              key={message.id}
              message={message}
              workspace={workspace}
              colorPair={club.colorPair}
              place={conversation.title}
              isGrouped={false}
              isHighlighted={message.id === targetId}
              tabIndex={0}
              {...handlers}
              onOpenThread={undefined}
            />,
            <Conditional.If key={`${message.id}-count`} condition={index === 0 && replies.length > 0}>
              <li className="type-display-xs text-meta flex items-center gap-3 pt-4 pb-1">
                {t('thread.replies', { count: replies.length })}
                <span aria-hidden="true" className="bg-border h-px grow" />
              </li>
            </Conditional.If>,
          ])}
        </ul>
      </div>

      <div className="px-4 pb-4">
        <TypingLine conversationId={conversation.id} parentId={parentId} people={workspace.people} />
        <Composer
          workspace={workspace}
          club={club}
          conversation={conversation}
          label={t('thread.reply')}
          onSend={handleSend}
          onTyping={handleTyping}
        />
      </div>
    </aside>
  );
};

export default ThreadPanel;
