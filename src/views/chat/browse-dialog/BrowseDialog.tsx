import type { FC } from 'react';
import { useNavigate } from 'react-router';

import { Button, Dialog } from '@components/ui';

import { useClubActions } from '@hooks/mutations';
import { useAppTranslation } from '@hooks/shared';

import type { ClubForReadDto } from '@app-types';

type BrowseDialogProps = { open: boolean; onOpenChange: (open: boolean) => void; club: ClubForReadDto; basePath: string };

/** The club's public channels this person hasn't joined. */
const BrowseDialog: FC<BrowseDialogProps> = ({ open, onOpenChange, club, basePath }) => {
  const navigate = useNavigate();
  const { t } = useAppTranslation('chat');
  const { isBusy, run } = useClubActions();

  const handleJoin = async (id: string) => {
    if (!(await run((clubs) => clubs.joinChannel(id)))) return;
    onOpenChange(false);
    void navigate(`${basePath}/${club.id}/${id}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content data-club={club.colorPair} title={t('browse.title')}>
        <ul className="divide-border flex flex-col divide-y">
          {club.channels
            .filter((channel) => !channel.isMember)
            .map((channel) => (
              <li key={channel.id} className="flex items-center gap-4 py-3">
                <span className="flex min-w-0 grow flex-col gap-1">
                  <bdi className="type-sm-strong text-fg leading-5">#{channel.name}</bdi>
                  <span className="type-xs text-fg-muted truncate">{channel.topic}</span>
                </span>
                <Button disabled={isBusy} aria-label={`${t('browse.join')}: ${channel.name}`} onClick={() => handleJoin(channel.id)}>
                  {t('browse.join')}
                </Button>
              </li>
            ))}
        </ul>
      </Dialog.Content>
    </Dialog>
  );
};

export default BrowseDialog;
