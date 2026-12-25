import type { FC } from 'react';

import * as Dialog from '@radix-ui/react-dialog';

import { Conditional } from '@components/utils';

import { useAppTranslation } from '@hooks/shared';

import { MessageCircle, Users, X } from 'lucide-react';

import type { ColorPair, PersonForReadDto } from '@app-types';

import { UserAvatar } from '../user-avatar';

type MembersPanelProps = {
  people: PersonForReadDto[];
  meId: string;
  colorPair: ColorPair;
  /** Missing for a guest, whose conversations are ready-made. */
  onMessage?: (personId: string) => void;
};

const PersonGroup: FC<Pick<MembersPanelProps, 'people' | 'meId' | 'onMessage'> & { title: string }> = ({
  title,
  people,
  meId,
  onMessage,
}) => {
  const { t } = useAppTranslation('chat');

  return (
    <Conditional.If condition={people.length > 0}>
      <section className="flex flex-col gap-1">
        <h3 className="type-display-xs text-meta px-3 pb-2">
          {title} <span dir="ltr">{people.length}</span>
        </h3>
        <ul>
          {people.map((person) => (
            <li key={person.id} className="flex items-center gap-3 px-3 py-2">
              <UserAvatar person={person} size="sm" presence={person.presence} />
              <span className="flex min-w-0 flex-col gap-1">
                <bdi className="type-sm-strong text-fg truncate leading-5">{person.displayName}</bdi>
                <span className="type-xs text-fg-muted truncate">
                  {[person.presence === 'away' && t('presence.away'), person.status?.text].filter(Boolean).join(' · ')}
                </span>
              </span>
              <Conditional.If condition={!!onMessage && person.id !== meId}>
                <Dialog.Close
                  aria-label={t('people.messagePerson', { name: person.displayName })}
                  title={t('people.message')}
                  onClick={() => onMessage?.(person.id)}
                  className="text-fg-muted hover:bg-hover focus-ring ms-auto flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md"
                >
                  <MessageCircle aria-hidden="true" className="size-5" strokeWidth={1.75} />
                </Dialog.Close>
              </Conditional.If>
            </li>
          ))}
        </ul>
      </section>
    </Conditional.If>
  );
};

/** The people in a conversation, grouped by who is around. */
const MembersPanel: FC<MembersPanelProps> = ({ people, meId, colorPair, onMessage }) => {
  const { t } = useAppTranslation('chat');

  const sorted = [...people].sort((a, b) => a.displayName.localeCompare(b.displayName));

  return (
    <Dialog.Root>
      <Dialog.Trigger
        aria-label={t('members.open', { count: people.length })}
        title={t('members.title')}
        className="text-fg-muted max-tablet:text-on-club max-tablet:size-11 hover:bg-hover max-tablet:hover:bg-club-active focus-ring type-sm flex h-9 items-center justify-center gap-1.5 rounded-md px-2"
      >
        <Users aria-hidden="true" className="size-5" strokeWidth={1.75} />
        <span dir="ltr" className="max-tablet:hidden min-w-4">
          {people.length}
        </span>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay data-club={colorPair} className="bg-overlay fixed inset-0 z-40" />
        <Dialog.Content
          data-club={colorPair}
          aria-describedby={undefined}
          className="bg-canvas border-border elevation-lg fixed inset-y-0 end-0 z-50 flex w-80 max-w-full flex-col border-s outline-none"
        >
          <div className="border-border flex items-center justify-between border-b py-3 ps-6 pe-3">
            <Dialog.Title className="type-display-md text-fg">{t('members.title')}</Dialog.Title>
            <Dialog.Close
              aria-label={t('list.close')}
              className="text-fg-muted hover:bg-hover focus-ring flex size-11 items-center justify-center rounded-md"
            >
              <X aria-hidden="true" className="size-5" strokeWidth={1.75} />
            </Dialog.Close>
          </div>
          <div className="flex flex-col gap-6 overflow-y-auto px-3 py-5">
            <PersonGroup
              title={t('presence.online')}
              people={sorted.filter((person) => person.presence !== 'offline')}
              meId={meId}
              onMessage={onMessage}
            />
            <PersonGroup
              title={t('presence.offline')}
              people={sorted.filter((person) => person.presence === 'offline')}
              meId={meId}
              onMessage={onMessage}
            />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export default MembersPanel;
