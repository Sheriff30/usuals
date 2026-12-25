# Usuals

A real-time messaging app for clubs of friends, with channels, threads, reactions, photos, presence and the next meet-up.

**Challenge:** [Group chat app on Frontend Mentor](https://www.frontendmentor.io/challenges/group-chat-app) · **Path:** full-stack

**Live URL:** [usuals-flax.vercel.app](https://usuals-flax.vercel.app) · **Guest URL:** [usuals-flax.vercel.app/guest](https://usuals-flax.vercel.app/guest)

## Tech stack

| Layer                     | Technology                                                                      |
| ------------------------- | ------------------------------------------------------------------------------- |
| Framework                 | React 19, TypeScript, Vite, the [RSK kit](https://github.com/mohammadsafia/rsk) |
| Styling                   | Tailwind 4, Radix, on the challenge's DESIGN.md                                 |
| Database, sign-in, files  | Supabase: Postgres with row level security, Auth, Storage                       |
| Real time                 | Supabase Realtime, private Broadcast topics and Presence                        |
| Link previews, daily ping | Two functions in `api/`, for Vercel                                             |
| Languages                 | English and Arabic, right to left included                                      |

## Run it

```bash
pnpm install
cp .env.example .env   # your Supabase URL and publishable key
pnpm dev
```

The guest club at `/guest` needs no Supabase project. For members, apply `supabase/migrations` in order. `supabase/seed.sql` adds a sample club.

| Variable                        | Where               | What                                                                |
| ------------------------------- | ------------------- | ------------------------------------------------------------------- |
| `VITE_SUPABASE_URL`             | `.env` and the host | The project's address                                               |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `.env` and the host | The public key. Row level security is what protects the data        |
| `SUPABASE_SECRET_KEY`           | the host only       | For `api/`. Never in a `VITE_` variable, never in git               |
| `CRON_SECRET`                   | the host only       | Optional. Any long random text. Lets only the host call `/api/ping` |

## Design decisions

**Threads.** A reply opens a panel beside the conversation on a wide screen and covers it on a phone. The conversation keeps only a summary: who replied, how many times and when. A reply counts as unread only when it mentions you, so a side conversation stays on the side.

**Moving between clubs and channels.** Clubs are a rail, channels and direct messages a list. On a phone the list is its own screen, and the back button carries what is unread elsewhere. Ctrl or Cmd + K searches messages and jumps to a channel or person.

**Notifications.** The bell on each channel has three settings: everything, mentions only, or muted. A meet-up you were going to still tells you when it is canceled. Browser notifications are off until asked for, cover only direct messages and mentions, and respect quiet hours.

**The "New" line** marks what was unread when you opened a conversation, or what arrived while you were away. A message that arrives while you are looking is not marked.

## How a message travels

```
composer → cache ("sending") → insert into messages → trigger → private topic → everyone's cache
```

- **Optimistic sends.** The browser picks the message's id. The stored copy and the broadcast replace the pending one by that id, and a retry can't arrive twice.
- **Reconnecting.** On every join and rejoin, the app reads what was stored since its last message, a few seconds early, and merges by id.
- **One entry point.** Server events and the guest script both go through `applyChatEvent`, so they look and count the same.
- **Privacy.** Row level security limits every read, search included. Topics are private and checked when joined. The browser can't send to a message topic: only a database trigger can. A new private channel is not announced to the club.
- **Read state.** One time per person and channel. Counts come from the database, so they agree across devices.
- **Meet-up times** are stored in UTC with the organizer's time zone.
- **Guests** never load the Supabase client. Private channels they are not in are left out of the guest data when it is built.
- **Link previews.** The server resolves a name, refuses it if any address is not public, and connects to the address it checked. Each redirect is checked the same way. It reads 1 MB in 5 seconds at most, and caches failures too.

## Tests

```bash
pnpm test run   # unit and design-system tests
npx vp check    # lint and format
pnpm build
```

## Known limitations

- A message can't be edited or deleted once sent.
- Notifications need a tab open; there is no push service.
- Only a club's owner can delete it, and ownership can't be handed over.

Built as a [Frontend Mentor](https://www.frontendmentor.io) product challenge.
