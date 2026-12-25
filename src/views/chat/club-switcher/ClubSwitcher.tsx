import { type ComponentProps, type FC, useState } from 'react';

import { Conditional } from '@components/utils';

import { KitLink } from '@contexts';
import { useAppTranslation, useMeetupTime, useNow } from '@hooks/shared';

import { cn } from '@utils';
import { badgeOf } from '@api/handlers/chatEvents';

import { Plus } from 'lucide-react';
import { UsualsMark } from '@assets/icons';

import type { ClubForReadDto, MeetupForReadDto } from '@app-types';

import { ClubCrest } from '../club-crest';
import { ClubDialog } from '../club-dialog';

type ClubSwitcherProps = Omit<ComponentProps<'nav'>, 'children'> & {
  clubs: ClubForReadDto[];
  currentId: string;
  basePath: string;
  /** False for a guest, who has four clubs already. */
  canCreate: boolean;
};

/** The soonest meet-up that is still on. */
const nextMeetup = (club: ClubForReadDto, now: Date): MeetupForReadDto | undefined =>
  club.meetups
    .filter((meetup) => !meetup.canceledReason && Date.parse(meetup.startsAt) > now.getTime())
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0];

const hasUnread = (club: ClubForReadDto) =>
  [...club.channels, ...club.directMessages].some((item) => {
    const { unread, mentions } = badgeOf(item);
    return unread + mentions > 0;
  });

const ClubTile: FC<{ club: ClubForReadDto; isCurrent: boolean; href: string }> = ({ club, isCurrent, href }) => {
  const { t } = useAppTranslation('chat');
  const describe = useMeetupTime();
  const now = useNow(15_000);

  const meetup = nextMeetup(club, now);
  const when = meetup && describe(meetup, now);
  const isUnread = !isCurrent && hasUnread(club);

  return (
    <li data-club={club.colorPair} className="relative shrink-0">
      <Conditional.If condition={isCurrent}>
        <span aria-hidden="true" className="bg-on-club max-tablet:hidden absolute start-0 top-2 h-9 w-1 rounded-e-sm" />
      </Conditional.If>

      <KitLink
        href={href}
        aria-current={isCurrent || undefined}
        className="ring-on-shell focus-ring w-switcher flex flex-col items-center gap-1.5 rounded-md py-0.5"
      >
        <span className={cn('relative flex rounded-lg border-2 border-transparent p-0.5', isCurrent && 'border-club-accent rounded-tile')}>
          <ClubCrest crest={club.crest} className="bg-club text-club-accent ring-shell-line size-11 rounded-lg ring-1" />

          <Conditional.If condition={isUnread}>
            <span aria-hidden="true" className="border-shell bg-on-club absolute -end-0.5 -top-0.5 size-3 rounded-full border-2" />
          </Conditional.If>
        </span>

        <span className="sr-only">
          {club.name}
          <Conditional.If condition={isUnread}>, {t('switcher.unread')}</Conditional.If>
        </span>

        <Conditional.If condition={!!when}>
          <span className="type-display-2xs flex flex-col items-center gap-0.5">
            <span className={isCurrent ? 'text-club-accent' : 'text-shell-text'}>{when?.day}</span>
            <span className="text-shell-muted">{when?.phase === 'upcoming' ? when.date : when?.time}</span>
          </span>
        </Conditional.If>
      </KitLink>
    </li>
  );
};

const ClubSwitcher: FC<ClubSwitcherProps> = ({ clubs, currentId, basePath, canCreate, className, ...props }) => {
  const { t } = useAppTranslation('chat');

  const [isCreating, setIsCreating] = useState(false);

  const handleCreate = () => setIsCreating(true);

  return (
    <nav
      data-slot="club-switcher"
      aria-label={t('switcher.label')}
      className={cn(
        'bg-shell tablet:w-switcher tablet:flex-col tablet:overflow-y-auto flex shrink-0 overflow-x-auto scrollbar-none',
        className,
      )}
      {...props}
    >
      <span className="border-shell-line text-shell-text tablet:flex hidden h-17 shrink-0 items-center justify-center border-b">
        <UsualsMark className="size-8.5" />
      </span>

      <ul className="tablet:flex-col flex gap-3 py-3.5">
        {clubs.map((club) => (
          <ClubTile key={club.id} club={club} isCurrent={club.id === currentId} href={`${basePath}/${club.id}`} />
        ))}
        <Conditional.If condition={canCreate}>
          <li className="w-switcher flex shrink-0 justify-center">
            <button
              type="button"
              aria-label={t('clubForm.title')}
              title={t('clubForm.title')}
              onClick={handleCreate}
              className="ring-on-shell focus-ring border-shell-line text-shell-text hover:border-shell-muted flex size-11 cursor-pointer items-center justify-center rounded-lg border-2"
            >
              <Plus aria-hidden="true" className="size-5" strokeWidth={1.75} />
            </button>
          </li>
        </Conditional.If>
      </ul>
      <ClubDialog open={isCreating} onOpenChange={setIsCreating} basePath={basePath} />
    </nav>
  );
};

export default ClubSwitcher;
