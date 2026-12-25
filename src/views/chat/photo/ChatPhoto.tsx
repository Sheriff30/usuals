import type { FC } from 'react';

import * as Dialog from '@radix-ui/react-dialog';

import { usePhotoUrlQuery } from '@hooks/queries';
import { useAppTranslation } from '@hooks/shared';

import { X } from 'lucide-react';

import type { PhotoDto } from '@app-types';

type ChatPhotoProps = { photo: PhotoDto; /** Who sent it and where, for a photo without a description. */ fallbackAlt: string };

const ChatPhoto: FC<ChatPhotoProps> = ({ photo, fallbackAlt }) => {
  const { t } = useAppTranslation('chat');
  const { data: url } = usePhotoUrlQuery(photo);

  const alt = photo.alt || fallbackAlt;

  return (
    <Dialog.Root>
      <Dialog.Trigger
        aria-label={t('photo.open', { alt })}
        className="focus-ring rounded-tile tablet:max-w-photo mt-2 block w-full cursor-zoom-in"
      >
        <img
          src={url}
          alt=""
          width={photo.width}
          height={photo.height}
          loading="lazy"
          style={{ aspectRatio: `${photo.width} / ${photo.height}` }}
          className="bg-surface-sunken rounded-tile h-auto w-full"
        />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="bg-shell fixed inset-0 z-50 opacity-95" />
        <Dialog.Content
          aria-describedby={undefined}
          className="ring-on-shell fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 p-4 outline-none"
        >
          <Dialog.Close
            aria-label={t('list.close')}
            className="focus-ring text-shell-text absolute end-3 top-3 flex size-11 items-center justify-center rounded-md"
          >
            <X aria-hidden="true" className="size-6" strokeWidth={1.75} />
          </Dialog.Close>
          <img src={url} alt={alt} className="max-h-[85dvh] max-w-full object-contain" />
          <Dialog.Title className="type-sm text-shell-text max-w-log text-center">{alt}</Dialog.Title>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export default ChatPhoto;
