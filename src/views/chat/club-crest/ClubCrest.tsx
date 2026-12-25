import type { ComponentProps, ComponentType, FC, SVGProps } from 'react';

import { cn } from '@utils';

import { BookOpen, Film, Gamepad2 } from 'lucide-react';
import { RunCrest } from '@assets/icons';

import type { CrestName } from '@app-types';

type ClubCrestProps = Omit<ComponentProps<'span'>, 'children'> & { crest: CrestName };

const ICONS: Record<CrestName, ComponentType<SVGProps<SVGSVGElement>>> = {
  run: RunCrest,
  game: Gamepad2,
  book: BookOpen,
  film: Film,
};

const ClubCrest: FC<ClubCrestProps> = ({ crest, className, ...props }) => {
  const Icon = ICONS[crest];

  return (
    <span
      data-slot="club-crest"
      aria-hidden="true"
      className={cn('inline-flex shrink-0 items-center justify-center [&_svg]:size-5', className)}
      {...props}
    >
      <Icon strokeWidth={2.25} />
    </span>
  );
};

export default ClubCrest;
