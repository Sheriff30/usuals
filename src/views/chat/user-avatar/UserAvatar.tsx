import { type ComponentProps, type FC, useEffect, useState } from 'react';

import { Conditional } from '@components/utils';

import { cn } from '@utils';

import type { PersonForReadDto, PresenceStatus } from '@app-types';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg';

type UserAvatarProps = Omit<ComponentProps<'span'>, 'children'> & {
  person: PersonForReadDto | undefined;
  size?: AvatarSize;
  /** Draws the dot or ring. Say the status in words nearby: the mark is hidden from screen readers. */
  presence?: PresenceStatus;
  /** The colour behind the avatar, which edges the mark. */
  on?: 'club' | 'ground' | 'card';
};

const SIZE: Record<AvatarSize, string> = {
  xs: 'size-5 rounded-sm',
  sm: 'size-9 rounded-tile',
  md: 'size-8 rounded-tile tablet:size-10',
  lg: 'size-16 rounded-lg',
};

const EDGE = { club: 'border-club bg-club', ground: 'border-canvas bg-canvas', card: 'border-surface-sunken bg-surface-sunken' };

const TILES = ['cfe0e8', 'd9e6dc', 'ead7cf', 'f3e7b8'];

/** Drawings already made, by seed. The library is large, so it loads after the page has. */
const drawings = new Map<string, Promise<string>>();

const draw = (seed: string): Promise<string> => {
  const existing = drawings.get(seed);
  if (existing) return existing;
  const drawing = Promise.all([import('@dicebear/core'), import('@dicebear/notionists')]).then(([{ createAvatar }, style]) =>
    createAvatar(style, { seed, backgroundColor: TILES }).toDataUri(),
  );
  drawings.set(seed, drawing);
  return drawing;
};

const UserAvatar: FC<UserAvatarProps> = ({ person, size = 'md', presence, on = 'ground', className, ...props }) => {
  const seed = person?.avatarSeed;

  const [drawn, setDrawn] = useState<{ seed: string; uri: string } | null>(null);

  useEffect(() => {
    if (!seed) return;
    let current = true;
    draw(seed)
      .then((uri) => current && setDrawn({ seed, uri }))
      // The initial stays: a missing drawing is not worth a message.
      .catch(() => drawings.delete(seed));
    return () => {
      current = false;
    };
  }, [seed]);

  return (
    <span data-slot="user-avatar" aria-hidden="true" className={cn('relative inline-flex shrink-0', className)} {...props}>
      <span
        className={cn('bg-surface-sunken text-fg-muted type-xs-strong inline-flex items-center justify-center overflow-hidden', SIZE[size])}
      >
        <Conditional>
          <Conditional.If condition={!!drawn && drawn.seed === seed}>
            <img src={drawn?.uri} alt="" className="size-full" />
          </Conditional.If>
          <Conditional.Else>{person?.displayName.charAt(0)}</Conditional.Else>
        </Conditional>
      </span>

      <Conditional.If condition={presence === 'online' || presence === 'away'}>
        <span className={cn('absolute -end-1 -bottom-1 flex size-3 items-center justify-center rounded-full border-2', EDGE[on])}>
          <span
            className={cn(
              'size-full rounded-full',
              presence === 'online' ? 'bg-presence' : on === 'club' ? 'border-presence border-2' : 'border-fg-subtle border-2',
            )}
          />
        </span>
      </Conditional.If>
    </span>
  );
};

export default UserAvatar;
