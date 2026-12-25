import type { ClubForReadDto, MeetupForReadDto, NotifyLevel, PersonForReadDto, WorkspaceForReadDto } from '@app-types';

/** A channel or a direct message, as the conversation screen needs it. */
export type Conversation = {
  id: string;
  name: string;
  topic: string;
  /** How it is written in a sentence: "#thursday-run", or a person's name. */
  title: string;
  isPrivate: boolean;
  memberIds: string[];
  creatorId: string | null;
  notify: NotifyLevel;
  lastReadAt?: string;
  person?: PersonForReadDto;
  meetup?: MeetupForReadDto;
};

export function findConversation(workspace: WorkspaceForReadDto, club: ClubForReadDto, id: string): Conversation | undefined {
  const channel = club.channels.find((item) => item.id === id && item.isMember);
  if (channel) {
    return { ...channel, title: `#${channel.name}`, meetup: club.meetups.find((meetup) => meetup.channelId === id) };
  }
  const direct = club.directMessages.find((item) => item.id === id);
  const person = direct && workspace.people[direct.personId];
  if (!direct || !person) return undefined;
  return {
    id,
    name: person.displayName,
    title: person.displayName,
    topic: person.status?.text ?? '',
    isPrivate: false,
    memberIds: [workspace.meId, person.id],
    creatorId: null,
    notify: direct.notify,
    lastReadAt: direct.lastReadAt,
    person,
  };
}
