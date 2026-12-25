import type { FC, ReactNode } from 'react';

import { useAppTranslation } from '@hooks/shared';

import { Lock } from 'lucide-react';

import type { WorkspaceForReadDto } from '@app-types';

import { splitBody } from '../messageText';

type MessageBodyProps = { body: string; workspace: WorkspaceForReadDto; after?: ReactNode };

/** A message's text, with mentions as names and links as links. Never as markup: every part is plain text to React. */
const MessageBody: FC<MessageBodyProps> = ({ body, workspace, after }) => {
  const { t } = useAppTranslation('chat');

  const renderPart = (part: ReturnType<typeof splitBody>[number], index: number): ReactNode => {
    switch (part.type) {
      case 'person':
        return (
          <bdi key={index} className="bg-mention rounded-sm px-1 font-semibold">
            @{workspace.people[part.id]?.displayName ?? t('messages.formerMember')}
          </bdi>
        );
      case 'channel': {
        const channel = workspace.clubs.flatMap((club) => club.channels).find((item) => item.id === part.id);
        if (channel && !channel.isPrivate) {
          return (
            <bdi key={index} className="text-accent font-semibold">
              #{channel.name}
            </bdi>
          );
        }
        return (
          <bdi key={index} className="text-accent inline-flex items-baseline gap-1 font-semibold">
            <Lock aria-hidden="true" className="size-3.5 self-center" strokeWidth={2.25} />
            {channel?.name ?? t('messages.privateChannel')}
          </bdi>
        );
      }
      case 'link':
        return (
          <a
            key={index}
            href={part.text}
            target="_blank"
            rel="noreferrer nofollow"
            className="text-accent focus-ring rounded-sm break-all underline underline-offset-2"
          >
            {part.text}
          </a>
        );
      default:
        return part.text;
    }
  };

  return (
    <p dir="auto" className="type-base text-left break-words whitespace-pre-wrap rtl:text-right">
      {splitBody(body).map(renderPart)}
      {after}
    </p>
  );
};

export default MessageBody;
