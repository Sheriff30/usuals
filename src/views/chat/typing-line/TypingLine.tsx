import type { ComponentProps, FC } from 'react';

import { Conditional } from '@components/utils';

import { useTypingQuery } from '@hooks/queries';
import { useAppTranslation } from '@hooks/shared';

import { cn } from '@utils';

import type { PersonForReadDto } from '@app-types';

type TypingLineProps = Omit<ComponentProps<'div'>, 'children'> & {
  parentId?: string;
  conversationId: string;
  people: Record<string, PersonForReadDto>;
};

/** Always takes its space, so the messages never move when someone starts typing. */
const TypingLine: FC<TypingLineProps> = ({ conversationId, parentId, people, className, ...props }) => {
  const { t } = useAppTranslation('chat');
  const { data: typing } = useTypingQuery(conversationId, parentId);

  const [a, b, c, ...others] = typing.map(({ personId }) => people[personId]?.displayName).filter(Boolean);
  const text = others.length
    ? t('typing.many')
    : c
      ? t('typing.three', { a, b, c })
      : b
        ? t('typing.two', { a, b })
        : a && t('typing.one', { a });

  return (
    <div className={cn('type-xs text-fg-muted flex h-7 shrink-0 items-center gap-2.5', className)} {...props}>
      <Conditional.If condition={!!text}>
        <span aria-hidden="true" className="bg-surface-sunken text-accent rounded-tile flex h-4.5 items-center gap-1 px-2">
          <span className="typing-dot size-1.5 rounded-full bg-current" />
          <span className="typing-dot size-1.5 rounded-full bg-current" />
          <span className="typing-dot size-1.5 rounded-full bg-current" />
        </span>
        {text}
      </Conditional.If>
    </div>
  );
};

export default TypingLine;
