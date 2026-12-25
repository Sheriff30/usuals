export type PresenceStatus = 'online' | 'away' | 'offline';

export type CrestName = 'run' | 'game' | 'book' | 'film';

export type ColorPair = 'towpath' | 'slate' | 'oxblood' | 'petrol' | 'plum' | 'midnight' | 'lagoon' | 'cocoa';

/** What a channel may interrupt for: everything, mentions of me, or nothing. */
export type NotifyLevel = 'all' | 'mentions' | 'muted';

export type PersonForReadDto = {
  id: string;
  displayName: string;
  avatarSeed: string;
  presence: PresenceStatus;
  status?: { emoji: string; text: string };
};

export type MeetupForReadDto = {
  id: string;
  channelId: string;
  organizerId: string | null;
  title: string;
  place: string;
  startsAt: string;
  timeZone: string;
  measure: string;
  goingIds: string[];
  canceledReason?: string;
};

export type ReadStateDto = {
  unread: number;
  mentions: number;
  notify: NotifyLevel;
  /** Messages after this are new. Missing: nothing is marked as new. */
  lastReadAt?: string;
};

export type ChannelForReadDto = ReadStateDto & {
  id: string;
  name: string;
  topic: string;
  isPrivate: boolean;
  /** False for a public channel I could join. */
  isMember: boolean;
  creatorId: string | null;
  memberIds: string[];
};

export type DirectMessageForReadDto = ReadStateDto & {
  id: string;
  personId: string;
};

export type ClubForReadDto = {
  id: string;
  name: string;
  description: string;
  crest: CrestName;
  colorPair: ColorPair;
  ownerId: string;
  /** For members only: the end of the club's invite link. */
  inviteCode?: string;
  memberIds: string[];
  channels: ChannelForReadDto[];
  directMessages: DirectMessageForReadDto[];
  meetups: MeetupForReadDto[];
};

/** Everything the frame around a conversation shows: who I am, my clubs, and the people in them. */
export type WorkspaceForReadDto = {
  meId: string;
  people: Record<string, PersonForReadDto>;
  clubs: ClubForReadDto[];
};

/** A stored photo has a path, opened through a signed address; a sample or a guest's own has a url. */
export type PhotoDto = { path?: string; url?: string; width: number; height: number; alt: string };

export type LinkPreviewDto = {
  url: string;
  title: string;
  description?: string;
  siteName?: string;
  image?: { url: string; width?: number; height?: number };
};

export type ReactionDto = { emoji: string; personIds: string[] };

export type ThreadSummaryDto = { replyIds: string[]; personIds: string[]; lastAt: string };

export type MessageForReadDto = {
  id: string;
  conversationId: string;
  /** The message this one replies to, in a thread. */
  parentId?: string;
  /** Null once the author's account is gone. */
  authorId: string | null;
  body: string;
  createdAt: string;
  isEdited?: boolean;
  photos?: PhotoDto[];
  linkPreview?: LinkPreviewDto;
  reactions?: ReactionDto[];
  thread?: ThreadSummaryDto;
  /** Only on this device, until the server confirms the message. */
  delivery?: 'sending' | 'failed';
};

export type MessageForCreateDto = {
  id: string;
  conversationId: string;
  parentId?: string;
  body: string;
  photos?: PhotoDto[];
};

export type SearchResultDto = Pick<MessageForReadDto, 'id' | 'conversationId' | 'parentId' | 'authorId' | 'body' | 'createdAt'>;

export type ClubForCreateDto = { name: string; description: string; crest: CrestName; colorPair: ColorPair };

export type ChannelForCreateDto = { name: string; topic: string; isPrivate: boolean };

export type MeetupForCreateDto = { title: string; place: string; measure: string; startsAt: string; timeZone: string };

export type InvitedClubDto = ClubForCreateDto & { id: string; memberCount: number; isMember: boolean };

export type ConnectionStatus = 'online' | 'offline' | 'reconnecting';

/** Everything that can happen while someone is looking. Real-time events and the guest script both arrive as these. */
export type ChatEvent =
  | { type: 'message'; message: MessageForReadDto }
  | { type: 'preview'; messageId: string; preview: LinkPreviewDto }
  | { type: 'typing'; conversationId: string; parentId?: string; personId: string; seconds: number }
  | { type: 'presence'; presence: Record<string, PresenceStatus> }
  | { type: 'reaction'; messageId: string; emoji: string; personId: string; isOn: boolean }
  | { type: 'rsvp'; meetupId: string; personId: string; isGoing: boolean }
  | { type: 'opened'; conversationId: string }
  /** The reader has seen everything up to `at`, here or on another device. */
  | { type: 'seen'; conversationId: string; at: string }
  | { type: 'notify'; conversationId: string; level: NotifyLevel }
  | { type: 'connection'; status: ConnectionStatus }
  /** Clubs, channels, members or meet-ups changed: read them again. */
  | { type: 'workspace' }
  /** Events may have been missed: read this conversation again. */
  | { type: 'resync'; conversationId: string };

export type TypingDto = { conversationId: string; parentId?: string; personId: string; until: number };
