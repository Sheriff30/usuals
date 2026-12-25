import { type ComponentProps, type FC, type PointerEvent, useRef, useState } from 'react';

import { Conditional } from '@components/utils';

import { TIME_FORMATS, useAppTranslation, useDate } from '@hooks/shared';

import { cn } from '@utils';

import { CircleAlert, SmilePlus } from 'lucide-react';

import type { ColorPair, MessageForReadDto, WorkspaceForReadDto } from '@app-types';

import { emojiName } from '../emoji';
import { EmojiPicker } from '../emoji-picker';
import { MessageActions } from '../message-actions';
import { MessageBody } from '../message-body';
import { plainText } from '../messageText';
import { ChatPhoto } from '../photo';
import { UserAvatar } from '../user-avatar';

export type MessageHandlers = {
  onReact: (messageId: string, emoji: string, isOn: boolean) => void;
  onRetry: (message: MessageForReadDto) => void;
  onDiscard: (message: MessageForReadDto) => void;
  onOpenThread?: (messageId: string) => void;
};

type MessageItemProps = Omit<ComponentProps<'li'>, 'children'> &
  MessageHandlers & {
    message: MessageForReadDto;
    workspace: WorkspaceForReadDto;
    colorPair: ColorPair;
    /** Where it was said, for a photo without a description. */
    place: string;
    isGrouped: boolean;
    isHighlighted?: boolean;
  };

const HOLD_MS = 450;
const HOLD_SLOP_PX = 8;
const FACES = 3;
const TEXT_BUTTON = 'focus-ring text-fg inline-flex min-h-6 cursor-pointer items-center rounded-sm underline underline-offset-2';

