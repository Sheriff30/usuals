import type { RealtimeChannel } from '@supabase/supabase-js';

import { supabase } from '@api/config/SupabaseClient';

import type {
  ChatEvent,
  ClubForReadDto,
  ColorPair,
  CrestName,
  LinkPreviewDto,
  MessageForCreateDto,
  MessageForReadDto,
  NotifyLevel,
  PersonForReadDto,
  PhotoDto,
  PresenceStatus,
  ReactionDto,
  WorkspaceForReadDto,
} from '@app-types';

import { type ChatSource, type ClubActions, type MessageRange, PAGE_SIZE } from './chatSource';

const MESSAGE_COLUMNS = 'id, channel_id, author_id, parent_id, body, photos, link_preview, created_at';
/** The most a catch-up reads; anything older is still on screen from before. */
const CATCH_UP = 1000;
/** A message can be stored after one with a later time, so a catch-up starts a little early. */
const OVERLAP_MS = 10_000;
const TYPING_SECONDS = 4;
const AWAY_AFTER_MS = 5 * 60_000;
/** A routine reconnect must not show someone as offline. */
const GRACE_MS = 30_000;
const PHOTO_URL_SECONDS = 3600;
const DUPLICATE = '23505';

type MessageRow = {
  id: string;
  channel_id: string;
  author_id: string | null;
  parent_id: string | null;
  body: string;
  photos: unknown;
  link_preview: unknown;
  created_at: string;
};

const toMessage = (row: MessageRow): MessageForReadDto => {
  const photos = row.photos as PhotoDto[] | null;
  return {
    id: row.id,
    conversationId: row.channel_id,
    authorId: row.author_id,
    body: row.body,
    // One spelling of a time, so the order never depends on where a message came from.
    createdAt: new Date(row.created_at).toISOString(),
    ...(row.parent_id && { parentId: row.parent_id }),
    ...(photos?.length && { photos }),
    ...(!!row.link_preview && { linkPreview: row.link_preview as LinkPreviewDto }),
  };
};

/** What a query returned, or its error thrown: Supabase hands errors back rather than throwing them. */
async function result<T>(query: PromiseLike<{ data: T; error: unknown }>): Promise<NonNullable<T>> {
  const { data, error } = await query;
  if (error) throw error;
  return data as NonNullable<T>;
}

async function done(query: PromiseLike<{ error: unknown }>): Promise<void> {
  const { error } = await query;
  if (error) throw error;
}

async function getMeId(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (!data.session) throw new Error('No session');
  return data.session.user.id;
}

const groupBy = <T>(rows: T[], key: (row: T) => string): Map<string, T[]> => {
  const groups = new Map<string, T[]>();
  for (const row of rows) groups.set(key(row), [...(groups.get(key(row)) ?? []), row]);
  return groups;
};

