import { type FC, useEffect, useRef, useState } from 'react';

import { useAppTranslation } from '@hooks/shared';

import type { MessageForReadDto, WorkspaceForReadDto } from '@app-types';

import { plainText } from '../messageText';

type LiveAnnouncerProps = { messages: MessageForReadDto[]; workspace: WorkspaceForReadDto };

const BATCH_MS = 1500;

/**
 * Reads new messages out from its own hidden region: the list itself is never live, or its history would be read too.
 * Several in quick succession are announced as a count. Mount one per conversation (`key`).
 */
const LiveAnnouncer: FC<LiveAnnouncerProps> = ({ messages, workspace }) => {
  const { t } = useAppTranslation('chat');

  const announced = useRef(new Set(messages.map((message) => message.id)));

  const [text, setText] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      const fresh = messages.filter((message) => !announced.current.has(message.id));
      for (const message of fresh) announced.current.add(message.id);
      const others = fresh.filter((message) => message.authorId !== workspace.meId);
      const [first] = others;
      if (!first) return;
      const names = { person: t('messages.formerMember'), channel: t('messages.privateChannel') };
      setText(
        others.length === 1
          ? t('messages.announce', {
              name: workspace.people[first.authorId ?? '']?.displayName ?? names.person,
              body: plainText(first.body, workspace, names),
              interpolation: { escapeValue: false },
            })
          : t('messages.announceMany', { count: others.length }),
      );
    }, BATCH_MS);
    return () => clearTimeout(timer);
  }, [messages, workspace, t]);

  return (
    <div aria-live="polite" className="sr-only">
      {text}
    </div>
  );
};

export default LiveAnnouncer;
