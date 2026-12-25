import { type FC, useState } from 'react';

import { Button } from '@components/ui';

import { useAppTranslation } from '@hooks/shared';

import type { ColorPair } from '@app-types';

import { MeetupDialog } from '../meetup-dialog';

type EmptyMeetupRowProps = { channelId: string; colorPair: ColorPair };

const EmptyMeetupRow: FC<EmptyMeetupRowProps> = ({ channelId, colorPair }) => {
  const { t } = useAppTranslation('chat');

  const [isPlanning, setIsPlanning] = useState(false);

  const handlePlan = () => setIsPlanning(true);

  return (
    <section
      aria-label={t('meetup.label')}
      className="border-card-edge tablet:mx-6 desktop:mx-8 tablet:mb-4 tablet:rounded-tile tablet:border-2 bg-canvas flex min-h-13 items-center justify-between gap-4 px-4 py-2"
    >
      <p className="type-sm-strong text-fg-muted leading-5">{t('meetup.none')}</p>
      <Button variant="outline" onClick={handlePlan} className="border-card-edge font-semibold">
        {t('meetup.plan')}
      </Button>
      <MeetupDialog open={isPlanning} onOpenChange={setIsPlanning} colorPair={colorPair} channelId={channelId} />
    </section>
  );
};

export default EmptyMeetupRow;
