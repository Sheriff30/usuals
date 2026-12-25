import { type FC, useState } from 'react';
import { useNavigate } from 'react-router';

import { DropdownMenu } from '@components/ui';

import { ConfirmDialog } from '@components/shared';
import { Conditional } from '@components/utils';

import { useClubActions } from '@hooks/mutations';
import { useAppTranslation, useToast } from '@hooks/shared';

import { FULL_ROUTES_PATH } from '@routes';

import { ChevronDown, Link2, LogOut, Pencil, Trash2 } from 'lucide-react';

import type { ClubForReadDto } from '@app-types';

import { ClubDialog } from '../club-dialog';

type ClubMenuProps = { club: ClubForReadDto; isOwner: boolean; basePath: string };

const ClubMenu: FC<ClubMenuProps> = ({ club, isOwner, basePath }) => {
  const navigate = useNavigate();
  const { t } = useAppTranslation('chat');
  const { toast } = useToast();
  const { run } = useClubActions();

  const [isEditing, setIsEditing] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  const handleCopyInvite = () => {
    const link = `${window.location.origin}${FULL_ROUTES_PATH.JOIN.INDEX}/${club.inviteCode}`;
    navigator.clipboard.writeText(link).then(
      () => toast({ title: t('clubMenu.inviteCopied'), description: t('clubMenu.inviteHint'), tone: 'success' }),
      () => toast({ title: link, autoClose: false }),
    );
  };
  const handleEdit = () => setIsEditing(true);
  const handleAskLeave = () => setIsLeaving(true);
  const handleLeave = async () => {
    const left = await run((clubs) => (isOwner ? clubs.deleteClub(club.id) : clubs.leaveClub(club.id)));
    setIsLeaving(false);
    if (left) void navigate(basePath, { replace: true });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenu.Trigger
          aria-label={t('clubMenu.open', { club: club.name })}
          className="text-on-club-muted hover:text-on-club hover:bg-club-deep focus-ring ms-auto flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md"
        >
          <ChevronDown aria-hidden="true" className="size-5" strokeWidth={1.75} />
        </DropdownMenu.Trigger>
        <DropdownMenu.Content align="end" data-club={club.colorPair}>
          <DropdownMenu.Item onSelect={handleCopyInvite}>
            <Link2 aria-hidden="true" className="size-4.5" strokeWidth={1.75} />
            {t('clubMenu.invite')}
          </DropdownMenu.Item>
          <Conditional.If condition={isOwner}>
            <DropdownMenu.Item onSelect={handleEdit}>
              <Pencil aria-hidden="true" className="size-4.5" strokeWidth={1.75} />
              {t('clubMenu.edit')}
            </DropdownMenu.Item>
          </Conditional.If>
          <DropdownMenu.Separator />
          <DropdownMenu.Item onSelect={handleAskLeave}>
            <Conditional>
              <Conditional.If condition={isOwner}>
                <Trash2 aria-hidden="true" className="size-4.5" strokeWidth={1.75} />
              </Conditional.If>
              <Conditional.Else>
                <LogOut aria-hidden="true" className="size-4.5 rtl:-scale-x-100" strokeWidth={1.75} />
              </Conditional.Else>
            </Conditional>
            {t(isOwner ? 'clubMenu.delete' : 'clubMenu.leave')}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu>

      <ClubDialog open={isEditing} onOpenChange={setIsEditing} basePath={basePath} club={club} />
      <ConfirmDialog
        open={isLeaving}
        onOpenChange={setIsLeaving}
        title={t(isOwner ? 'clubMenu.deleteTitle' : 'clubMenu.leaveTitle', { club: club.name })}
        description={t(isOwner ? 'clubMenu.deleteHint' : 'clubMenu.leaveHint')}
        confirmLabel={t(isOwner ? 'clubMenu.delete' : 'clubMenu.leave')}
        cancelLabel={t('cancel')}
        onConfirm={handleLeave}
      />
    </>
  );
};

export default ClubMenu;
