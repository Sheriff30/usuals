import type { MessageForReadDto, WorkspaceForReadDto } from '@app-types';

export type BodyPart =
  | { type: 'text'; text: string }
  | { type: 'link'; text: string }
  | { type: 'person'; id: string }
  | { type: 'channel'; id: string };

const TOKEN = /(<[@#][\w-]+>|https?:\/\/[^\s<]+[^\s<.,:;"')\]!?])/;

/** Splits a message into text, links, and the people (`<@id>`) and channels (`<#id>`) it mentions. */
export const splitBody = (body: string): BodyPart[] =>
  body
    .split(TOKEN)
    .filter(Boolean)
    .map((text): BodyPart => {
      if (/^<@[\w-]+>$/.test(text)) return { type: 'person', id: text.slice(2, -1) };
      if (/^<#[\w-]+>$/.test(text)) return { type: 'channel', id: text.slice(2, -1) };
      return { type: TOKEN.test(text) ? 'link' : 'text', text };
    });

/** The message as it reads on screen, for announcing. A channel this person can't see stays unnamed. */
export function plainText(body: string, workspace: WorkspaceForReadDto, names: { person: string; channel: string }): string {
  const channels = workspace.clubs.flatMap((club) => club.channels);
  return splitBody(body)
    .map((part) => {
      if (part.type === 'person') return `@${workspace.people[part.id]?.displayName ?? names.person}`;
      if (part.type === 'channel') return channels.find((channel) => channel.id === part.id)?.name ?? names.channel;
      return part.text;
    })
    .join('');
}

const GROUP_MS = 5 * 60_000;

export type MessageRow = { message: MessageForReadDto; startsDay: boolean; startsNew: boolean; isGrouped: boolean };

const dayOf = (createdAt: string) => new Date(createdAt).toDateString();

/** Decides, for each message, whether a day or the "New" line starts above it and whether it joins the one before. */
export function toRows(messages: MessageForReadDto[], meId: string, lastReadAt: string | undefined): MessageRow[] {
  const firstNew = lastReadAt
    ? messages.find((message) => message.createdAt > lastReadAt && message.authorId !== meId && !message.delivery)?.id
    : undefined;

  return messages.map((message, index) => {
    const previous = messages[index - 1] as MessageForReadDto | undefined;
    const startsDay = !previous || dayOf(previous.createdAt) !== dayOf(message.createdAt);
    const startsNew = message.id === firstNew;
    const isGrouped =
      !startsDay &&
      !startsNew &&
      !!message.authorId &&
      previous.authorId === message.authorId &&
      Date.parse(message.createdAt) - Date.parse(previous.createdAt) <= GROUP_MS;
    return { message, startsDay, startsNew, isGrouped };
  });
}

/** Cuts a text where the searched words begin inside it, so they can be marked. */
export function highlight(text: string, terms: string): { text: string; isMatch: boolean }[] {
  const words = terms.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (!words.length) return [{ text, isMatch: false }];
  return text
    .split(new RegExp(`((?<![\\p{L}\\p{N}])(?:${words.join('|')}))`, 'iu'))
    .map((part, index) => ({ text: part, isMatch: index % 2 === 1 }))
    .filter((part) => part.text);
}
