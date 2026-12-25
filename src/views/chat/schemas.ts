import { z } from 'zod';

const NAME_MAX = 60;
const LINE_MAX = 200;
const CHANNEL_MAX = 40;
const MEETUP_MAX = 100;
const MEASURE_MAX = 30;

export const COLOR_PAIRS = ['towpath', 'slate', 'oxblood', 'petrol', 'plum', 'midnight', 'lagoon', 'cocoa'] as const;

export const CRESTS = ['run', 'game', 'book', 'film'] as const;

/** "Friday Film" → "friday-film", as channels are named. */
export const toChannelName = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+|-+$/g, '')
    .slice(0, CHANNEL_MAX);

type Messages = Record<'required' | 'channelName' | 'future', string>;

export const clubSchema = ({ required }: Messages) =>
  z.object({
    name: z.string().trim().min(1, required).max(NAME_MAX),
    description: z.string().trim().max(LINE_MAX),
    crest: z.enum(CRESTS),
    colorPair: z.enum(COLOR_PAIRS),
  });

export const channelSchema = ({ channelName }: Messages) =>
  z.object({
    name: z.string().refine((value) => toChannelName(value).length > 0, channelName),
    topic: z.string().trim().max(LINE_MAX),
    isPrivate: z.boolean(),
  });

export const meetupSchema = ({ required, future }: Messages) =>
  z
    .object({
      title: z.string().trim().min(1, required).max(MEETUP_MAX),
      place: z.string().trim().min(1, required).max(MEETUP_MAX),
      measure: z.string().trim().max(MEASURE_MAX),
      date: z.string().min(1, required),
      time: z.string().min(1, required),
    })
    .refine(({ date, time }) => !date || !time || new Date(`${date}T${time}`).getTime() > Date.now(), {
      message: future,
      path: ['date'],
    });

export const cancelSchema = ({ required }: Messages) => z.object({ reason: z.string().trim().min(1, required).max(LINE_MAX) });

export const profileSchema = ({ required }: Messages) =>
  z.object({ displayName: z.string().trim().min(1, required).max(NAME_MAX), avatarSeed: z.string() });

export type ClubForm = z.infer<ReturnType<typeof clubSchema>>;
export type ChannelForm = z.infer<ReturnType<typeof channelSchema>>;
export type MeetupForm = z.infer<ReturnType<typeof meetupSchema>>;
export type CancelForm = z.infer<ReturnType<typeof cancelSchema>>;
export type ProfileForm = z.infer<ReturnType<typeof profileSchema>>;
