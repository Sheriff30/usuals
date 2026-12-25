import { type FC, useState } from 'react';

import { useForm } from 'react-hook-form';

import { Button, Dialog } from '@components/ui';

import { FormContainer, FormInput } from '@components/forms';
import { Conditional } from '@components/utils';

import { useClubActions } from '@hooks/mutations';
import { DATE_FORMATS, TIME_FORMATS, useAppTranslation, useDate } from '@hooks/shared';

import { formResolver } from '@utils';

import type { ColorPair, MeetupForReadDto } from '@app-types';

import { type CancelForm, cancelSchema, type MeetupForm, meetupSchema } from '../schemas';

type MeetupDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  colorPair: ColorPair;
  channelId: string;
  /** The meet-up to edit; missing, the next one is planned. */
  meetup?: MeetupForReadDto;
};

const CancelFields: FC<{ meetupId: string; onBack: () => void; onDone: () => void }> = ({ meetupId, onBack, onDone }) => {
  const { t } = useAppTranslation('chat');
  const { run } = useClubActions();

  const form = useForm<CancelForm>({
    resolver: formResolver<CancelForm>(cancelSchema(t('validation', { returnObjects: true }) as never)),
    defaultValues: { reason: '' },
  });

  const handleSubmit = async ({ reason }: CancelForm) => {
    if (await run((clubs) => clubs.cancelMeetup(meetupId, reason))) onDone();
  };

  return (
    <FormContainer formContext={form} onSuccess={handleSubmit} className="flex flex-col gap-5">
      <FormInput<CancelForm>
        name="reason"
        label={t('meetupForm.reason')}
        placeholder={t('meetupForm.reasonPlaceholder')}
        description={t('meetupForm.reasonHint')}
        maxLength={200}
        required
      />
      <FormContainer.Actions submitLabel={t('meetupForm.cancelIt')} cancelLabel={t('meetupForm.keep')} onCancel={onBack} />
    </FormContainer>
  );
};

const MeetupFields: FC<Omit<MeetupDialogProps, 'open' | 'colorPair'>> = ({ onOpenChange, channelId, meetup }) => {
  const { t } = useAppTranslation('chat');
  const { toDate } = useDate();
  const { run } = useClubActions();

  const [isCanceling, setIsCanceling] = useState(false);

  const form = useForm<MeetupForm>({
    resolver: formResolver<MeetupForm>(meetupSchema(t('validation', { returnObjects: true }) as never)),
    defaultValues: {
      title: meetup?.title ?? '',
      place: meetup?.place ?? '',
      measure: meetup?.measure ?? '',
      date: meetup ? toDate(meetup.startsAt, DATE_FORMATS.ISO_DATE) : '',
      time: meetup ? toDate(meetup.startsAt, TIME_FORMATS.HOUR_MINUTES_24) : '19:00',
    },
  });

  const handleSubmit = async ({ date, time, ...values }: MeetupForm) => {
    // The date and time on this person's own clock, kept with the zone they are in.
    const next = {
      ...values,
      startsAt: new Date(`${date}T${time}`).toISOString(),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };
    const saved = await run((clubs) => (meetup ? clubs.updateMeetup(meetup.id, next) : clubs.planMeetup(channelId, next)));
    if (saved) onOpenChange(false);
  };
  const handleClose = () => onOpenChange(false);
  const handleAskCancel = () => setIsCanceling(true);
  const handleBack = () => setIsCanceling(false);

  if (isCanceling && meetup) return <CancelFields meetupId={meetup.id} onBack={handleBack} onDone={handleClose} />;

  return (
    <FormContainer formContext={form} onSuccess={handleSubmit} className="flex flex-col gap-5">
      <FormInput<MeetupForm>
        name="title"
        label={t('meetupForm.what')}
        placeholder={t('meetupForm.whatPlaceholder')}
        maxLength={100}
        required
      />
      <div className="grid grid-cols-2 gap-4">
        <FormInput<MeetupForm> name="date" type="date" label={t('meetupForm.date')} required />
        <FormInput<MeetupForm> name="time" type="time" label={t('meetupForm.time')} required />
      </div>
      <FormInput<MeetupForm>
        name="place"
        label={t('meetupForm.place')}
        placeholder={t('meetupForm.placePlaceholder')}
        maxLength={100}
        required
      />
      <FormInput<MeetupForm>
        name="measure"
        label={t('meetupForm.measure')}
        placeholder={t('meetupForm.measurePlaceholder')}
        maxLength={30}
      />
      <FormContainer.Actions submitLabel={t(meetup ? 'save' : 'meetupForm.plan')} onCancel={handleClose}>
        <Conditional.If condition={!!meetup}>
          <Button variant="outline" tone="danger" onClick={handleAskCancel} className="me-auto">
            {t('meetupForm.cancelIt')}
          </Button>
        </Conditional.If>
      </FormContainer.Actions>
    </FormContainer>
  );
};

const MeetupDialog: FC<MeetupDialogProps> = ({ open, onOpenChange, colorPair, ...props }) => {
  const { t } = useAppTranslation('chat');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content data-club={colorPair} title={t(props.meetup ? 'meetupForm.editTitle' : 'meetupForm.title')}>
        <MeetupFields onOpenChange={onOpenChange} {...props} />
      </Dialog.Content>
    </Dialog>
  );
};

export default MeetupDialog;
