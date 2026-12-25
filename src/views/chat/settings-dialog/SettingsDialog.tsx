import type { FC } from 'react';

import { useForm } from 'react-hook-form';

import { Button, Dialog, Input, Switch } from '@components/ui';

import { FormContainer, FormInput } from '@components/forms';
import { LanguageSwitcher } from '@components/shared';
import { Conditional } from '@components/utils';

import { useClubActions } from '@hooks/mutations';
import { useAppTranslation, useNotifications, useToast } from '@hooks/shared';

import { formResolver } from '@utils';

import { Shuffle } from 'lucide-react';

import type { PersonForReadDto } from '@app-types';

import { type ProfileForm, profileSchema } from '../schemas';
import { UserAvatar } from '../user-avatar';

type SettingsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  me: PersonForReadDto;
  onSignOut?: () => void;
};

const SECTION = 'type-display-xs text-meta';
const ROW = 'flex items-center justify-between gap-4';

const ProfileFields: FC<{ me: PersonForReadDto }> = ({ me }) => {
  const { t } = useAppTranslation('chat');
  const { toast } = useToast();
  const { run } = useClubActions();

  const form = useForm<ProfileForm>({
    resolver: formResolver<ProfileForm>(profileSchema(t('validation', { returnObjects: true }) as never)),
    defaultValues: { displayName: me.displayName, avatarSeed: me.avatarSeed },
  });

  const avatarSeed = form.watch('avatarSeed');

  const handleShuffle = () => form.setValue('avatarSeed', crypto.randomUUID(), { shouldDirty: true });
  const handleSubmit = async (values: ProfileForm) => {
    if (await run((clubs) => clubs.updateProfile(values))) toast({ title: t('settings.saved'), tone: 'success' });
  };

  return (
    <FormContainer formContext={form} onSuccess={handleSubmit} className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <UserAvatar person={{ ...me, avatarSeed }} size="lg" />
        <Button variant="outline" onClick={handleShuffle}>
          <Shuffle aria-hidden="true" strokeWidth={1.75} />
          {t('settings.shuffle')}
        </Button>
      </div>
      <FormInput<ProfileForm> name="displayName" label={t('settings.name')} maxLength={60} required />
      <FormContainer.Actions submitLabel={t('save')} hideCancel />
    </FormContainer>
  );
};

const NotificationFields: FC = () => {
  const { t } = useAppTranslation('chat');
  const { toast } = useToast();
  const { preferences, setPreferences, isSupported } = useNotifications();

  const { isOn, hasQuietHours, quietFrom, quietTo } = preferences;

  const handleToggle = async (next: boolean) => {
    if (next && (await Notification.requestPermission()) !== 'granted') {
      toast({ title: t('settings.blocked'), description: t('settings.blockedHint'), tone: 'warning' });
      return;
    }
    setPreferences({ ...preferences, isOn: next });
  };
  const handleQuiet = (next: boolean) => setPreferences({ ...preferences, hasQuietHours: next });

  return (
    <div className="flex flex-col gap-4">
      <label className={ROW}>
        <span className="flex flex-col gap-1">
          <span className="type-sm-strong text-fg">{t('settings.browser')}</span>
          <span className="type-xs text-fg-muted">{t(isSupported ? 'settings.browserHint' : 'settings.unsupported')}</span>
        </span>
        <Switch checked={isOn} disabled={!isSupported} onCheckedChange={handleToggle} />
      </label>
      <Conditional.If condition={isOn}>
        <label className={ROW}>
          <span className="flex flex-col gap-1">
            <span className="type-sm-strong text-fg">{t('settings.quiet')}</span>
            <span className="type-xs text-fg-muted">{t('settings.quietHint')}</span>
          </span>
          <Switch checked={hasQuietHours} onCheckedChange={handleQuiet} />
        </label>
        <Conditional.If condition={hasQuietHours}>
          <div className="grid grid-cols-2 gap-4">
            <label className="type-sm-strong text-fg flex flex-col gap-2">
              {t('settings.from')}
              <Input
                type="time"
                value={quietFrom}
                onChange={(event) => setPreferences({ ...preferences, quietFrom: event.target.value })}
              />
            </label>
            <label className="type-sm-strong text-fg flex flex-col gap-2">
              {t('settings.to')}
              <Input type="time" value={quietTo} onChange={(event) => setPreferences({ ...preferences, quietTo: event.target.value })} />
            </label>
          </div>
        </Conditional.If>
      </Conditional.If>
      <p className="type-xs text-fg-muted">{t('settings.perChannel')}</p>
    </div>
  );
};

const SettingsDialog: FC<SettingsDialogProps> = ({ open, onOpenChange, me, onSignOut }) => {
  const { t } = useAppTranslation('chat');
  const { canManage } = useClubActions();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content data-club="neutral" title={t('settings.title')}>
        <div className="flex flex-col gap-8">
          <Conditional.If condition={canManage}>
            <section className="flex flex-col gap-4">
              <h3 className={SECTION}>{t('settings.profile')}</h3>
              <ProfileFields me={me} />
            </section>
          </Conditional.If>
          <section className="flex flex-col gap-4">
            <h3 className={SECTION}>{t('notify.title')}</h3>
            <NotificationFields />
          </section>
          <section className={ROW}>
            <h3 className={SECTION}>{t('settings.language')}</h3>
            <LanguageSwitcher />
          </section>
          <Conditional.If condition={!!onSignOut}>
            <Button variant="outline" onClick={onSignOut}>
              {t('list.signOut')}
            </Button>
          </Conditional.If>
        </div>
      </Dialog.Content>
    </Dialog>
  );
};

export default SettingsDialog;
