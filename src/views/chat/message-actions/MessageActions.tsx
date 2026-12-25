import { type FC, useState } from 'react';

import * as Dialog from '@radix-ui/react-dialog';

import { Conditional } from '@components/utils';

import { useAppTranslation, useToast } from '@hooks/shared';

import { cn } from '@utils';

import { Copy, MessageSquareReply, SmilePlus } from 'lucide-react';

import type { ColorPair } from '@app-types';

import { EMOJI, QUICK_EMOJI } from '../emoji';
import { EmojiPicker } from '../emoji-picker';

type MessageActionsProps = {
  colorPair: ColorPair;
  /** The message as it reads, for copying and for the top of the sheet. */
  text: string;
  isSheetOpen: boolean;
  onSheetChange: (open: boolean) => void;
  onReact: (emoji: string) => void;
  /** Missing inside a thread, where everything is a reply. */
  onReply?: () => void;
};

const BAR_BUTTON = 'hover:bg-hover text-fg-muted focus-ring flex size-8 cursor-pointer items-center justify-center rounded-sm';
const SHEET_ROW = 'hover:bg-hover focus-ring type-base text-fg flex min-h-12 w-full items-center gap-3 rounded-md px-3 text-start';

/** What to do with a message: a bar on hover or focus, and a sheet after pressing and holding on a touch screen. */
const MessageActions: FC<MessageActionsProps> = ({ colorPair, text, isSheetOpen, onSheetChange, onReact, onReply }) => {
  const { t } = useAppTranslation('chat');
  const { toast } = useToast();

  const [isPicking, setIsPicking] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(text).then(
      () => toast({ title: t('actions.copied'), tone: 'success' }),
      () => toast({ title: t('actionFailed'), tone: 'danger' }),
    );
    onSheetChange(false);
  };
  const handleSheetReact = (emoji: string) => {
    onSheetChange(false);
    onReact(emoji);
  };
  const handleSheetReply = () => {
    onSheetChange(false);
    onReply?.();
  };

  return (
    <>
      <div
        className={cn(
          'bg-canvas border-card-edge elevation-md absolute end-3 -top-4 z-10 flex rounded-md border p-0.5 opacity-0 transition-opacity',
          'pointer-events-none focus-within:pointer-events-auto focus-within:opacity-100 pointer-fine:group-hover:pointer-events-auto pointer-fine:group-hover:opacity-100',
          'group-focus-visible:pointer-events-auto group-focus-visible:opacity-100',
          isPicking && 'pointer-events-auto opacity-100',
        )}
      >
        {QUICK_EMOJI.map((name) => (
          <button
            key={name}
            type="button"
            aria-label={t('actions.reactWith', { emoji: t(`emoji.${name}`) })}
            onClick={() => onReact(EMOJI[name])}
            className={cn(BAR_BUTTON, 'text-base')}
          >
            {EMOJI[name]}
          </button>
        ))}
        <EmojiPicker colorPair={colorPair} onPick={onReact} open={isPicking} onOpenChange={setIsPicking}>
          <button type="button" aria-label={t('actions.moreEmoji')} title={t('actions.moreEmoji')} className={BAR_BUTTON}>
            <SmilePlus aria-hidden="true" className="size-4.5" strokeWidth={1.75} />
          </button>
        </EmojiPicker>
        <Conditional.If condition={!!onReply}>
          <button type="button" aria-label={t('actions.reply')} title={t('actions.reply')} onClick={onReply} className={BAR_BUTTON}>
            <MessageSquareReply aria-hidden="true" className="size-4.5" strokeWidth={1.75} />
          </button>
        </Conditional.If>
        <button type="button" aria-label={t('actions.copy')} title={t('actions.copy')} onClick={handleCopy} className={BAR_BUTTON}>
          <Copy aria-hidden="true" className="size-4.5" strokeWidth={1.75} />
        </button>
      </div>

      <Dialog.Root open={isSheetOpen} onOpenChange={onSheetChange}>
        <Dialog.Portal>
          <Dialog.Overlay data-club={colorPair} className="bg-overlay fixed inset-0 z-40" />
          <Dialog.Content
            data-club={colorPair}
            aria-describedby={undefined}
            className="bg-canvas elevation-lg fixed inset-x-0 bottom-0 z-50 flex max-h-[80dvh] flex-col gap-3 overflow-y-auto rounded-t-lg p-4 pb-6 outline-none"
          >
            <span aria-hidden="true" className="bg-card-edge mx-auto h-1 w-10 rounded-full" />
            <Dialog.Title className="type-sm text-fg-muted border-card-edge line-clamp-2 border-s-2 ps-3">{text}</Dialog.Title>
            <div className="grid grid-cols-8 gap-1">
              {Object.entries(EMOJI)
                .slice(0, 16)
                .map(([name, emoji]) => (
                  <button
                    key={name}
                    type="button"
                    aria-label={t('actions.reactWith', { emoji: t(`emoji.${name}`) })}
                    onClick={() => handleSheetReact(emoji)}
                    className="hover:bg-hover focus-ring flex h-11 items-center justify-center rounded-md text-xl"
                  >
                    {emoji}
                  </button>
                ))}
            </div>
            <div className="border-border flex flex-col border-t pt-2">
              <Conditional.If condition={!!onReply}>
                <button type="button" onClick={handleSheetReply} className={SHEET_ROW}>
                  <MessageSquareReply aria-hidden="true" className="size-5" strokeWidth={1.75} />
                  {t('actions.reply')}
                </button>
              </Conditional.If>
              <button type="button" onClick={handleCopy} className={SHEET_ROW}>
                <Copy aria-hidden="true" className="size-5" strokeWidth={1.75} />
                {t('actions.copy')}
              </button>
              <Dialog.Close className={cn(SHEET_ROW, 'text-fg-muted')}>{t('list.close')}</Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
};

export default MessageActions;
