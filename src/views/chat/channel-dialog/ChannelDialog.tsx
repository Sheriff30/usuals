import type { FC } from 'react';
import { useNavigate } from 'react-router';

import { useForm } from 'react-hook-form';

import { Dialog, Switch } from '@components/ui';

import { FormContainer, FormInput } from '@components/forms';
import { Conditional } from '@components/utils';

import { useClubActions } from '@hooks/mutations';
import { useAppTranslation } from '@hooks/shared';

import { formResolver } from '@utils';

import type { ChannelForReadDto, ClubForReadDto } from '@app-types';

import { type ChannelForm, channelSchema, toChannelName } from '../schemas';

type ChannelDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  club: ClubForReadDto;
  basePath: string;
  /** The channel to edit; missing, a new one is added. */
  channel?: Pick<ChannelForReadDto, 'id' | 'name' | 'topic' | 'isPrivate'>;
};

const ChannelFields: FC<Omit<ChannelDialogProps, 'open'>> = ({ onOpenChange, club, basePath, channel }) => {
  const navigate = useNavigate();
  const { t } = useAppTranslation('chat');
  const { run } = useClubActions();

  const form = useForm<ChannelForm>({
    resolver: formResolver<ChannelForm>(channelSchema(t('validation', { returnObjects: true }) as never)),
    defaultValues: { name: channel?.name ?? '', topic: channel?.topic ?? '', isPrivate: channel?.isPrivate ?? false },
  });

  const isPrivate = form.watch('isPrivate');
  const channelName = toChannelName(form.watch('name'));

  const handleSubmit = async (values: ChannelForm) => {
    const next = { ...values, name: toChannelName(values.name) };
    const saved = await run<string>(async (clubs) => {
      if (!channel) return clubs.createChannel(club.id, next);
      await clubs.updateChannel(channel.id, next);
      return channel.id;
    });
    if (!saved) return;
    onOpenChange(false);
    if (!channel) void navigate(`${basePath}/${club.id}/${saved.value}`);
  };
  const handlePrivate = (value: boolean) => form.setValue('isPrivate', value);
  const handleClose = () => onOpenChange(false);

  return (
    <FormContainer formContext={form} onSuccess={handleSubmit} className="flex flex-col gap-5">
      <FormInput<ChannelForm>
        name="name"
        label={t('channelForm.name')}
        placeholder={t('channelForm.namePlaceholder')}
        description={channelName ? `#${channelName}` : undefined}
        maxLength={40}
        required
      />
      <FormInput<ChannelForm> name="topic" label={t('channelForm.topic')} placeholder={t('channelForm.topicPlaceholder')} maxLength={200} />
      <Conditional.If condition={!channel}>
        <label className="flex cursor-pointer items-center justify-between gap-4">
          <span className="flex flex-col gap-1">
            <span className="type-sm-strong text-fg">{t('channelForm.private')}</span>
            <span className="type-xs text-fg-muted">{t('channelForm.privateHint')}</span>
          </span>
          <Switch checked={isPrivate} onCheckedChange={handlePrivate} />
        </label>
      </Conditional.If>
      <FormContainer.Actions submitLabel={t(channel ? 'save' : 'channelForm.create')} onCancel={handleClose} />
    </FormContainer>
  );
};

const ChannelDialog: FC<ChannelDialogProps> = ({ open, onOpenChange, ...props }) => {
  const { t } = useAppTranslation('chat');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content data-club={props.club.colorPair} title={t(props.channel ? 'channelForm.editTitle' : 'channelForm.title')}>
        <ChannelFields onOpenChange={onOpenChange} {...props} />
      </Dialog.Content>
    </Dialog>
  );
};

export default ChannelDialog;
