import { type ComponentProps, type FC, useState } from 'react';

import { Button, IconButton } from '@components/ui';

import { Conditional } from '@components/utils';

import { useAppTranslation, useMeetupTime, useNow } from '@hooks/shared';

import { cn } from '@utils';

import { Check, Pencil } from 'lucide-react';

import type { ColorPair, MeetupForReadDto, WorkspaceForReadDto } from '@app-types';

import { GoingDialog } from '../going-dialog';
import { MeetupDialog } from '../meetup-dialog';
import { UserAvatar } from '../user-avatar';

type MeetupRowProps = Omit<ComponentProps<'section'>, 'children'> & {
  meetup: MeetupForReadDto;
  workspace: WorkspaceForReadDto;
  colorPair: ColorPair;
  /** False for a guest: their club's meet-ups are ready-made. */
  canPlan: boolean;
  onRsvp: (isGoing: boolean) => void;
};

const FACES = 3;
const CELL =
  'border-card-edge type-display-sm flex items-center border-e border-dotted px-4 whitespace-nowrap first:ps-0 max-tablet:px-2.5 @max-meetup-two:px-2.5';

/** The next meet-up, like a line on the club's fixture board. */
const MeetupRow: FC<MeetupRowProps> = ({ meetup, workspace, colorPair, canPlan, onRsvp, className, ...props }) => {
  const { t } = useAppTranslation('chat');
  const describe = useMeetupTime();
  const now = useNow(15_000);

  const [open, setOpen] = useState<'plan' | 'edit' | null>(null);

  const { meId, people } = workspace;
  const { phase, day, date, time, countdown } = describe(meetup, now);
  const isCanceled = !!meetup.canceledReason;
  const isSoon = !isCanceled && (phase === 'tonight' || phase === 'today');
  const isOver = phase === 'went' && !isCanceled;
  const isGoing = meetup.goingIds.includes(meId);
  const canPlanNext = canPlan && (isOver || isCanceled);
  const canEdit = canPlan && !isOver && !isCanceled && meetup.organizerId === meId;

  const handleRsvp = () => onRsvp(!isGoing);
  const handlePlan = () => setOpen('plan');
  const handleEdit = () => setOpen('edit');
  const handleClose = () => setOpen(null);

  return (
    <section
      data-slot="meetup-row"
      aria-label={t('meetup.label')}
      className={cn('tablet:mx-6 desktop:mx-8 tablet:mb-4 tablet:rounded-tile bg-surface-sunken text-fg @container shrink-0', className)}
      {...props}
    >
      <div className="@max-meetup-two:grid @max-meetup-two:grid-cols-[1fr_auto] @max-meetup-two:py-3 flex min-h-13 flex-wrap items-center gap-y-2 px-4 py-2">
        <div className={cn('flex h-7 items-stretch', isOver && 'text-meta', isCanceled && 'line-through')}>
          <span className={cn(CELL, !isOver && (isSoon ? 'text-on-club' : 'text-accent'))}>
            <span className={cn(isSoon && 'bg-accent flex h-6.5 items-center rounded-sm px-2')}>{day}</span>
          </span>
          <span className={cn(CELL, 'min-w-24 @max-meetup-two:min-w-0')}>{isSoon ? countdown : date}</span>
          <span className={CELL}>
            <bdi>{time}</bdi>
          </span>
          <Conditional.If condition={!!meetup.measure}>
            <span className={cn(CELL, '@max-meetup-tight:hidden rtl:@max-meetup-snug:hidden')}>
              <bdi>{meetup.measure}</bdi>
            </span>
          </Conditional.If>
        </div>

        <p className="type-sm-strong @max-meetup-two:order-3 @max-meetup-two:ps-0 flex min-w-0 grow basis-0 items-center gap-2 ps-4 leading-5">
          <Conditional>
            <Conditional.If condition={isCanceled}>
              <span className="truncate">
                {t('meetup.canceled')} <span className="text-fg-muted font-normal">{meetup.canceledReason}</span>
              </span>
            </Conditional.If>
            <Conditional.Else>
              <span className="truncate">
                <Conditional.If condition={!!meetup.measure}>
                  <span className="text-fg-muted @max-meetup-tight:inline rtl:@max-meetup-snug:inline hidden font-normal">
                    <bdi>{meetup.measure}</bdi> ·{' '}
                  </span>
                </Conditional.If>
                <bdi>{meetup.title}</bdi>
                <span className="text-fg-muted @max-meetup-two:hidden ms-2 font-normal">
                  <bdi>{meetup.place}</bdi>
                </span>
              </span>
            </Conditional.Else>
          </Conditional>
        </p>

        <Conditional.If condition={!isCanceled}>
          <GoingDialog meetup={meetup} workspace={workspace} colorPair={colorPair} onRsvp={handleRsvp}>
            <button
              type="button"
              className="focus-ring hover:bg-canvas @max-meetup-two:order-4 @max-meetup-two:mx-0 @max-meetup-two:justify-end @max-meetup-two:px-0 mx-2 flex min-h-9 cursor-pointer items-center gap-2 rounded-md px-2"
            >
              <span className="@max-meetup-tight:hidden flex -space-x-1 rtl:space-x-reverse">
                {meetup.goingIds.slice(0, FACES).map((id) => (
                  <UserAvatar key={id} person={people[id]} size="xs" className="ring-surface-sunken rounded-sm ring-2" />
                ))}
              </span>
              <span aria-live="polite" className="type-display-sm min-w-17 text-end whitespace-nowrap">
                {t(isOver ? 'meetup.went' : 'meetup.going', { count: meetup.goingIds.length })}
              </span>
            </button>
          </GoingDialog>

          <Conditional.If condition={!isOver}>
            <Button
              variant={isGoing ? 'solid' : 'outline'}
              tone={isGoing ? 'accent' : 'neutral'}
              aria-pressed={isGoing}
              onClick={handleRsvp}
              className={cn(
                'max-tablet:h-control-lg px-3.5 font-semibold @max-meetup-two:order-2',
                !isGoing && 'bg-canvas border-card-edge',
              )}
            >
              <Conditional.If condition={isGoing}>
                <Check aria-hidden="true" strokeWidth={2.25} />
              </Conditional.If>
              {t('meetup.imGoing')}
            </Button>
          </Conditional.If>
        </Conditional.If>

        <Conditional.If condition={canEdit}>
          <IconButton
            aria-label={t('meetup.edit')}
            onClick={handleEdit}
            className="@max-meetup-two:order-5 @max-meetup-two:col-span-2 @max-meetup-two:justify-self-end ms-1"
          >
            <Pencil aria-hidden="true" strokeWidth={1.75} />
          </IconButton>
        </Conditional.If>
        <Conditional.If condition={canPlanNext}>
          <Button variant="outline" onClick={handlePlan} className="border-card-edge bg-canvas @max-meetup-two:order-2 font-semibold">
            {t('meetup.planNext')}
          </Button>
        </Conditional.If>
      </div>

      <MeetupDialog open={open === 'plan'} onOpenChange={handleClose} colorPair={colorPair} channelId={meetup.channelId} />
      <MeetupDialog open={open === 'edit'} onOpenChange={handleClose} colorPair={colorPair} channelId={meetup.channelId} meetup={meetup} />
    </section>
  );
};

export default MeetupRow;