async function getWorkspace(): Promise<WorkspaceForReadDto> {
  const meId = await getMeId();

  // Row level security limits every one of these to the clubs and channels this person is in.
  const [profiles, clubs, invites, clubMembers, channels, channelMembers, mine, meetups, rsvps] = await Promise.all([
    result(supabase.from('profiles').select('id, display_name, avatar_seed')),
    result(supabase.from('clubs').select('id, name, description, crest, color_pair, owner_id').order('created_at')),
    result(supabase.from('club_invites').select('club_id, code')),
    result(supabase.from('club_members').select('club_id, profile_id')),
    result(supabase.from('channels').select('id, club_id, kind, name, topic, is_private, created_by').order('created_at')),
    result(supabase.from('channel_members').select('channel_id, profile_id')),
    result(supabase.rpc('my_channels')),
    result(
      supabase
        .from('meetups')
        .select('id, channel_id, organizer_id, title, place, measure, starts_at, time_zone, canceled_reason')
        .order('created_at', { ascending: false }),
    ),
    result(supabase.from('meetup_rsvps').select('meetup_id, profile_id').order('created_at')),
  ]);

  const people: Record<string, PersonForReadDto> = Object.fromEntries(
    profiles.map((row) => [row.id, { id: row.id, displayName: row.display_name, avatarSeed: row.avatar_seed, presence: 'offline' }]),
  );
  const inChannel = groupBy(channelMembers, (row) => row.channel_id);
  const going = groupBy(rsvps, (row) => row.meetup_id);
  const states = new Map(mine.map((row) => [row.channel_id, row]));
  const readState = (id: string) => {
    const state = states.get(id);
    return {
      unread: state?.unread ?? 0,
      mentions: state?.mentions ?? 0,
      notify: (state?.notify ?? 'all') as NotifyLevel,
      ...(state && { lastReadAt: new Date(state.last_read_at).toISOString() }),
    };
  };
  // Newest first: a channel shows only the last one planned.
  const latest = new Map([...meetups].reverse().map((row) => [row.channel_id, row]));

  return {
    meId,
    people,
    clubs: clubs.map((club): ClubForReadDto => {
      const own = channels.filter((row) => row.club_id === club.id);
      const membersOf = (id: string) => (inChannel.get(id) ?? []).map((row) => row.profile_id);
      return {
        id: club.id,
        name: club.name,
        description: club.description,
        crest: club.crest as CrestName,
        colorPair: club.color_pair as ColorPair,
        ownerId: club.owner_id,
        inviteCode: invites.find((row) => row.club_id === club.id)?.code,
        memberIds: clubMembers.filter((row) => row.club_id === club.id).map((row) => row.profile_id),
        channels: own
          .filter((row) => row.kind === 'channel')
          .map((row) => ({
            id: row.id,
            name: row.name ?? '',
            topic: row.topic,
            isPrivate: row.is_private,
            isMember: states.has(row.id),
            creatorId: row.created_by,
            memberIds: membersOf(row.id),
            ...readState(row.id),
          })),
        directMessages: own
          .filter((row) => row.kind === 'direct')
          .map((row) => ({
            id: row.id,
            personId: membersOf(row.id).find((id) => id !== meId) ?? '',
            ...readState(row.id),
          })),
        meetups: own.flatMap((channel) => {
          const row = latest.get(channel.id);
          if (!row) return [];
          return {
            id: row.id,
            channelId: row.channel_id,
            organizerId: row.organizer_id,
            title: row.title,
            place: row.place,
            measure: row.measure,
            startsAt: new Date(row.starts_at).toISOString(),
            timeZone: row.time_zone,
            goingIds: (going.get(row.id) ?? []).map((rsvp) => rsvp.profile_id),
            ...(row.canceled_reason && { canceledReason: row.canceled_reason }),
          };
        }),
      };
    }),
  };
}

const CHUNK = 100;

/** Reads in parts, so the list of ids never makes the address too long. */
async function inChunks<T>(ids: string[], read: (ids: string[]) => Promise<T[]>): Promise<T[]> {
  const parts = Array.from({ length: Math.ceil(ids.length / CHUNK) }, (_, index) => ids.slice(index * CHUNK, (index + 1) * CHUNK));
  return (await Promise.all(parts.map(read))).flat();
}

/** Adds each message's reactions and, for messages of the main conversation, what its thread holds. */
async function withDetails(rows: MessageRow[], hasThreads: boolean): Promise<MessageForReadDto[]> {
  const ids = rows.map((row) => row.id);
  const [reactions, replies] = await Promise.all([
    inChunks(ids, (part) =>
      result(supabase.from('reactions').select('message_id, profile_id, emoji').in('message_id', part).order('created_at')),
    ),
    hasThreads
      ? inChunks(ids, (part) =>
          result(supabase.from('messages').select('id, parent_id, author_id, created_at').in('parent_id', part).order('created_at')),
        )
      : [],
  ]);
  const reactionsOf = groupBy(reactions, (row) => row.message_id);
  const repliesOf = groupBy(replies, (row) => row.parent_id ?? '');

  return rows.map((row) => {
    const grouped: ReactionDto[] = [];
    for (const { emoji, profile_id } of reactionsOf.get(row.id) ?? []) {
      const same = grouped.find((reaction) => reaction.emoji === emoji);
      if (same) same.personIds.push(profile_id);
      else grouped.push({ emoji, personIds: [profile_id] });
    }
    const thread = repliesOf.get(row.id);
    return {
      ...toMessage(row),
      reactions: grouped,
      ...(thread && {
        thread: {
          replyIds: thread.map((reply) => reply.id),
          personIds: [...new Set(thread.flatMap((reply) => reply.author_id ?? []))],
          lastAt: new Date(thread[thread.length - 1].created_at).toISOString(),
        },
      }),
    };
  });
}

async function getMessages(conversationId: string, range: MessageRange): Promise<MessageForReadDto[]> {
  let query = supabase
    .from('messages')
    .select(MESSAGE_COLUMNS)
    .eq('channel_id', conversationId)
    .is('parent_id', null)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(range.kind === 'since' ? CATCH_UP : PAGE_SIZE);
  if (range.kind === 'since') query = query.gte('created_at', new Date(Date.parse(range.at) - OVERLAP_MS).toISOString());
  if (range.kind === 'before') {
    const { id, createdAt } = range.message;
    query = query.or(`created_at.lt."${createdAt}",and(created_at.eq."${createdAt}",id.lt.${id})`);
  }
  return withDetails((await result(query)).reverse(), true);
}

