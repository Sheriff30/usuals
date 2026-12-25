import type { FC, ReactNode } from 'react';

import { Button, Dialog } from '@components/ui';

import { Conditional } from '@components/utils';

import { useAppTranslation, useMeetupTime, useNow } from '@hooks/shared';

import { cn } from '@utils';

import { Check } from 'lucide-react';

import type { ColorPair, MeetupForReadDto, WorkspaceForReadDto } from '@app-types';

import { UserAvatar } from '../user-avatar';

type GoingDialogProps = {
  children: ReactNode;
  meetup: MeetupForReadDto;
  workspace: WorkspaceForReadDto;
  colorPair: ColorPair;
  onRsvp: () => void;
};

/** The whole meet-up, and everyone who is going, with the reader first. `children` is the button that opens it. */
const GoingDialog: FC<GoingDialogProps> = ({ children, meetup, workspace, colorPair, onRsvp }) => {
  const { t } = useAppTranslation('chat');
  const describe = useMeetupTime();
  const now = useNow(15_000);

  const { meId, people } = workspace;
  const { phase, day, date, time } = describe(meetup, now);
  const isGoing = meetup.goingIds.includes(meId);
  const isOver = phase === 'went';
  const going = [...meetup.goingIds].sort((a, b) => Number(b === meId) - Number(a === meId));
  const organizer = people[meetup.organizerId ?? '']?.displayName;
  const facts = [meetup.place, meetup.measure, organizer && t('meetup.by', { name: organizer })].filter(Boolean);

  return (
    <Dialog>
      <Dialog.Trigger asChild>{children}</Dialog.Trigger>
      <Dialog.Content data-club={colorPair} title={meetup.title}>
        <div className="flex flex-col gap-2">
          <p className="type-display-sm text-accent flex gap-2">
            <span>{day}</span>
            <span>{date}</span>
            <bdi>{time}</bdi>
          </p>
          <p className="type-sm text-meta">{facts.join(' · ')}</p>
        </div>

        <Conditional.If condition={!isOver}>
          <Button
            size="lg"
            variant={isGoing ? 'solid' : 'outline'}
            tone={isGoing ? 'accent' : 'neutral'}
            aria-pressed={isGoing}
            onClick={onRsvp}
            className={cn('h-12 w-full shrink-0 font-semibold', !isGoing && 'border-card-edge')}
          >
            <Conditional.If condition={isGoing}>
              <Check aria-hidden="true" strokeWidth={2.25} />
            </Conditional.If>
            {t('meetup.imGoing')}
          </Button>
        </Conditional.If>

        <section className="flex min-h-0 flex-col gap-2">
          <h3 className="type-display-xs text-meta">{t(isOver ? 'meetup.went' : 'meetup.going', { count: meetup.goingIds.length })}</h3>
          <ul
            tabIndex={0}
            aria-label={t('meetup.going', { count: meetup.goingIds.length })}
            className="focus-ring max-h-72 overflow-y-auto rounded-md"
          >
            {going.map((id) => (
              <li key={id} className="flex items-center gap-3 py-1.5">
                <UserAvatar person={people[id]} size="sm" />
                <bdi className="type-sm-strong text-fg leading-5">
                  {people[id]?.displayName ?? t('messages.formerMember')}
                  <Conditional.If condition={id === meId}>
                    <span className="text-fg-muted font-normal"> {t('you')}</span>
                  </Conditional.If>
                </bdi>
              </li>
            ))}
          </ul>
        </section>
      </Dialog.Content>
    </Dialog>
  );
};

export default GoingDialog;
