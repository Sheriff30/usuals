import type { ClubForReadDto, WorkspaceForReadDto } from '@app-types';

import type { Conversation } from './conversation';

export type Mention = { label: string; token: string; personId?: string };

const MAX_SUGGESTIONS = 6;

/** The word being typed after an `@` or `#`, up to the cursor. */
export function openMention(text: string, cursor: number): { kind: '@' | '#'; query: string; start: number } | null {
  const match = /(?:^|\s)([@#])([^\s@#]*(?: [^\s@#]*)?)$/.exec(text.slice(0, cursor));
  return match ? { kind: match[1] as '@' | '#', query: match[2], start: cursor - match[2].length - 1 } : null;
}

/** Who and what can be mentioned here. In a private channel, only the people in it. */
export function suggestMentions(
  workspace: WorkspaceForReadDto,
  club: ClubForReadDto,
  conversation: Conversation,
  { kind, query }: { kind: '@' | '#'; query: string },
): Mention[] {
  const wanted = query.toLowerCase();
  const memberIds = conversation.isPrivate || conversation.person ? conversation.memberIds : club.memberIds;
  const options: Mention[] =
    kind === '@'
      ? memberIds
          .filter((id) => id !== workspace.meId)
          .flatMap((id) => workspace.people[id] ?? [])
          .map((person) => ({ label: `@${person.displayName}`, token: `<@${person.id}>`, personId: person.id }))
      : club.channels.filter((channel) => channel.isMember).map((channel) => ({ label: `#${channel.name}`, token: `<#${channel.id}>` }));
  return options
    .filter(({ label }) =>
      label
        .slice(1)
        .toLowerCase()
        .split(/[\s-]/)
        .some((_, index, words) => words.slice(index).join(' ').startsWith(wanted.replaceAll('-', ' '))),
    )
    .slice(0, MAX_SUGGESTIONS);
}

/** Swaps the names picked from the suggestions for tokens. Longest first, so "@Ann" never eats "@Anna". */
export const toTokens = (text: string, picked: Mention[]): string =>
  [...picked].sort((a, b) => b.label.length - a.label.length).reduce((result, { label, token }) => result.replaceAll(label, token), text);
