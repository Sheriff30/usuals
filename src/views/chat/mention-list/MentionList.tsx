import type { FC } from 'react';

import { Conditional } from '@components/utils';

import { useAppTranslation } from '@hooks/shared';

import { cn } from '@utils';

import type { PersonForReadDto } from '@app-types';

import type { Mention } from '../mentions';
import { UserAvatar } from '../user-avatar';

type MentionListProps = {
  id: string;
  options: Mention[];
  activeIndex: number;
  people: Record<string, PersonForReadDto>;
  onPick: (mention: Mention) => void;
};

/** The composer keeps the focus and drives this list with the arrow keys. */
const MentionList: FC<MentionListProps> = ({ id, options, activeIndex, people, onPick }) => {
  const { t } = useAppTranslation('chat');

  return (
    <ul
      id={id}
      role="listbox"
      aria-label={t('composer.suggestions')}
      className="bg-canvas border-border elevation-lg absolute inset-x-0 bottom-full z-20 mb-2 max-w-sm rounded-lg border p-1.5"
    >
      {options.map((option, index) => (
        <li
          key={option.token}
          id={`${id}-${index}`}
          role="option"
          aria-selected={index === activeIndex}
          // Before the field loses focus.
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => onPick(option)}
          className={cn(
            'type-sm-strong text-fg flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md px-2.5',
            index === activeIndex && 'bg-surface-sunken',
          )}
        >
          <Conditional.If condition={!!option.personId}>
            <UserAvatar person={people[option.personId ?? '']} size="xs" />
          </Conditional.If>
          <bdi>{option.label}</bdi>
        </li>
      ))}
    </ul>
  );
};

export default MentionList;
