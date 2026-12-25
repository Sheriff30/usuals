import { type FC, useState } from 'react';
import { useNavigate } from 'react-router';

import { DropdownMenu } from '@components/ui';

import { ConfirmDialog } from '@components/shared';
import { Conditional } from '@components/utils';

import { useClubActions, useMyActions } from '@hooks/mutations';
import { useAppTranslation } from '@hooks/shared';

import { AtSign, Bell, BellOff, LogOut, MoreVertical, Pencil, Trash2, UserPlus } from 'lucide-react';

import type { ClubForReadDto, NotifyLevel, WorkspaceForReadDto } from '@app-types';

import { ChannelDialog } from '../channel-dialog';
import type { Conversation } from '../conversation';
import { PeopleDialog } from '../people-dialog';

type ChannelMenuProps = {
  workspace: WorkspaceForReadDto;
  club: ClubForReadDto;
  conversation: Conversation;
  basePath: string;
};

const LEVELS = [
  { level: 'all', Icon: Bell },
  { level: 'mentions', Icon: AtSign },
  { level: 'muted', Icon: BellOff },
] as const;

const TRIGGER =
  'text-fg-muted max-tablet:text-on-club max-tablet:size-11 hover:bg-hover max-tablet:hover:bg-club-active focus-ring flex size-9 cursor-pointer items-center justify-center rounded-md';

/** What this conversation may interrupt for, and what can be done with the channel. */
const ChannelMenu: FC<ChannelMenuProps> = ({ workspace, club, conversation, basePath }) => {
  const navigate = useNavigate();
  const { t } = useAppTranslation('chat');
  const { canManage, isBusy, run } = useClubActions();
  const { notify } = useMyActions(workspace.meId);

  const [open, setOpen] = useState<'edit' | 'add' | 'leave' | 'delete' | null>(null);

  const { id, name, title, notify: level } = conversation;
  const isChannel = !conversation.person;
  const canDelete = conversation.creatorId === workspace.meId || club.ownerId === workspace.meId;
  const others = club.memberIds
    .filter((personId) => !conversation.memberIds.includes(personId))
    .flatMap((personId) => workspace.people[personId] ?? []);
  const CurrentIcon = LEVELS.find((item) => item.level === level)?.Icon ?? Bell;

  const handleClose = () => setOpen(null);
  const handleLevel = (next: string) => notify(id, next as NotifyLevel, level);
  const handleAdd = (personId: string) => void run((clubs) => clubs.addToChannel(id, personId));
  const handleRemove = async () => {
    const removed = await run((clubs) => (open === 'delete' ? clubs.deleteChannel(id) : clubs.leaveChannel(id)));
    handleClose();
    if (removed) void navigate(`${basePath}/${club.id}`, { replace: true });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenu.Trigger aria-label={`${t('notify.title')}: ${t(`notify.${level}`)}`} title={t('notify.title')} className={TRIGGER}>
          <CurrentIcon aria-hidden="true" className="size-5" strokeWidth={1.75} />
        </DropdownMenu.Trigger>
        <DropdownMenu.Content align="end" data-club={club.colorPair}>
          <DropdownMenu.Label>{t('notify.title')}</DropdownMenu.Label>
          <DropdownMenu.RadioGroup value={level} onValueChange={handleLevel}>
            {LEVELS.map((item) => (
              <DropdownMenu.RadioItem key={item.level} value={item.level} className="h-auto min-h-11 py-2">
                <span className="flex min-w-0 flex-col gap-1">
                  {t(`notify.${item.level}`)}
                  <span className="type-xs text-fg-muted whitespace-normal">{t(`notify.${item.level}Hint`)}</span>
                </span>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu>

      <Conditional.If condition={canManage && isChannel}>
        <DropdownMenu>
          <DropdownMenu.Trigger aria-label={t('channelMenu.open', { name: title })} title={t('channelMenu.title')} className={TRIGGER}>
            <MoreVertical aria-hidden="true" className="size-5" strokeWidth={1.75} />
          </DropdownMenu.Trigger>
          <DropdownMenu.Content align="end" data-club={club.colorPair}>
            <DropdownMenu.Item onSelect={() => setOpen('add')}>
              <UserPlus aria-hidden="true" className="size-4.5" strokeWidth={1.75} />
              {t('channelMenu.add')}
            </DropdownMenu.Item>
            <DropdownMenu.Item onSelect={() => setOpen('edit')}>
              <Pencil aria-hidden="true" className="size-4.5" strokeWidth={1.75} />
              {t('channelMenu.edit')}
            </DropdownMenu.Item>
            <DropdownMenu.Separator />
            <DropdownMenu.Item onSelect={() => setOpen('leave')}>
              <LogOut aria-hidden="true" className="size-4.5 rtl:-scale-x-100" strokeWidth={1.75} />
              {t('channelMenu.leave')}
            </DropdownMenu.Item>
            <Conditional.If condition={canDelete}>
              <DropdownMenu.Item onSelect={() => setOpen('delete')}>
                <Trash2 aria-hidden="true" className="size-4.5" strokeWidth={1.75} />
                {t('channelMenu.delete')}
              </DropdownMenu.Item>
            </Conditional.If>
          </DropdownMenu.Content>
        </DropdownMenu>
      </Conditional.If>

      <ChannelDialog
        open={open === 'edit'}
        onOpenChange={handleClose}
        club={club}
        basePath={basePath}
        channel={{ id, name, topic: conversation.topic, isPrivate: conversation.isPrivate }}
      />
      <PeopleDialog
        open={open === 'add'}
        onOpenChange={handleClose}
        colorPair={club.colorPair}
        title={t('channelMenu.addTitle', { name: title })}
        people={others}
        actionLabel={t('channelMenu.addAction')}
        isBusy={isBusy}
        onPick={handleAdd}
      />
      <ConfirmDialog
        open={open === 'leave' || open === 'delete'}
        onOpenChange={handleClose}
        title={t(open === 'delete' ? 'channelMenu.deleteTitle' : 'channelMenu.leaveTitle', { name: title })}
        description={t(
          open === 'delete' ? 'channelMenu.deleteHint' : conversation.isPrivate ? 'channelMenu.leavePrivateHint' : 'channelMenu.leaveHint',
        )}
        confirmLabel={t(open === 'delete' ? 'channelMenu.delete' : 'channelMenu.leave')}
        cancelLabel={t('cancel')}
        onConfirm={handleRemove}
      />
    </>
  );
};

export default ChannelMenu;
