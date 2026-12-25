import type { FC, ReactNode } from 'react';

import * as Popover from '@radix-ui/react-popover';

import { useAppTranslation } from '@hooks/shared';

import type { ColorPair } from '@app-types';

import { EMOJI, type EmojiName } from '../emoji';

type EmojiPickerProps = {
  children: ReactNode;
  colorPair: ColorPair;
  onPick: (emoji: string) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

/** `children` is the button that opens it. */
const EmojiPicker: FC<EmojiPickerProps> = ({ children, colorPair, onPick, open, onOpenChange }) => {
  const { t } = useAppTranslation('chat');

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>{children}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          data-club={colorPair}
          aria-label={t('emojiPicker')}
          collisionPadding={12}
          sideOffset={6}
          className="bg-canvas border-border elevation-lg z-50 grid max-h-64 grid-cols-8 gap-0.5 overflow-y-auto rounded-lg border p-2 outline-none"
        >
          {(Object.keys(EMOJI) as EmojiName[]).map((name) => (
            <Popover.Close
              key={name}
              aria-label={t(`emoji.${name}`)}
              title={t(`emoji.${name}`)}
              onClick={() => onPick(EMOJI[name])}
              className="hover:bg-hover focus-ring flex size-9 cursor-pointer items-center justify-center rounded-md text-xl"
            >
              {EMOJI[name]}
            </Popover.Close>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
};

export default EmojiPicker;