async function getThread(_: string, parentId: string): Promise<MessageForReadDto[]> {
  const rows = await result(
    supabase.from('messages').select(MESSAGE_COLUMNS).or(`id.eq.${parentId},parent_id.eq.${parentId}`).order('created_at').limit(CATCH_UP),
  );
  return withDetails(rows, false);
}

/** Asks the app's server to look at the first link. The preview comes back to everyone as an event, or not at all. */
async function requestPreview(message: MessageForReadDto): Promise<void> {
  if (!/https?:\/\//.test(message.body)) return;
  const { data } = await supabase.auth.getSession();
  await fetch('/api/link-preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}` },
    body: JSON.stringify({ messageId: message.id }),
  });
}

async function sendMessage({ id, conversationId, parentId, body, photos = [] }: MessageForCreateDto): Promise<MessageForReadDto> {
  const { error } = await supabase
    .from('messages')
    .insert({ id, channel_id: conversationId, author_id: await getMeId(), parent_id: parentId ?? null, body, photos });
  // A retry of a message that did arrive: it is stored already, so read it back.
  if (error && error.code !== DUPLICATE) throw error;
  const message = toMessage(await result(supabase.from('messages').select(MESSAGE_COLUMNS).eq('id', id).single()));
  // The message is sent; a preview that can't be had leaves a plain link.
  requestPreview(message).catch(() => undefined);
  return message;
}

async function setReaction(messageId: string, emoji: string, isOn: boolean): Promise<void> {
  const row = { message_id: messageId, profile_id: await getMeId(), emoji };
  if (!isOn) return done(supabase.from('reactions').delete().match(row));
  const { error } = await supabase.from('reactions').insert(row);
  if (error && error.code !== DUPLICATE) throw error;
}

async function setGoing(meetupId: string, isGoing: boolean): Promise<void> {
  const row = { meetup_id: meetupId, profile_id: await getMeId() };
  if (!isGoing) return done(supabase.from('meetup_rsvps').delete().match(row));
  const { error } = await supabase.from('meetup_rsvps').insert(row);
  if (error && error.code !== DUPLICATE) throw error;
}

/** Straight to storage, with a signed address. XMLHttpRequest, because fetch doesn't report progress. */
const uploadPhoto: ChatSource['uploadPhoto'] = async (conversationId, { blob, extension, width, height, alt }, onProgress) => {
  const path = `${conversationId}/${crypto.randomUUID()}.${extension}`;
  const { signedUrl } = await result(supabase.storage.from('photos').createSignedUploadUrl(path));

  await new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('PUT', signedUrl);
    request.setRequestHeader('Content-Type', blob.type);
    request.upload.onprogress = (event) => event.lengthComputable && onProgress(event.loaded / event.total);
    request.onload = () => (request.status < 300 ? resolve() : reject(new Error(`Upload failed: ${request.status}`)));
    request.onerror = () => reject(new Error('Upload failed'));
    request.send(blob);
  });
  return { path, width, height, alt };
};

