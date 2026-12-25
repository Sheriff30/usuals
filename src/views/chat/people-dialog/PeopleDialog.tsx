import { type FC, useState } from 'react';

import { Button, Dialog, Input } from '@components/ui';

import { Conditional } from '@components/utils';

import { useAppTranslation } from '@hooks/shared';

import type { ColorPair, PersonForReadDto } from '@app-types';

import { UserAvatar } from '../user-avatar';

type PeopleDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  colorPair: ColorPair;
  title: string;
  people: PersonForReadDto[];
  actionLabel: string;
  isBusy: boolean;
  onPick: (personId: string) => void;
};

/** Picks one of the club's people: to add to a channel, or to message. */
const PeopleDialog: FC<PeopleDialogProps> = ({ open, onOpenChange, colorPair, title, people, actionLabel, isBusy, onPick }) => {
  const { t } = useAppTranslation('chat');

  const [filter, setFilter] = useState('');

  const shown = people
    .filter((person) => person.displayName.toLowerCase().includes(filter.trim().toLowerCase()))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content data-club={colorPair} title={title}>
        <Input
          type="search"
          value={filter}
          aria-label={t('people.filter')}
          placeholder={t('people.filter')}
          onChange={(event) => setFilter(event.target.value)}
        />
        <ul className="flex max-h-80 min-h-40 flex-col overflow-y-auto">
          {shown.map((person) => (
            <li key={person.id} className="flex items-center gap-3 py-2">
              <UserAvatar person={person} size="sm" presence={person.presence} />
              <bdi className="type-sm-strong text-fg grow truncate leading-5">{person.displayName}</bdi>
              <Button
                variant="outline"
                disabled={isBusy}
                aria-label={`${actionLabel}: ${person.displayName}`}
                onClick={() => onPick(person.id)}
              >
                {actionLabel}
              </Button>
            </li>
          ))}
          <Conditional.If condition={shown.length === 0}>
            <li className="type-sm text-fg-muted py-6 text-center">{t('people.none')}</li>
          </Conditional.If>
        </ul>
      </Dialog.Content>
    </Dialog>
  );
};

export default PeopleDialog;
