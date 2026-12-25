import { type ComponentProps, type FC, type KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { Spinner } from '@components/ui';

import { Conditional } from '@components/utils';

import { DATE_FORMATS, useAppTranslation, useDate, useNow } from '@hooks/shared';

import { cn } from '@utils';

import { ArrowDown } from 'lucide-react';

import type { ColorPair, MessageForReadDto, WorkspaceForReadDto } from '@app-types';

import type { Conversation } from '../conversation';
import { type MessageHandlers, MessageItem } from '../message-item';
import { toRows } from '../messageText';

type MessageListProps = Omit<ComponentProps<'div'>, 'children'> &
  MessageHandlers & {
    messages: MessageForReadDto[];
    conversation: Conversation;
    workspace: WorkspaceForReadDto;
    colorPair: ColorPair;
    /** A message to bring into view, once it is loaded. */
    targetId?: string;
    hasOlder: boolean;
    isLoadingOlder: boolean;
    onLoadOlder: () => void;
    /** The newest message is on screen, and someone is looking. */
    onSeen: (at: string) => void;
    onUnseen: () => void;
  };

/** This close to the end counts as reading the newest message. */
const END_PX = 80;
/** This close to the start, the page before is read. */
const START_PX = 600;
const LINE_GAP_PX = 16;
const DAY_MS = 86_400_000;

/** Mount one per conversation (`key`), so it opens where the reader left off. */
const MessageList: FC<MessageListProps> = ({
  messages,
  conversation,
  workspace,
  colorPair,
  targetId,
  hasOlder,
  isLoadingOlder,
  onLoadOlder,
  onSeen,
  onUnseen,
  onReact,
  onRetry,
  onDiscard,
  onOpenThread,
  className,
  ...props
}) => {
  const { t } = useAppTranslation('chat');
  const { toDate } = useDate();
  const now = useNow();

  const scroller = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const newLine = useRef<HTMLLIElement>(null);
  const atEnd = useRef(true);
  /** Where the oldest message stood before a page was added above it. */
  const anchor = useRef<{ id: string; top: number } | null>(null);
  const shownTarget = useRef<string | undefined>(undefined);
  const callbacks = useRef({ onSeen, onUnseen });

  const [isAtEnd, setIsAtEnd] = useState(true);
  /** The newest message when the reader last was at the end. */
  const [seenId, setSeenId] = useState<string | undefined>(messages.at(-1)?.id);
  const [focusedId, setFocusedId] = useState<string | null>(null);

  /**
   * Where "new" begins: what was unread on opening, then whatever arrives while the reader is away or further up. A
   * message that arrives while they are looking at the end is not new to them.
   */
  const [newFrom, setNewFrom] = useState(() =>
    toRows(messages, workspace.meId, conversation.lastReadAt).some((row) => row.startsNew) ? conversation.lastReadAt : undefined,
  );

  const newest = messages.at(-1);
  const newestId = newest?.id;
  const oldestId = messages[0]?.id;
  const rows = toRows(messages, workspace.meId, newFrom);
  const tabStopId = messages.some((message) => message.id === focusedId) ? focusedId : newestId;
  const isTargetLoaded = !!targetId && messages.some((message) => message.id === targetId);

  const dayLabel = (createdAt: string) => {
    const parts = [DATE_FORMATS.SHORT_DAY, DATE_FORMATS.DAY_OF_MONTH, DATE_FORMATS.SHORT_MONTH];
    const date = parts.map((part) => toDate(createdAt, part)).join(' ');
    const day = new Date(createdAt).toDateString();
    if (day === now.toDateString()) return `${t('messages.today')} · ${date}`;
    if (day === new Date(now.getTime() - DAY_MS).toDateString()) return `${t('messages.yesterday')} · ${date}`;
    return date;
  };

  const topOf = (id: string) => list.current?.querySelector<HTMLElement>(`[data-message="${CSS.escape(id)}"]`)?.getBoundingClientRect().top;

  const scrollToEnd = () => scroller.current?.scrollTo({ top: scroller.current.scrollHeight });

  const handleScroll = () => {
    const element = scroller.current;
    if (!element) return;
    const next = element.scrollHeight - element.scrollTop - element.clientHeight < END_PX;
    atEnd.current = next;
    setIsAtEnd(next);
    if (next) setSeenId(newestId);
    else if (isAtEnd) setNewFrom((from) => from ?? newest?.createdAt);
    if (hasOlder && !isLoadingOlder && oldestId && element.scrollTop < START_PX) {
      anchor.current = { id: oldestId, top: topOf(oldestId) ?? 0 };
      onLoadOlder();
    }
  };

  // One Tab stop for the whole list; the arrows move between messages.
  const handleKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const items = [...(list.current?.querySelectorAll<HTMLElement>('[data-slot=message]') ?? [])];
    const current = items.indexOf(event.target as HTMLElement);
    if (current < 0) return;
    const target = { ArrowUp: current - 1, ArrowDown: current + 1, Home: 0, End: items.length - 1 }[event.key];
    if (target === undefined || !items[target]) return;
    event.preventDefault();
    items[target].focus();
  };

  useEffect(() => {
    callbacks.current = { onSeen, onUnseen };
  });

  // Opening lands on the newest message, unless that would skip past the first new one.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    scrollToEnd();
    const line = newLine.current?.getBoundingClientRect().top;
    const top = element.getBoundingClientRect().top;
    if (line === undefined || line >= top) return;
    element.scrollTop += line - top - LINE_GAP_PX;
    atEnd.current = false;
  }, []);

  // A page added above doesn't move what is being read.
  useLayoutEffect(() => {
    const held = anchor.current;
    if (!held || held.id === oldestId || !scroller.current) return;
    anchor.current = null;
    const top = topOf(held.id);
    if (top !== undefined) scroller.current.scrollTop += top - held.top;
  }, [oldestId]);

  // A reader at the end stays there; a reader further up is not moved, except by their own message.
  useLayoutEffect(() => {
    if (atEnd.current || newest?.delivery === 'sending') scrollToEnd();
  }, [newestId, newest?.delivery]);

  useLayoutEffect(() => {
    if (!isTargetLoaded || !targetId || shownTarget.current === targetId) return;
    shownTarget.current = targetId;
    const element = list.current?.querySelector<HTMLElement>(`[data-message="${CSS.escape(targetId)}"]`);
    atEnd.current = false;
    element?.scrollIntoView({ block: 'center' });
    element?.focus({ preventScroll: true });
  }, [isTargetLoaded, targetId]);

  // The composer growing or a photo's space appearing must not hide the newest message.
  useEffect(() => {
    const element = scroller.current;
    if (!element || !list.current) return;
    const observer = new ResizeObserver(() => {
      if (atEnd.current) scrollToEnd();
    });
    observer.observe(element);
    observer.observe(list.current);
    return () => observer.disconnect();
  }, []);

  // Read means: at the end, with this tab in front.
  const newestAt = newest?.delivery ? undefined : newest?.createdAt;
  useEffect(() => {
    const check = () => {
      if (isAtEnd && !document.hidden && newestAt) callbacks.current.onSeen(newestAt);
      else callbacks.current.onUnseen();
    };
    const handleVisibility = () => {
      check();
      if (document.hidden && isAtEnd) setNewFrom(newestAt);
    };
    check();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      callbacks.current.onUnseen();
    };
  }, [isAtEnd, newestAt]);

  return (
    <div className={cn('relative flex min-h-0 grow flex-col', className)} {...props}>
      <div
        ref={scroller}
        onScroll={handleScroll}
        className="tablet:px-6 desktop:px-8 flex min-h-0 grow flex-col overflow-x-hidden overflow-y-auto px-4 pb-3 [overflow-anchor:none]"
      >
        <Conditional.If condition={isLoadingOlder}>
          <span className="flex justify-center py-3">
            <Spinner />
          </span>
        </Conditional.If>

        <ul
          ref={list}
          aria-label={t('messages.label', { name: conversation.title })}
          onKeyDown={handleKeyDown}
          className="mt-auto flex flex-col pt-6"
        >
          <Conditional.If condition={!hasOlder}>
            <li className="flex flex-col gap-1 pb-3">
              <p className="type-display-md text-fg">{t('messages.start', { name: conversation.title })}</p>
              <p className="type-sm text-fg-muted">{t('messages.startHint')}</p>
            </li>
          </Conditional.If>

          {rows.map(({ message, startsDay, startsNew, isGrouped }) => [
            <Conditional.If key={`${message.id}-day`} condition={startsDay}>
              <li className="type-display-xs text-meta flex items-center gap-4 pt-5 pb-1">
                <span aria-hidden="true" className="bg-border h-px grow" />
                {dayLabel(message.createdAt)}
                <span aria-hidden="true" className="bg-border h-px grow" />
              </li>
            </Conditional.If>,
            <Conditional.If key={`${message.id}-new`} condition={startsNew}>
              <li ref={newLine} className="flex items-center gap-2.5 pt-4">
                <span aria-hidden="true" className="bg-club-accent h-0.5 grow" />
                <span className="bg-club-accent text-on-club-accent type-display-2xs rounded-sm px-1.5 py-1">{t('messages.new')}</span>
              </li>
            </Conditional.If>,
            <MessageItem
              key={message.id}
              message={message}
              workspace={workspace}
              colorPair={colorPair}
              place={conversation.title}
              isGrouped={isGrouped}
              isHighlighted={message.id === targetId}
              tabIndex={message.id === tabStopId ? 0 : -1}
              onFocus={() => setFocusedId(message.id)}
              onReact={onReact}
              onRetry={onRetry}
              onDiscard={onDiscard}
              onOpenThread={onOpenThread}
              className="max-w-log"
            />,
          ])}
        </ul>
      </div>

      <Conditional.If condition={!isAtEnd}>
        <button
          type="button"
          onClick={scrollToEnd}
          className={cn(
            'focus-ring elevation-md type-sm-strong absolute start-1/2 bottom-3 flex h-8.5 -translate-x-1/2 cursor-pointer items-center gap-2 rounded-full px-4 rtl:translate-x-1/2',
            seenId === newestId ? 'bg-accent text-accent-fg' : 'bg-club-accent text-on-club-accent',
          )}
        >
          <ArrowDown aria-hidden="true" className="size-4" strokeWidth={2.25} />
          {t(seenId === newestId ? 'messages.latest' : 'messages.jumpNew')}
        </button>
      </Conditional.If>
    </div>
  );
};

export default MessageList;