const clubs: ClubActions = {
  createClub: ({ name, description, crest, colorPair }) =>
    result(
      supabase.rpc('create_club', {
        club_name: name,
        club_description: description,
        club_crest: crest,
        club_color_pair: colorPair,
      }),
    ),
  updateClub: (id, { name, description, crest, colorPair }) =>
    done(supabase.from('clubs').update({ name, description, crest, color_pair: colorPair }).eq('id', id).select('id').single()),
  deleteClub: (id) => done(supabase.from('clubs').delete().eq('id', id).select('id').single()),
  leaveClub: (id) => done(supabase.rpc('leave_club', { target_club: id })),
  getInvitedClub: async (code) => {
    const [club] = await result(supabase.rpc('invited_club', { invite_code: code }));
    return club
      ? {
          id: club.id,
          name: club.name,
          description: club.description,
          crest: club.crest as CrestName,
          colorPair: club.color_pair as ColorPair,
          memberCount: club.member_count,
          isMember: club.is_member,
        }
      : null;
  },
  joinClub: (code) => result(supabase.rpc('join_club', { invite_code: code })),
  createChannel: (clubId, { name, topic, isPrivate }) =>
    result(
      supabase.rpc('create_channel', {
        target_club: clubId,
        channel_name: name,
        channel_topic: topic,
        make_private: isPrivate,
      }),
    ),
  updateChannel: (id, { name, topic }) => done(supabase.from('channels').update({ name, topic }).eq('id', id).select('id').single()),
  deleteChannel: (id) => done(supabase.from('channels').delete().eq('id', id).select('id').single()),
  joinChannel: (id) => done(supabase.rpc('join_channel', { target_channel: id })),
  leaveChannel: (id) => done(supabase.rpc('leave_channel', { target_channel: id })),
  addToChannel: (id, personId) => done(supabase.rpc('add_to_channel', { target_channel: id, new_member: personId })),
  startDirectMessage: (clubId, personId) => result(supabase.rpc('start_direct_message', { target_club: clubId, other_person: personId })),
  planMeetup: async (channelId, { startsAt, timeZone, ...meetup }) => {
    const meId = await getMeId();
    const id = crypto.randomUUID();
    await done(
      supabase
        .from('meetups')
        .insert({ id, channel_id: channelId, organizer_id: meId, starts_at: startsAt, time_zone: timeZone, ...meetup }),
    );
    // Whoever plans it is going.
    await setGoing(id, true);
  },
  updateMeetup: (id, { startsAt, timeZone, ...meetup }) =>
    done(
      supabase
        .from('meetups')
        .update({ starts_at: startsAt, time_zone: timeZone, ...meetup })
        .eq('id', id)
        .select('id')
        .single(),
    ),
  cancelMeetup: (id, reason) => done(supabase.from('meetups').update({ canceled_reason: reason }).eq('id', id).select('id').single()),
  updateProfile: async ({ displayName, avatarSeed }) =>
    done(
      supabase
        .from('profiles')
        .update({ display_name: displayName, avatar_seed: avatarSeed })
        .eq('id', await getMeId())
        .select('id')
        .single(),
    ),
};

/** The open typing topics, by conversation. */
const typingTopics = new Map<string, RealtimeChannel>();
let myId = '';

/** Follows who is around in one club, and says so about me: online, or away after a while without a touch or a key. */
function watchPresence(clubId: string, memberIds: string[], meId: string, emit: (event: ChatEvent) => void) {
  const topic = supabase.channel(`club:${clubId}`, { config: { private: true, presence: { key: meId } } });
  const leaving = new Map<string, ReturnType<typeof setTimeout>>();
  const seen = new Set<string>();
  let mine: PresenceStatus = 'online';
  let isJoined = false;
  let idle: ReturnType<typeof setTimeout>;

  const say = (status: PresenceStatus) => {
    if (status === mine) return;
    mine = status;
    if (isJoined) void topic.track({ status });
  };
  const handleActivity = () => {
    clearTimeout(idle);
    idle = setTimeout(() => say('away'), AWAY_AFTER_MS);
    say('online');
  };
  const activity = ['pointerdown', 'pointermove', 'keydown', 'scroll'] as const;
  for (const name of activity) window.addEventListener(name, handleActivity, { passive: true, capture: true });
  handleActivity();

  topic
    .on('presence', { event: 'sync' }, () => {
      const state = topic.presenceState<{ status: PresenceStatus }>();
      const presence: Record<string, PresenceStatus> = {};
      for (const id of memberIds) {
        const devices = state[id];
        if (devices?.length) {
          clearTimeout(leaving.get(id));
          leaving.delete(id);
          seen.add(id);
          // Online on any device is online.
          presence[id] = devices.some((device) => device.status === 'online') ? 'online' : 'away';
        } else if (seen.has(id) && !leaving.has(id)) {
          leaving.set(
            id,
            setTimeout(() => {
              seen.delete(id);
              leaving.delete(id);
              emit({ type: 'presence', presence: { [id]: 'offline' } });
            }, GRACE_MS),
          );
        }
      }
      emit({ type: 'presence', presence });
    })
    .on('broadcast', { event: 'workspace' }, () => emit({ type: 'workspace' }))
    .subscribe((status) => {
      isJoined = status === 'SUBSCRIBED';
      if (isJoined) void topic.track({ status: mine });
    });

  return () => {
    clearTimeout(idle);
    for (const timer of leaving.values()) clearTimeout(timer);
    for (const name of activity) window.removeEventListener(name, handleActivity, { capture: true });
    void supabase.removeChannel(topic);
  };
}

