import type { ComponentProps, FC, ReactNode } from 'react';

import { Conditional } from '@components/utils';

import { KitLink } from '@contexts';
import { useAppTranslation } from '@hooks/shared';

import { cn } from '@utils';

import { ChevronLeft, Lock, Menu } from 'lucide-react';

import type { Conversation } from '../conversation';
import { UserAvatar } from '../user-avatar';

type ChannelHeaderProps = Omit<ComponentProps<'header'>, 'children'> & {
  conversation: Conversation;
  /** Unread messages elsewhere in the club, shown on the way back to the list. */
  unreadElsewhere: number;
  listHref: string;
  onOpenList: () => void;
  actions: ReactNode;
};

const COUNT = 'bg-club-accent text-on-club-accent type-xs-strong flex h-5 min-w-5.5 items-center justify-center rounded-full px-1.5';

const ChannelHeader: FC<ChannelHeaderProps> = ({ conversation, unreadElsewhere, listHref, onOpenList, actions, className, ...props }) => {
  const { t } = useAppTranslation('chat');

  const count = unreadElsewhere > 99 ? '99+' : `${unreadElsewhere}`;

  return (
    <header
      data-slot="channel-header"
      className={cn(
        'max-tablet:bg-club max-tablet:text-on-club max-tablet:ring-on-club max-tablet:min-h-14 max-tablet:px-2 max-tablet:gap-1',
        'tablet:px-6 desktop:px-8 tablet:pt-4 tablet:pb-3 flex shrink-0 items-center gap-4',
        className,
      )}
      {...props}
    >
      <KitLink href={listHref} className="tablet:hidden focus-ring flex h-11 min-w-11 items-center gap-1 rounded-md pe-1">
        <ChevronLeft aria-hidden="true" className="size-6 rtl:-scale-x-100" strokeWidth={1.75} />
        <span className="sr-only">{t('list.back')}</span>
        <Conditional.If condition={unreadElsewhere > 0}>
          <span aria-hidden="true" dir="ltr" className={COUNT}>
            {count}
          </span>
          <span className="sr-only">, {t('list.unread', { count: unreadElsewhere })}</span>
        </Conditional.If>
      </KitLink>

      <button
        type="button"
        onClick={onOpenList}
        className="max-tablet:hidden desktop:hidden text-fg-muted hover:bg-hover focus-ring flex h-11 min-w-11 items-center justify-center gap-2 rounded-md px-2"
      >
        <Menu aria-hidden="true" className="size-5" strokeWidth={1.75} />
        <span className="sr-only">{t('list.open')}</span>
        <Conditional.If condition={unreadElsewhere > 0}>
          <span aria-hidden="true" dir="ltr" className={COUNT}>
            {count}
          </span>
          <span className="sr-only">, {t('list.unread', { count: unreadElsewhere })}</span>
        </Conditional.If>
      </button>

      <h1 className="type-display-lg max-tablet:text-2xl max-desktop:text-3xl max-tablet:shrink flex min-w-0 shrink-0 items-center gap-1">
        <Conditional>
          <Conditional.If condition={!!conversation.person}>
            <UserAvatar
              person={conversation.person}
              size="sm"
              presence={conversation.person?.presence}
              className="max-tablet:hidden me-2"
            />
          </Conditional.If>
          <Conditional.If condition={conversation.isPrivate}>
            <Lock aria-hidden="true" className="text-accent max-tablet:text-club-accent me-1 size-6 shrink-0" strokeWidth={2.25} />
            <span className="sr-only">{t('list.private')} </span>
          </Conditional.If>
          <Conditional.Else>
            <span aria-hidden="true" className="text-accent max-tablet:text-club-accent">
              #
            </span>
          </Conditional.Else>
        </Conditional>
        <bdi className="truncate py-1.5">{conversation.name}</bdi>
      </h1>

      <p className="type-sm text-fg-muted max-desktop:hidden min-w-0 truncate pt-1">
        <bdi>{conversation.topic}</bdi>
      </p>

      <div className="ms-auto flex shrink-0 items-center gap-2">{actions}</div>
    </header>
  );
};

export default ChannelHeader;
