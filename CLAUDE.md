# Usuals

Real-time chat for clubs of friends: a Frontend Mentor product challenge, on the full-stack path. The rules in the parent folder's `CLAUDE.md` apply. This file adds what is specific to Usuals and wins where the two differ.

- **Design:** `DESIGN.md` is the source of truth ("In This Codebase" maps its names to our utilities), then `preview.jpg`. Screens it doesn't cover are ours to design on the same system, without asking for approval first
- **Order:** the stages in `spec/milestones.md`. Read the feature's part of `spec/core-requirements.md` before building it
- **Two sources, one interface:** screens only know `ChatSource`. `memberSource` is Supabase; `guestSource` is the browser and must never import Supabase
- **One way in:** every change on screen goes through `applyChatEvent` (`src/api/handlers/chatEvents.ts`): real-time events, the guest script and the person's own actions
- **Privacy:** a private channel's data reaches only its members, in tables and in real-time topics. Test new policies as a member, a non-member and signed out
- **Languages:** every string in both `en` and `ar`; check both directions
- `src/pages/dashboard` and the kit's `AppLayout` are removed: the chat is its own shell

## Commands

- `pnpm dev`, `pnpm test run`, `vp check`, `pnpm build`
- `pnpm guest:build`: rewrites `public/guest-data.json` from `data/`
- `pnpm seed:build`: rewrites `supabase/seed.sql` from `data/`

## Progress

- All seven stages are written. The database in the `usuals` Supabase project (Sheriff30's Org) has every migration in `supabase/migrations` and the sample club.
- Not deployed: needs a GitHub repository, a Vercel project and its two server-only variables (see README).
- Not yet tried against the live services: link previews and the daily ping (they run only on Vercel), and reset emails (they need an SMTP sender in Supabase).