const MessageItem: FC<MessageItemProps> = ({
  message,
  workspace,
  colorPair,
  place,
  isGrouped,
  isHighlighted = false,
  onReact,
  onRetry,
  onDiscard,
  onOpenThread,
  className,
  ...props
}) => {
  const { t } = useAppTranslation('chat');
  const { toDate } = useDate();

  const hold = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);

  const [isSheetOpen, setIsSheetOpen] = useState(false);

  const { meId, people } = workspace;
  const author = message.authorId ? people[message.authorId] : undefined;
  const name = author?.displayName ?? t('messages.formerMember');
  const time = toDate(message.createdAt, TIME_FORMATS.HOUR_MINUTES_24);
  const { linkPreview: preview, thread } = message;
  const isSent = !message.delivery;
  const text = plainText(message.body, workspace, { person: t('messages.formerMember'), channel: t('messages.privateChannel') });

  const isMine = (emoji: string) => !!message.reactions?.find((item) => item.emoji === emoji)?.personIds.includes(meId);
  const handleReact = (emoji: string) => onReact(message.id, emoji, !isMine(emoji));
  const handleOpenThread = () => onOpenThread?.(message.id);

  const cancelHold = () => {
    if (hold.current) clearTimeout(hold.current.timer);
    hold.current = null;
  };
  const handlePointerDown = (event: PointerEvent) => {
    if (event.pointerType !== 'touch' || !isSent) return;
    cancelHold();
    hold.current = { timer: setTimeout(() => setIsSheetOpen(true), HOLD_MS), x: event.clientX, y: event.clientY };
  };
  // Scrolling is not holding.
  const handlePointerMove = (event: PointerEvent) => {
    if (hold.current && Math.hypot(event.clientX - hold.current.x, event.clientY - hold.current.y) > HOLD_SLOP_PX) cancelHold();
  };

  return (
    <li
      data-slot="message"
      data-message={message.id}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={cancelHold}
      onPointerCancel={cancelHold}
      className={cn(
        'group focus-ring rounded-tile hover:bg-hover relative -mx-3 flex gap-3 px-3 py-1.5 pointer-coarse:select-none',
        !isGrouped && 'mt-3',
        isHighlighted && 'bg-surface-sunken outline-accent',
        message.delivery === 'failed' && 'bg-danger-tint hover:bg-danger-tint',
        className,
      )}
      {...props}
    >
      <Conditional>
        <Conditional.If condition={isGrouped}>
          <span className="tablet:w-10 flex w-8 shrink-0 justify-end pt-1.5">
            <span className="sr-only">{name}</span>
            <time
              dateTime={message.createdAt}
              dir="ltr"
              className="type-display-2xs text-meta opacity-0 group-hover:opacity-100 group-focus:opacity-100"
            >
              {time}
            </time>
          </span>
        </Conditional.If>
        <Conditional.Else>
          <UserAvatar person={author} className="self-start pt-0.5" />
        </Conditional.Else>
      </Conditional>

      <div className="min-w-0 grow">
        <Conditional.If condition={!isGrouped}>
          <p className="flex items-baseline gap-2">
            <bdi className="type-base-strong text-fg truncate">{name}</bdi>
            <time dateTime={message.createdAt} dir="ltr" className="type-display-xs text-meta">
              {time}
            </time>
          </p>
        </Conditional.If>

        <Conditional.If condition={!!message.body || !isSent}>
          <div className={cn('text-fg', message.delivery === 'sending' && 'text-meta')}>
            <MessageBody
              body={message.body}
              workspace={workspace}
              after={
                <Conditional.If condition={!!message.isEdited || message.delivery === 'sending'}>
                  <span className="type-xs text-meta ms-2">
                    {t(message.delivery === 'sending' ? 'messages.sending' : 'messages.edited')}
                  </span>
                </Conditional.If>
              }
            />
          </div>
        </Conditional.If>

        {message.photos?.map((photo) => (
          <ChatPhoto key={photo.path ?? photo.url} photo={photo} fallbackAlt={t('photo.fallback', { name, place })} />
        ))}

        <Conditional.If condition={!!preview}>
          <a
            href={preview?.url}
            target="_blank"
            rel="noreferrer nofollow"
            className="border-card-edge hover:bg-canvas focus-ring tablet:max-w-md mt-2 flex flex-col overflow-hidden rounded-lg border"
          >
            <Conditional.If condition={!!preview?.image}>
              <img
                src={preview?.image?.url}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                className="bg-surface-sunken aspect-1200/630 w-full object-cover"
              />
            </Conditional.If>
            <span className="flex flex-col gap-1 p-3">
              <span className="type-xs text-fg-muted">{preview?.siteName}</span>
              <span className="type-sm-strong text-fg leading-5">{preview?.title}</span>
              <span className="type-sm text-fg-muted line-clamp-2">{preview?.description}</span>
            </span>
          </a>
        </Conditional.If>

        <Conditional.If condition={!!message.reactions?.length}>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {message.reactions?.map(({ emoji, personIds }) => {
              const known = emojiName(emoji);
              const names = personIds.map((id) => people[id]?.displayName ?? t('messages.formerMember')).join(', ');
              return (
                <li key={emoji}>
                  <button
                    type="button"
                    aria-pressed={isMine(emoji)}
                    aria-label={`${t('messages.reaction', { count: personIds.length, emoji: known ? t(`emoji.${known}`) : emoji })}: ${names}`}
                    title={names}
                    onClick={() => handleReact(emoji)}
                    className={cn(
                      'focus-ring type-xs-strong text-fg flex h-7 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 pointer-coarse:h-9',
                      isMine(emoji) ? 'border-accent bg-surface-sunken' : 'border-card-edge bg-canvas hover:border-accent',
                    )}
                  >
                    <span aria-hidden="true">{emoji}</span>
                    <span dir="ltr" className="min-w-2 text-center">
                      {personIds.length}
                    </span>
                  </button>
                </li>
              );
            })}
            <li>
              <EmojiPicker colorPair={colorPair} onPick={handleReact}>
                <button
                  type="button"
                  aria-label={t('actions.addReaction')}
                  title={t('actions.addReaction')}
                  className="border-card-edge bg-canvas text-fg-muted hover:border-accent focus-ring flex h-7 w-9 cursor-pointer items-center justify-center rounded-full border pointer-coarse:h-9"
                >
                  <SmilePlus aria-hidden="true" className="size-4" strokeWidth={1.75} />
                </button>
              </EmojiPicker>
            </li>
          </ul>
        </Conditional.If>

        <Conditional.If condition={!!thread && !!onOpenThread}>
          <button
            type="button"
            data-thread={message.id}
            onClick={handleOpenThread}
            className="focus-ring hover:bg-canvas -mx-1.5 mt-1.5 flex min-h-8 cursor-pointer items-center gap-2 rounded-md px-1.5"
          >
            <span className="flex -space-x-1 rtl:space-x-reverse">
              {thread?.personIds.slice(0, FACES).map((id) => (
                <UserAvatar key={id} person={people[id]} size="xs" className="ring-canvas rounded-sm ring-2" />
              ))}
            </span>
            <span className="type-sm-strong text-accent">{t('thread.replies', { count: thread?.replyIds.length ?? 0 })}</span>
            <span dir="ltr" className="type-xs text-meta">
              {toDate(thread?.lastAt ?? message.createdAt, TIME_FORMATS.HOUR_MINUTES_24)}
            </span>
          </button>
        </Conditional.If>

        <Conditional.If condition={message.delivery === 'failed'}>
          <p role="alert" className="type-sm-strong text-danger mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="flex items-center gap-1.5">
              <CircleAlert aria-hidden="true" className="size-4" strokeWidth={1.75} />
              {t('messages.notSent')}
            </span>
            <button type="button" onClick={() => onRetry(message)} className={TEXT_BUTTON}>
              {t('messages.tryAgain')}
            </button>
            <button type="button" onClick={() => onDiscard(message)} className={TEXT_BUTTON}>
              {t('messages.delete')}
            </button>
          </p>
        </Conditional.If>
      </div>

      <Conditional.If condition={isSent}>
        <MessageActions
          colorPair={colorPair}
          text={text}
          isSheetOpen={isSheetOpen}
          onSheetChange={setIsSheetOpen}
          onReact={handleReact}
          onReply={onOpenThread && handleOpenThread}
        />
      </Conditional.If>
    </li>
  );
};

export default MessageItem;
