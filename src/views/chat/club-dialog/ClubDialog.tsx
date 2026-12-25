import type { FC } from 'react';
import { useNavigate } from 'react-router';

import { useForm } from 'react-hook-form';

import { Dialog } from '@components/ui';

import { FormContainer, FormInput } from '@components/forms';
import { Conditional } from '@components/utils';

import { useClubActions } from '@hooks/mutations';
import { useAppTranslation } from '@hooks/shared';

import { cn, formResolver } from '@utils';

import { Check } from 'lucide-react';

import type { ClubForReadDto } from '@app-types';

import { ClubCrest } from '../club-crest';
import { type ClubForm, clubSchema, COLOR_PAIRS, CRESTS } from '../schemas';

type ClubDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  basePath: string;
  /** The club to edit; missing, a new one is started. */
  club?: ClubForReadDto;
};

const EMPTY: ClubForm = { name: '', description: '', crest: 'run', colorPair: 'towpath' };

const ClubFields: FC<Omit<ClubDialogProps, 'open'>> = ({ onOpenChange, basePath, club }) => {
  const navigate = useNavigate();
  const { t } = useAppTranslation('chat');
  const { run } = useClubActions();

  const form = useForm<ClubForm>({
    resolver: formResolver<ClubForm>(clubSchema(t('validation', { returnObjects: true }) as never)),
    defaultValues: club ? { name: club.name, description: club.description, crest: club.crest, colorPair: club.colorPair } : EMPTY,
  });

  const crest = form.watch('crest');
  const colorPair = form.watch('colorPair');

  const handleSubmit = async (values: ClubForm) => {
    const saved = await run<string>(async (clubs) => {
      if (!club) return clubs.createClub(values);
      await clubs.updateClub(club.id, values);
      return club.id;
    });
    if (!saved) return;
    onOpenChange(false);
    if (!club) void navigate(`${basePath}/${saved.value}`);
  };
  const handleClose = () => onOpenChange(false);

  return (
    <FormContainer formContext={form} onSuccess={handleSubmit} className="flex flex-col gap-5">
      <FormInput<ClubForm> name="name" label={t('clubForm.name')} placeholder={t('clubForm.namePlaceholder')} maxLength={60} required />
      <FormInput<ClubForm>
        name="description"
        label={t('clubForm.description')}
        placeholder={t('clubForm.descriptionPlaceholder')}
        maxLength={200}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="type-sm-strong text-fg pb-2">{t('clubForm.crest')}</legend>
        <div className="flex gap-2" data-club={colorPair}>
          {CRESTS.map((option) => (
            <label key={option} className="relative cursor-pointer">
              <input type="radio" value={option} className="peer sr-only" {...form.register('crest')} />
              <span className="sr-only">{t(`clubForm.crests.${option}`)}</span>
              <ClubCrest
                crest={option}
                className={cn(
                  'bg-club text-club-accent peer-focus-visible:outline-accent size-12 rounded-lg outline-offset-2 peer-focus-visible:outline-2',
                  option !== crest && 'opacity-50',
                )}
              />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="type-sm-strong text-fg pb-2">{t('clubForm.colors')}</legend>
        <div className="grid grid-cols-4 gap-2">
          {COLOR_PAIRS.map((option) => (
            <label key={option} data-club={option} className="relative cursor-pointer">
              <input type="radio" value={option} className="peer sr-only" {...form.register('colorPair')} />
              <span className="sr-only">{t(`clubForm.pairs.${option}`)}</span>
              <span
                aria-hidden="true"
                className="bg-club peer-focus-visible:outline-accent flex h-12 items-center justify-between rounded-lg px-3 outline-offset-2 peer-focus-visible:outline-2"
              >
                <span className="bg-club-accent size-5 rounded-full" />
                <Conditional.If condition={option === colorPair}>
                  <Check className="text-on-club size-4.5" strokeWidth={2.5} />
                </Conditional.If>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <FormContainer.Actions submitLabel={t(club ? 'save' : 'clubForm.create')} onCancel={handleClose} />
    </FormContainer>
  );
};

const ClubDialog: FC<ClubDialogProps> = ({ open, onOpenChange, ...props }) => {
  const { t } = useAppTranslation('chat');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content
        data-club={props.club?.colorPair ?? 'neutral'}
        title={t(props.club ? 'clubForm.editTitle' : 'clubForm.title')}
        description={t(props.club ? 'clubForm.editHint' : 'clubForm.hint')}
      >
        <ClubFields onOpenChange={onOpenChange} {...props} />
      </Dialog.Content>
    </Dialog>
  );
};

export default ClubDialog;