function watchConversation(id: string, memberIds: string[], meId: string, emit: (event: ChatEvent) => void) {
  let wasJoined = false;
  const messages = supabase.channel(`channel:${id}`, { config: { private: true } });
  messages
    .on('broadcast', { event: 'message' }, ({ payload }) => emit({ type: 'message', message: toMessage(payload as MessageRow) }))
    .on('broadcast', { event: 'preview' }, ({ payload }) => {
      const { linkPreview } = toMessage(payload as MessageRow);
      if (linkPreview) emit({ type: 'preview', messageId: String(payload.id), preview: linkPreview });
    })
    .on('broadcast', { event: 'reaction' }, ({ payload }) =>
      emit({
        type: 'reaction',
        messageId: payload.message_id,
        emoji: payload.emoji,
        personId: payload.person_id,
        isOn: payload.on,
      }),
    )
    .on('broadcast', { event: 'rsvp' }, ({ payload }) =>
      emit({ type: 'rsvp', meetupId: payload.meetup_id, personId: payload.person_id, isGoing: payload.going }),
    )
    .on('broadcast', { event: 'workspace' }, () => emit({ type: 'workspace' }))
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        // On joining, and on every rejoin after a drop: read what arrived while nobody was listening.
        emit({ type: 'resync', conversationId: id });
        if (wasJoined) emit({ type: 'workspace' });
        wasJoined = true;
        emit({ type: 'connection', status: 'online' });
      } else if (status !== 'CLOSED') {
        emit({ type: 'connection', status: navigator.onLine ? 'reconnecting' : 'offline' });
      }
    });

  const typing = supabase.channel(`typing:${id}`, { config: { private: true } });
  typing
    .on('broadcast', { event: 'typing' }, ({ payload }) => {
      const personId = String(payload.person_id);
      if (!memberIds.includes(personId) || personId === meId) return;
      emit({ type: 'typing', conversationId: id, parentId: payload.parent_id, personId, seconds: TYPING_SECONDS });
    })
    .subscribe();
  typingTopics.set(id, typing);

  return () => {
    typingTopics.delete(id);
    void supabase.removeChannel(messages);
    void supabase.removeChannel(typing);
  };
}

const connect: ChatSource['connect'] = ({ meId, clubs: myClubs }, emit) => {
  myId = meId;
  const stops: (() => void)[] = [];
  let isStopped = false;

  const handleOffline = () => emit({ type: 'connection', status: 'offline' });
  const handleOnline = () => emit({ type: 'connection', status: 'reconnecting' });
  window.addEventListener('offline', handleOffline);
  window.addEventListener('online', handleOnline);

  const start = async () => {
    // Private topics are checked against this person's token when they are joined.
    await supabase.realtime.setAuth();
    if (isStopped) return;

    const personal = supabase.channel(`user:${meId}`, { config: { private: true } });
    personal
      .on('broadcast', { event: 'workspace' }, () => emit({ type: 'workspace' }))
      .on('broadcast', { event: 'read' }, ({ payload }) =>
        emit({ type: 'seen', conversationId: payload.channel_id, at: new Date(payload.read_at).toISOString() }),
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') emit({ type: 'connection', status: 'online' });
      });
    stops.push(() => void supabase.removeChannel(personal));

    for (const club of myClubs) {
      stops.push(watchPresence(club.id, club.memberIds, meId, emit));
      for (const channel of club.channels.filter((item) => item.isMember)) {
        stops.push(watchConversation(channel.id, channel.memberIds, meId, emit));
      }
      for (const direct of club.directMessages) stops.push(watchConversation(direct.id, [direct.personId], meId, emit));
    }
  };
  // Without a connection the app still reads and says it is reconnecting.
  start().catch(() => emit({ type: 'connection', status: 'reconnecting' }));

  return () => {
    isStopped = true;
    window.removeEventListener('offline', handleOffline);
    window.removeEventListener('online', handleOnline);
    for (const stop of stops) stop();
  };
};

export const memberSource: ChatSource = {
  clubs,
  getWorkspace,
  getMessages,
  getThread,
  search: async (clubId, terms) =>
    (await result(supabase.rpc('search_messages', { target_club: clubId, terms }))).map((row) => ({
      id: row.id,
      conversationId: row.channel_id,
      parentId: row.parent_id ?? undefined,
      authorId: row.author_id,
      body: row.body,
      createdAt: new Date(row.created_at).toISOString(),
    })),
  sendMessage,
  setReaction,
  setGoing,
  setNotify: async (id, notify) =>
    done(
      supabase
        .from('channel_members')
        .update({ notify })
        .match({ channel_id: id, profile_id: await getMeId() }),
    ),
  markRead: (id, at) => done(supabase.rpc('mark_read', { target_channel: id, read_at: at })),
  uploadPhoto,
  getPhotoUrl: async (path) => (await result(supabase.storage.from('photos').createSignedUrl(path, PHOTO_URL_SECONDS))).signedUrl,
  sendTyping: (id, parentId) =>
    void typingTopics.get(id)?.send({ type: 'broadcast', event: 'typing', payload: { person_id: myId, parent_id: parentId } }),
  connect,
};
