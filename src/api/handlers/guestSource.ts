import type { ChatEvent, MessageForReadDto, WorkspaceForReadDto } from '@app-types';

import { addReply, setReaction } from './chatEvents';
import { type ChatSource, PAGE_SIZE } from './chatSource';

/** What scripts/guest/build-guest-data.ts writes to public/guest-data.json. Times are relative to `now`. */
export type GuestData = {
  now: string;
  start: { clubId: string; conversationId: string };
  workspace: WorkspaceForReadDto;
  messages: MessageForReadDto[];
  script: { at: number; event: ChatEvent }[];
};

export type GuestSource = ChatSource & { getStart: () => Promise<GuestData['start']> };

const TICK_MS = 250;

/** Moves every time by the same amount, so the run is always 45 minutes away when a guest arrives. */
export function rebaseTimes(data: GuestData, arrival: number): GuestData {
  const shift = arrival - Date.parse(data.now);
  const move = (value: string) => new Date(Date.parse(value) + shift).toISOString();
  const read = <T extends { lastReadAt?: string }>(item: T): T => ({
    ...item,
    lastReadAt: item.lastReadAt && move(item.lastReadAt),
  });

  return {
    ...data,
    messages: data.messages.map((message) => ({ ...message, createdAt: move(message.createdAt) })),
    workspace: {
      ...data.workspace,
      clubs: data.workspace.clubs.map((club) => ({
        ...club,
        channels: club.channels.map(read),
        directMessages: club.directMessages.map(read),
        meetups: club.meetups.map((meetup) => ({ ...meetup, startsAt: move(meetup.startsAt) })),
      })),
    },
  };
}

async function loadGuestData(): Promise<GuestData> {
  const response = await fetch('/guest-data.json');
  if (!response.ok) throw new Error(`Guest data: ${response.status}`);
  return rebaseTimes((await response.json()) as GuestData, Date.now());
}

/** The message as a guest reads it: names instead of ids, so a search never matches a hidden id. */
const searchable = (body: string, { people, clubs }: WorkspaceForReadDto) =>
  body
    .replaceAll(/<@([\w-]+)>/g, (_, id: string) => people[id]?.displayName ?? '')
    .replaceAll(/<#([\w-]+)>/g, (_, id: string) => {
      const channel = clubs.flatMap((club) => club.channels).find((item) => item.id === id);
      return !channel || channel.isPrivate ? 'private channel' : channel.name;
    })
    .toLowerCase();

/** One visit: nothing here is stored, so leaving or reloading starts fresh. */
export function createGuestSource(load: () => Promise<GuestData> = loadGuestData): GuestSource {
  let loading: Promise<GuestData> | undefined;
  const data = () => {
    loading ??= load().catch((error: unknown) => {
      // Let "Try again" try again.
      loading = undefined;
      throw error;
    });
    return loading;
  };
  // The script's clock: it stops while the tab is hidden and carries on afterwards. Each event plays once.
  let elapsed = 0;
  let next = 0;

  /** Keeps the guest's copy current for channels that have not been opened yet. */
  const record = ({ messages }: GuestData, event: ChatEvent) => {
    if (event.type === 'message') messages.push(event.message);
    if (event.type !== 'reaction') return;
    const index = messages.findIndex((message) => message.id === event.messageId);
    if (index < 0) return;
    const reactions = setReaction(messages[index].reactions ?? [], event.emoji, event.personId, event.isOn);
    messages[index] = { ...messages[index], reactions };
  };

  return {
    clubs: null,
    getStart: async () => (await data()).start,
    getWorkspace: async () => (await data()).workspace,

    getMessages: async (conversationId, range) => {
      const own = (await data()).messages.filter((message) => message.conversationId === conversationId);
      const main = own
        .filter((message) => !message.parentId)
        .map((parent) => own.filter((reply) => reply.parentId === parent.id).reduce(addReply, parent));
      if (range.kind === 'since') return main.filter((message) => message.createdAt >= range.at);
      return (range.kind === 'before' ? main.filter((message) => message.createdAt < range.message.createdAt) : main).slice(-PAGE_SIZE);
    },
    getThread: async (_, parentId) => (await data()).messages.filter((message) => message.id === parentId || message.parentId === parentId),

    search: async (clubId, terms) => {
      const { messages, workspace } = await data();
      const club = workspace.clubs.find((item) => item.id === clubId);
      const places = new Set([...(club?.channels ?? []), ...(club?.directMessages ?? [])].map((item) => item.id));
      const words = terms.toLowerCase().split(/\s+/).filter(Boolean);
      if (!words.length) return [];
      return messages
        .filter((message) => {
          if (!places.has(message.conversationId)) return false;
          const text = searchable(message.body, workspace);
          return words.every((word) => text.includes(word));
        })
        .toSorted((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
        .slice(0, PAGE_SIZE);
    },

    sendMessage: async (draft) => {
      const { messages, workspace } = await data();
      const message = { ...draft, authorId: workspace.meId, createdAt: new Date().toISOString() };
      messages.push(message);
      return message;
    },
    setReaction: async (messageId, emoji, isOn) => {
      const loaded = await data();
      record(loaded, { type: 'reaction', messageId, emoji, personId: loaded.workspace.meId, isOn });
    },
    setGoing: () => Promise.resolve(),
    setNotify: () => Promise.resolve(),
    markRead: () => Promise.resolve(),
    // The photo stays in this browser.
    uploadPhoto: (_, { blob, width, height, alt }, onProgress) => {
      onProgress(1);
      return Promise.resolve({ url: URL.createObjectURL(blob), width, height, alt });
    },
    getPhotoUrl: (path) => Promise.resolve(path),
    // Nobody else is there to see it.
    sendTyping: () => undefined,

    connect: (_, emit) => {
      let loaded: GuestData | undefined;
      // If the file can't be had, the workspace says so.
      data().then(
        (value) => {
          loaded = value;
        },
        () => undefined,
      );

      const timer = setInterval(() => {
        if (document.hidden || !loaded) return;
        elapsed += TICK_MS / 1000;
        while (next < loaded.script.length && loaded.script[next].at <= elapsed) {
          const { event } = loaded.script[next];
          next += 1;
          const live: ChatEvent =
            event.type === 'message' ? { ...event, message: { ...event.message, createdAt: new Date().toISOString() } } : event;
          record(loaded, live);
          emit(live);
        }
      }, TICK_MS);
      return () => clearInterval(timer);
    },
  };
}
