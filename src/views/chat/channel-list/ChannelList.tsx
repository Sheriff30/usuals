import { type ComponentProps, type FC, type ReactNode, useState } from 'react';
import { useNavigate } from 'react-router';

import { Conditional } from '@components/utils';

import { KitLink } from '@contexts';
import { useClubActions } from '@hooks/mutations';
import { useAppTranslation } from '@hooks/shared';

import { cn } from '@utils';
import { badgeOf } from '@api/handlers/chatEvents';

import { BellOff, Lock, Plus, Search, Settings } from 'lucide-react';

import type { ClubForReadDto, ReadStateDto, WorkspaceForReadDto } from '@app-types';

import { BrowseDialog } from '../browse-dialog';
import { ChannelDialog } from '../channel-dialog';
import { ClubCrest } from '../club-crest';
import { ClubMenu } from '../club-menu';
import { PeopleDialog } from '../people-dialog';
import { SettingsDialog } from '../settings-dialog';
import { UserAvatar } from '../user-avatar';

type ChannelListProps = Omit<ComponentProps<'nav'>, 'children'> & {
  workspace: WorkspaceForReadDto;
  club: ClubForReadDto;
  /** Missing on a phone's list screen, where no conversation is open. */
  currentId: string | undefined;
  basePath: string;
  onSearch: () => void;
  onSignOut?: () => void;
};

type RowProps = { href: string; isCurrent: boolean; readState: ReadStateDto; mark: ReactNode; label: string; hint?: string };

const MAX_COUNT = 99;
const SECTION_ROW = 'flex h-8 items-center justify-between ps-3 pe-1 mb-1';
const SECTION_LABEL = 'type-display-xs text-on-club-muted';
const ADD_BUTTON =
  'text-on-club-muted hover:text-on-club hover:bg-club-deep focus-ring flex size-8 cursor-pointer items-center justify-center rounded-md max-desktop:size-11';

const Row: FC<RowProps> = ({ href, isCurrent, readState, mark, label, hint }) => {
  const { t } = useAppTranslation('chat');

  const { unread, mentions } = badgeOf(readState);
  const isMuted = readState.notify === 'muted';
  const isStrong = isCurrent || unread + mentions > 0;
  const shown = mentions || unread;
  const count = shown > MAX_COUNT ? `${MAX_COUNT}+` : `${shown}`;

  return (
    <li>
      <KitLink
        href={href}
        aria-current={isCurrent ? 'page' : undefined}
        className={cn(
          'focus-ring flex h-11 items-center gap-3 rounded-md px-3 transition-colors desktop:h-8',
          isStrong ? 'type-sm-strong text-on-club' : 'type-sm text-on-club-muted',
          isCurrent ? 'bg-club-active' : 'hover:bg-club-deep',
        )}
      >
        <span className="flex w-5 shrink-0 justify-center">{mark}</span>
        <bdi className="min-w-0 truncate leading-5">{label}</bdi>
        <Conditional.If condition={!!hint}>
          <span className="sr-only">, {hint}</span>
        </Conditional.If>

        <Conditional.If condition={isMuted}>
          <BellOff aria-hidden="true" className="ms-auto size-4 shrink-0" strokeWidth={1.75} />
          <span className="sr-only">, {t('notify.muted')}</span>
        </Conditional.If>
        <Conditional.If condition={unread + mentions > 0}>
          <span
            aria-hidden="true"
            dir="ltr"
            className="bg-club-accent text-on-club-accent type-xs-strong ms-auto flex h-5 min-w-5.5 items-center justify-center rounded-full px-1.5"
          >
            {mentions ? `@${count}` : count}
          </span>
          <span className="sr-only">, {mentions ? t('list.mentions', { count: mentions }) : t('list.unread', { count: unread })}</span>
        </Conditional.If>
      </KitLink>
    </li>
  );
};

