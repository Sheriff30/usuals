import type {
  ChannelForCreateDto,
  ChatEvent,
  ClubForCreateDto,
  InvitedClubDto,
  MeetupForCreateDto,
  MessageForCreateDto,
  MessageForReadDto,
  NotifyLevel,
  PhotoDto,
  SearchResultDto,
  WorkspaceForReadDto,
} from '@app-types';

export const PAGE_SIZE = 50;

export type MessageRange =
  /** The newest page. */
  | { kind: 'latest' }
  /** The page before this message. */
  | { kind: 'before'; message: Pick<MessageForReadDto, 'id' | 'createdAt'> }
  /** Everything from this moment on. */
  | { kind: 'since'; at: string };

/** Running clubs and channels. Members only: a guest's club is ready-made. */
export type ClubActions = {
  createClub: (club: ClubForCreateDto) => Promise<string>;
  updateClub: (clubId: string, club: ClubForCreateDto) => Promise<void>;
  deleteClub: (clubId: string) => Promise<void>;
  leaveClub: (clubId: string) => Promise<void>;
  getInvitedClub: (code: string) => Promise<InvitedClubDto | null>;
  joinClub: (code: string) => Promise<string>;
  createChannel: (clubId: string, channel: ChannelForCreateDto) => Promise<string>;
  updateChannel: (channelId: string, channel: Pick<ChannelForCreateDto, 'name' | 'topic'>) => Promise<void>;
  deleteChannel: (channelId: string) => Promise<void>;
  joinChannel: (channelId: string) => Promise<void>;
  leaveChannel: (channelId: string) => Promise<void>;
  addToChannel: (channelId: string, personId: string) => Promise<void>;
  startDirectMessage: (clubId: string, personId: string) => Promise<string>;
  planMeetup: (channelId: string, meetup: MeetupForCreateDto) => Promise<void>;
  updateMeetup: (meetupId: string, meetup: MeetupForCreateDto) => Promise<void>;
  cancelMeetup: (meetupId: string, reason: string) => Promise<void>;
  updateProfile: (profile: { displayName: string; avatarSeed: string }) => Promise<void>;
};

/**
 * Where a chat's data lives. Members read and write through Supabase (memberSource); a guest has a copy in the browser
 * (guestSource) and never reaches the database. The screens only know this shape.
 */
export type ChatSource = {
  clubs: ClubActions | null;
  getWorkspace: () => Promise<WorkspaceForReadDto>;
  /** In time order, without replies; each message knows how many it has. */
  getMessages: (conversationId: string, range: MessageRange) => Promise<MessageForReadDto[]>;
  /** The message and its replies, in time order. */
  getThread: (conversationId: string, parentId: string) => Promise<MessageForReadDto[]>;
  search: (clubId: string, terms: string) => Promise<SearchResultDto[]>;
  /** Resolves with the stored message. Sending the same id again never stores it twice. */
  sendMessage: (message: MessageForCreateDto) => Promise<MessageForReadDto>;
  setReaction: (messageId: string, emoji: string, isOn: boolean) => Promise<void>;
  setGoing: (meetupId: string, isGoing: boolean) => Promise<void>;
  setNotify: (conversationId: string, level: NotifyLevel) => Promise<void>;
  markRead: (conversationId: string, at: string) => Promise<void>;
  uploadPhoto: (conversationId: string, photo: PreparedPhoto, onProgress: (share: number) => void) => Promise<PhotoDto>;
  /** A short-lived address for a stored photo. */
  getPhotoUrl: (path: string) => Promise<string>;
  sendTyping: (conversationId: string, parentId?: string) => void;
  /** Starts delivering events; the returned function stops. */
  connect: (workspace: WorkspaceForReadDto, emit: (event: ChatEvent) => void) => () => void;
};

export type PreparedPhoto = { blob: Blob; extension: 'jpg' | 'png' | 'webp' | 'gif'; width: number; height: number; alt: string };