const ChannelList: FC<ChannelListProps> = ({ workspace, club, currentId, basePath, onSearch, onSignOut, className, ...props }) => {
  const navigate = useNavigate();
  const { t } = useAppTranslation('chat');
  const { canManage, isBusy, run } = useClubActions();

  const [open, setOpen] = useState<'channel' | 'browse' | 'message' | 'settings' | null>(null);

  const me = workspace.people[workspace.meId];
  const joined = club.channels.filter((channel) => channel.isMember);
  const others = club.memberIds.filter((id) => id !== workspace.meId).flatMap((id) => workspace.people[id] ?? []);

  const handleClose = () => setOpen(null);
  const handleMessage = async (personId: string) => {
    const started = await run((clubs) => clubs.startDirectMessage(club.id, personId));
    if (!started) return;
    handleClose();
    void navigate(`${basePath}/${club.id}/${started.value}`);
  };

  const hrefOf = (id: string) => `${basePath}/${club.id}/${id}`;

  return (
    <nav
      data-slot="channel-list"
      aria-label={t('list.label')}
      className={cn('bg-club text-on-club ring-on-club flex min-h-0 flex-col', className)}
      {...props}
    >
      <div className="flex items-center gap-3 px-5 pt-5.5 pb-4.5">
        <ClubCrest crest={club.crest} className="bg-club-accent text-club rounded-tile size-10" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="type-display-md truncate">
            <bdi>{club.name}</bdi>
          </h2>
          <p className="type-xs text-on-club-muted">{t('club.members', { count: club.memberIds.length })}</p>
        </div>
        <Conditional.If condition={canManage}>
          <ClubMenu club={club} isOwner={club.ownerId === workspace.meId} basePath={basePath} />
        </Conditional.If>
      </div>

      <div className="px-4 pb-6">
        <button
          type="button"
          aria-keyshortcuts="Control+K Meta+K"
          onClick={onSearch}
          className="focus-ring bg-club-deep text-on-club-muted type-sm flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-md px-3"
        >
          <Search aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
          <span className="truncate">{t('list.search', { club: club.name })}</span>
        </button>
      </div>

      <div className="flex min-h-0 grow flex-col gap-6 overflow-y-auto px-2 pt-1 pb-4">
        <section aria-labelledby="channels-label">
          <div className={SECTION_ROW}>
            <h3 id="channels-label" className={SECTION_LABEL}>
              {t('list.channels')}
            </h3>
            <Conditional.If condition={canManage}>
              <button
                type="button"
                aria-label={t('channelForm.title')}
                title={t('channelForm.title')}
                onClick={() => setOpen('channel')}
                className={ADD_BUTTON}
              >
                <Plus aria-hidden="true" className="size-4.5" strokeWidth={1.75} />
              </button>
            </Conditional.If>
          </div>
          <ul>
            {joined.map((channel) => (
              <Row
                key={channel.id}
                href={hrefOf(channel.id)}
                isCurrent={channel.id === currentId}
                readState={channel}
                label={channel.name}
                hint={channel.isPrivate ? t('list.private') : undefined}
                mark={
                  <Conditional>
                    <Conditional.If condition={channel.isPrivate}>
                      <Lock aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
                    </Conditional.If>
                    <Conditional.Else>
                      <span aria-hidden="true" className="type-display-sm">
                        #
                      </span>
                    </Conditional.Else>
                  </Conditional>
                }
              />
            ))}
          </ul>
          <Conditional.If condition={canManage && joined.length < club.channels.length}>
            <button
              type="button"
              onClick={() => setOpen('browse')}
              className="focus-ring type-sm text-on-club-muted hover:bg-club-deep desktop:h-8 flex h-11 w-full cursor-pointer items-center rounded-md px-3"
            >
              {t('browse.open', { count: club.channels.length - joined.length })}
            </button>
          </Conditional.If>
        </section>

        <Conditional.If condition={club.directMessages.length > 0 || (canManage && others.length > 0)}>
          <section aria-labelledby="direct-messages-label">
            <div className={SECTION_ROW}>
              <h3 id="direct-messages-label" className={SECTION_LABEL}>
                {t('list.directMessages')}
              </h3>
              <Conditional.If condition={canManage}>
                <button
                  type="button"
                  aria-label={t('people.messageTitle')}
                  title={t('people.messageTitle')}
                  onClick={() => setOpen('message')}
                  className={ADD_BUTTON}
                >
                  <Plus aria-hidden="true" className="size-4.5" strokeWidth={1.75} />
                </button>
              </Conditional.If>
            </div>
            <ul>
              {club.directMessages.map((conversation) => {
                const person = workspace.people[conversation.personId];
                return (
                  <Row
                    key={conversation.id}
                    href={hrefOf(conversation.id)}
                    isCurrent={conversation.id === currentId}
                    readState={conversation}
                    label={person?.displayName ?? t('messages.formerMember')}
                    hint={person && t(`presence.${person.presence}`)}
                    mark={<UserAvatar person={person} size="xs" presence={person?.presence} on="club" />}
                  />
                );
              })}
            </ul>
          </section>
        </Conditional.If>
      </div>

      <div className="border-club-active flex items-center gap-3 border-t px-4 py-3">
        <UserAvatar person={me} size="sm" presence="online" on="club" />
        <div className="flex min-w-0 grow flex-col gap-1">
          <bdi className="type-sm-strong truncate leading-5">{me?.displayName}</bdi>
          <span className="type-xs text-on-club-muted truncate">{me?.status?.text ?? t('presence.online')}</span>
        </div>
        <button
          type="button"
          onClick={() => setOpen('settings')}
          aria-label={t('settings.title')}
          title={t('settings.title')}
          className="text-on-club-muted hover:text-on-club hover:bg-club-deep focus-ring flex size-9 cursor-pointer items-center justify-center rounded-md"
        >
          <Settings aria-hidden="true" className="size-4.5" strokeWidth={1.75} />
        </button>
      </div>

      <ChannelDialog open={open === 'channel'} onOpenChange={handleClose} club={club} basePath={basePath} />
      <BrowseDialog open={open === 'browse'} onOpenChange={handleClose} club={club} basePath={basePath} />
      <PeopleDialog
        open={open === 'message'}
        onOpenChange={handleClose}
        colorPair={club.colorPair}
        title={t('people.messageTitle')}
        people={others}
        actionLabel={t('people.message')}
        isBusy={isBusy}
        onPick={handleMessage}
      />
      <SettingsDialog open={open === 'settings'} onOpenChange={handleClose} me={me} onSignOut={onSignOut} />
    </nav>
  );
};

export default ChannelList;
