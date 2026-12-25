-- Everything after the foundation: running clubs and channels, invites, direct messages, threads, reactions, read
-- state, meet-ups, photos, link previews, search and notification settings.

-- ---------------------------------------------------------------- columns
alter table public.channels add column kind text not null default 'channel' check (kind in ('channel', 'direct'));
alter table public.channels alter column name drop not null;
alter table public.channels add constraint channels_name_by_kind check ((kind = 'direct') = (name is null));
alter table public.channels add constraint channels_direct_is_private check (kind = 'channel' or is_private);
-- The two people of a direct message, smaller id first, so a pair has one conversation in each club.
alter table public.channels add column direct_key text;
create unique index channels_direct_key_idx on public.channels (club_id, direct_key) where direct_key is not null;
create unique index channels_name_idx on public.channels (club_id, name) where kind = 'channel' and not is_private;

alter table public.channel_members add column notify text not null default 'all' check (notify in ('all', 'mentions', 'muted'));
alter table public.channel_members add column last_read_at timestamptz(3) not null default now();

-- What search reads: the text without mention tokens, so "run" does not match every channel id.
alter table public.messages add column search tsvector
  generated always as (to_tsvector('simple', regexp_replace(body, '<[@#][0-9a-f-]+>', ' ', 'g'))) stored;
create index messages_search_idx on public.messages using gin (search);
create index messages_parent_idx on public.messages (parent_id, created_at) where parent_id is not null;

-- ---------------------------------------------------------------- tables
create table public.club_invites (
  club_id uuid primary key references public.clubs (id) on delete cascade,
  code text not null unique default encode(extensions.gen_random_bytes(12), 'hex')
);
insert into public.club_invites (club_id) select id from public.clubs;

create table public.reactions (
  message_id uuid not null references public.messages (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 16),
  created_at timestamptz(3) not null default now(),
  primary key (message_id, emoji, profile_id)
);
create index reactions_profile_id_idx on public.reactions (profile_id);

create table public.meetups (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.channels (id) on delete cascade,
  organizer_id uuid references public.profiles (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  place text not null check (char_length(btrim(place)) between 1 and 100),
  measure text not null default '' check (char_length(measure) <= 30),
  -- The moment it starts, with the zone whose clock it is written in.
  starts_at timestamptz(3) not null,
  time_zone text not null,
  canceled_reason text check (char_length(btrim(canceled_reason)) between 1 and 200),
  created_at timestamptz(3) not null default now()
);
create index meetups_channel_idx on public.meetups (channel_id, created_at desc);
create index meetups_organizer_idx on public.meetups (organizer_id);

create table public.meetup_rsvps (
  meetup_id uuid not null references public.meetups (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz(3) not null default now(),
  primary key (meetup_id, profile_id)
);
create index meetup_rsvps_profile_idx on public.meetup_rsvps (profile_id);

-- Written and read only by the server that fetches pages (service role): no policies, no grants.
create table public.link_previews (
  url text primary key,
  preview jsonb,
  fetched_at timestamptz(3) not null default now()
);
create table public.link_preview_uses (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz(3) not null default now()
);
create index link_preview_uses_idx on public.link_preview_uses (profile_id, created_at);

-- ---------------------------------------------------------------- helpers
create function private.message_channel(target uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select channel_id from public.messages where id = target;
$$;

create function private.meetup_channel(target uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select channel_id from public.meetups where id = target;
$$;

create function private.owns_club(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.clubs where id = target and owner_id = (select auth.uid()));
$$;

do $$
declare fn text;
begin
  foreach fn in array array['message_channel(uuid)', 'meetup_channel(uuid)', 'owns_club(uuid)'] loop
    execute format('revoke all on function private.%s from public', fn);
    execute format('grant execute on function private.%s to authenticated', fn);
  end loop;
end $$;

-- A reply belongs to a message of the same channel that is not itself a reply.
create function private.check_parent() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.parent_id is not null and not exists (
    select 1 from public.messages
    where id = new.parent_id and channel_id = new.channel_id and parent_id is null
  ) then
    raise exception 'A reply needs a message in the same conversation' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
revoke all on function private.check_parent() from public;
create trigger check_parent before insert on public.messages for each row execute function private.check_parent();

-- ---------------------------------------------------------------- access
alter table public.club_invites enable row level security;
alter table public.reactions enable row level security;
alter table public.meetups enable row level security;
alter table public.meetup_rsvps enable row level security;
alter table public.link_previews enable row level security;
alter table public.link_preview_uses enable row level security;
revoke all on public.club_invites, public.reactions, public.meetups, public.meetup_rsvps, public.link_previews,
  public.link_preview_uses from anon, authenticated;
grant select on public.club_invites, public.reactions, public.meetups, public.meetup_rsvps to authenticated;
grant select, insert, update, delete on public.link_previews, public.link_preview_uses to service_role;
grant select, update on public.messages to service_role;

grant insert (message_id, profile_id, emoji), delete on public.reactions to authenticated;
grant insert (id, channel_id, organizer_id, title, place, measure, starts_at, time_zone) on public.meetups to authenticated;
grant update (title, place, measure, starts_at, time_zone, canceled_reason) on public.meetups to authenticated;
grant insert (meetup_id, profile_id), delete on public.meetup_rsvps to authenticated;
grant update (display_name, avatar_seed) on public.profiles to authenticated;
grant update (name, description, crest, color_pair), delete on public.clubs to authenticated;
grant update (name, topic), delete on public.channels to authenticated;
grant update (notify) on public.channel_members to authenticated;

create policy "Members can share their club's invite" on public.club_invites
  for select to authenticated using ((select private.is_club_member(club_id)));

create policy "Channel members see reactions" on public.reactions
  for select to authenticated using ((select private.is_channel_member(private.message_channel(message_id))));
create policy "Channel members react as themselves" on public.reactions
  for insert to authenticated with check (
    profile_id = (select auth.uid()) and (select private.is_channel_member(private.message_channel(message_id)))
  );
create policy "People take back their own reactions" on public.reactions
  for delete to authenticated using (profile_id = (select auth.uid()));

create policy "Channel members see its meet-ups" on public.meetups
  for select to authenticated using ((select private.is_channel_member(channel_id)));
create policy "Channel members plan meet-ups" on public.meetups
  for insert to authenticated with check (
    organizer_id = (select auth.uid()) and (select private.is_channel_member(channel_id))
  );
create policy "Organizers change their meet-ups" on public.meetups
  for update to authenticated
  using (organizer_id = (select auth.uid()) and (select private.is_channel_member(channel_id)))
  with check (organizer_id = (select auth.uid()));

create policy "Channel members see who is going" on public.meetup_rsvps
  for select to authenticated using ((select private.is_channel_member(private.meetup_channel(meetup_id))));
create policy "Channel members say they are going" on public.meetup_rsvps
  for insert to authenticated with check (
    profile_id = (select auth.uid()) and (select private.is_channel_member(private.meetup_channel(meetup_id)))
  );
create policy "People take back their own RSVP" on public.meetup_rsvps
  for delete to authenticated using (profile_id = (select auth.uid()));

create policy "People edit their own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "Owners edit their club" on public.clubs
  for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "Owners delete their club" on public.clubs
  for delete to authenticated using (owner_id = (select auth.uid()));
create policy "Channel members edit its name and topic" on public.channels
  for update to authenticated
  using (kind = 'channel' and (select private.is_channel_member(id)))
  with check (kind = 'channel');
create policy "Its creator, or the club's owner if they are in it, deletes a channel" on public.channels
  for delete to authenticated using (
    kind = 'channel' and (select private.is_channel_member(id))
    and (created_by = (select auth.uid()) or (select private.owns_club(club_id)))
  );
create policy "People choose their own notifications" on public.channel_members
  for update to authenticated using (profile_id = (select auth.uid())) with check (profile_id = (select auth.uid()));

-- One upcoming meet-up in a channel: the next one waits until this one starts or is canceled.
create function private.check_one_meetup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.channel_id::text, 1));
  if exists (
    select 1 from public.meetups
    where channel_id = new.channel_id and canceled_reason is null and starts_at > now()
  ) then
    raise exception 'This channel already has a meet-up coming up' using errcode = 'unique_violation';
  end if;
  return new;
end;
$$;
revoke all on function private.check_one_meetup() from public;
create trigger check_one_meetup before insert on public.meetups for each row execute function private.check_one_meetup();

-- ---------------------------------------------------------------- actions that take several steps
create function public.create_club(club_name text, club_description text, club_crest text, club_color_pair text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  new_club uuid;
  first_channel uuid;
begin
  if me is null then raise exception 'Sign in first' using errcode = 'insufficient_privilege'; end if;
  insert into public.clubs (name, description, crest, color_pair, owner_id)
    values (btrim(club_name), btrim(club_description), club_crest, club_color_pair, me) returning id into new_club;
  insert into public.club_members (club_id, profile_id, role) values (new_club, me, 'owner');
  insert into public.club_invites (club_id) values (new_club);
  insert into public.channels (club_id, name, topic, created_by) values (new_club, 'general', '', me) returning id into first_channel;
  insert into public.channel_members (channel_id, club_id, profile_id) values (first_channel, new_club, me);
  return new_club;
end;
$$;

-- What someone holding an invite may see before joining.
create function public.invited_club(invite_code text)
returns table (id uuid, name text, description text, crest text, color_pair text, member_count bigint, is_member boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, c.name, c.description, c.crest, c.color_pair,
    (select count(*) from public.club_members m where m.club_id = c.id),
    exists (select 1 from public.club_members m where m.club_id = c.id and m.profile_id = (select auth.uid()))
  from public.club_invites i join public.clubs c on c.id = i.club_id
  where i.code = invite_code and (select auth.uid()) is not null;
$$;

create function public.join_club(invite_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  target uuid;
begin
  if me is null then raise exception 'Sign in first' using errcode = 'insufficient_privilege'; end if;
  select club_id into target from public.club_invites where code = invite_code;
  if target is null then raise exception 'This invite does not work' using errcode = 'no_data_found'; end if;
  insert into public.club_members (club_id, profile_id) values (target, me) on conflict do nothing;
  if found then
    insert into public.channel_members (channel_id, club_id, profile_id)
      select id, club_id, me from public.channels where club_id = target and kind = 'channel' and not is_private
      on conflict do nothing;
  end if;
  return target;
end;
$$;

create function public.leave_club(target_club uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if private.owns_club(target_club) then
    raise exception 'The owner deletes the club instead' using errcode = 'insufficient_privilege';
  end if;
  delete from public.club_members where club_id = target_club and profile_id = auth.uid();
end;
$$;

create function public.create_channel(target_club uuid, channel_name text, channel_topic text, make_private boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  new_channel uuid;
begin
  if not private.is_club_member(target_club) then
    raise exception 'Only members add channels' using errcode = 'insufficient_privilege';
  end if;
  insert into public.channels (club_id, name, topic, is_private, created_by)
    values (target_club, channel_name, btrim(channel_topic), make_private, me) returning id into new_channel;
  insert into public.channel_members (channel_id, club_id, profile_id) values (new_channel, target_club, me);
  return new_channel;
end;
$$;

create function public.join_channel(target_channel uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.channel_members (channel_id, club_id, profile_id)
    select id, club_id, auth.uid() from public.channels
    where id = target_channel and kind = 'channel' and not is_private and private.is_club_member(club_id)
    on conflict do nothing;
end;
$$;

create function public.leave_channel(target_channel uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.channel_members m using public.channels c
  where c.id = m.channel_id and c.kind = 'channel' and m.channel_id = target_channel and m.profile_id = (select auth.uid());
$$;

create function public.add_to_channel(target_channel uuid, new_member uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_channel_member(target_channel) then
    raise exception 'Only people in the channel add others' using errcode = 'insufficient_privilege';
  end if;
  -- The foreign key to club_members refuses anyone outside the club.
  insert into public.channel_members (channel_id, club_id, profile_id)
    select id, club_id, new_member from public.channels where id = target_channel and kind = 'channel'
    on conflict do nothing;
end;
$$;

create function public.start_direct_message(target_club uuid, other_person uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  pair text := least(me, other_person) || ':' || greatest(me, other_person);
  conversation uuid;
begin
  if me = other_person or not private.is_club_member(target_club) then
    raise exception 'Direct messages are between two members' using errcode = 'insufficient_privilege';
  end if;
  insert into public.channels (club_id, kind, is_private, created_by, direct_key)
    values (target_club, 'direct', true, me, pair)
    on conflict (club_id, direct_key) where direct_key is not null do nothing;
  select id into conversation from public.channels where club_id = target_club and direct_key = pair;
  insert into public.channel_members (channel_id, club_id, profile_id)
    values (conversation, target_club, me), (conversation, target_club, other_person)
    on conflict do nothing;
  return conversation;
end;
$$;

-- Moves the mark forward only, so a slow device never makes read messages unread.
create function public.mark_read(target_channel uuid, read_at timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.channel_members set last_read_at = least(read_at, now())
  where channel_id = target_channel and profile_id = auth.uid() and last_read_at < least(read_at, now());
  if found then
    perform realtime.send(
      jsonb_build_object('channel_id', target_channel, 'read_at', read_at), 'read', 'user:' || auth.uid(), true
    );
  end if;
end;
$$;

-- My memberships, with what is unread. Replies count only when they mention me.
create function public.my_channels()
returns table (channel_id uuid, notify text, last_read_at timestamptz, unread bigint, mentions bigint)
language sql stable security invoker set search_path = '' as $$
  select m.channel_id, m.notify, m.last_read_at,
    count(n.id) filter (where n.parent_id is null),
    count(n.id) filter (where position('<@' || m.profile_id || '>' in n.body) > 0)
  from public.channel_members m
  left join lateral (
    select id, parent_id, body from public.messages
    where messages.channel_id = m.channel_id and messages.created_at > m.last_read_at
      and messages.author_id is distinct from m.profile_id
    order by messages.created_at desc limit 200
  ) n on true
  where m.profile_id = (select auth.uid())
  group by m.channel_id, m.notify, m.last_read_at, m.profile_id;
$$;

create function public.search_messages(target_club uuid, terms text)
returns table (id uuid, channel_id uuid, parent_id uuid, author_id uuid, body text, created_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  -- Every word, the last one as a beginning, so results keep up with typing. Row level security applies as usual.
  with words as (
    select array_agg(word) list from regexp_split_to_table(lower(terms), '[^[:alnum:]]+') word where word <> ''
  ), query as (
    select to_tsquery('simple', array_to_string(list, ' & ') || ':*') q from words where list is not null
  )
  select m.id, m.channel_id, m.parent_id, m.author_id, m.body, m.created_at
  from query, public.messages m join public.channels c on c.id = m.channel_id
  where c.club_id = target_club and m.search @@ query.q
  order by m.created_at desc limit 50;
$$;

do $$
declare fn text;
begin
  foreach fn in array array[
    'create_club(text, text, text, text)', 'invited_club(text)', 'join_club(text)', 'leave_club(uuid)',
    'create_channel(uuid, text, text, boolean)', 'join_channel(uuid)', 'leave_channel(uuid)', 'add_to_channel(uuid, uuid)',
    'start_direct_message(uuid, uuid)', 'mark_read(uuid, timestamptz)', 'my_channels()', 'search_messages(uuid, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
end $$;

-- ---------------------------------------------------------------- real time
create or replace function private.announce_message() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(
    jsonb_build_object(
      'id', new.id, 'channel_id', new.channel_id, 'author_id', new.author_id, 'parent_id', new.parent_id,
      'body', new.body, 'photos', new.photos, 'link_preview', new.link_preview, 'created_at', new.created_at
    ),
    case tg_op when 'INSERT' then 'message' else 'preview' end,
    'channel:' || new.channel_id,
    true
  );
  return null;
end;
$$;
create trigger announce_preview after update of link_preview on public.messages
  for each row execute function private.announce_message();

create function private.announce_reaction() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  row public.reactions := coalesce(new, old);
  target uuid := private.message_channel(row.message_id);
begin
  -- Deleting a message takes its reactions along: nobody needs to hear about those.
  if target is not null then
    perform realtime.send(
      jsonb_build_object('message_id', row.message_id, 'emoji', row.emoji, 'person_id', row.profile_id, 'on', tg_op = 'INSERT'),
      'reaction', 'channel:' || target, true
    );
  end if;
  return null;
end;
$$;
create trigger announce_reaction after insert or delete on public.reactions
  for each row execute function private.announce_reaction();

create function private.announce_rsvp() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  row public.meetup_rsvps := coalesce(new, old);
  target uuid := private.meetup_channel(row.meetup_id);
begin
  if target is not null then
    perform realtime.send(
      jsonb_build_object('meetup_id', row.meetup_id, 'person_id', row.profile_id, 'going', tg_op = 'INSERT'),
      'rsvp', 'channel:' || target, true
    );
  end if;
  return null;
end;
$$;
create trigger announce_rsvp after insert or delete on public.meetup_rsvps
  for each row execute function private.announce_rsvp();

create function private.announce_meetup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(jsonb_build_object('meetup_id', new.id), 'workspace', 'channel:' || new.channel_id, true);
  return null;
end;
$$;
create trigger announce_meetup after insert or update on public.meetups
  for each row execute function private.announce_meetup();

create function private.announce_membership() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  row jsonb := to_jsonb(coalesce(new, old));
begin
  perform realtime.send('{}', 'workspace', 'user:' || (row ->> 'profile_id'), true);
  if tg_table_name = 'channel_members' then
    perform realtime.send('{}', 'workspace', 'channel:' || (row ->> 'channel_id'), true);
  else
    perform realtime.send('{}', 'workspace', 'club:' || (row ->> 'club_id'), true);
  end if;
  return null;
end;
$$;
create trigger announce_channel_membership after insert or delete on public.channel_members
  for each row execute function private.announce_membership();
create trigger announce_club_membership after insert or delete on public.club_members
  for each row execute function private.announce_membership();

create function private.announce_club() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send('{}', 'workspace', 'club:' || new.id, true);
  return null;
end;
$$;
create trigger announce_club after update on public.clubs for each row execute function private.announce_club();

create function private.announce_channel() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  row public.channels := coalesce(new, old);
begin
  -- A private channel is announced only on its own topic, so the rest of the club never hears that it exists.
  perform realtime.send('{}', 'workspace', case when row.is_private then 'channel:' || row.id else 'club:' || row.club_id end, true);
  return null;
end;
$$;
create trigger announce_channel after insert or update or delete on public.channels
  for each row execute function private.announce_channel();

create function private.announce_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  club uuid;
begin
  for club in select club_id from public.club_members where profile_id = new.id loop
    perform realtime.send('{}', 'workspace', 'club:' || club, true);
  end loop;
  return null;
end;
$$;
create trigger announce_profile after update on public.profiles for each row execute function private.announce_profile();

do $$
declare fn text;
begin
  foreach fn in array array['announce_reaction', 'announce_rsvp', 'announce_meetup', 'announce_membership', 'announce_club',
    'announce_channel', 'announce_profile'] loop
    execute format('revoke all on function private.%s() from public', fn);
  end loop;
end $$;

-- ---------------------------------------------------------------- photos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

-- Photos live in a folder named after their channel; its members put them there and read them.
create function private.can_use_photo(object_name text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  folder text := split_part(object_name, '/', 1);
begin
  if folder !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then return false; end if;
  return private.is_channel_member(folder::uuid);
end;
$$;
revoke all on function private.can_use_photo(text) from public;
grant execute on function private.can_use_photo(text) to authenticated;

create policy "Channel members read its photos" on storage.objects
  for select to authenticated using (bucket_id = 'photos' and (select private.can_use_photo(name)));
create policy "Channel members add photos" on storage.objects
  for insert to authenticated with check (bucket_id = 'photos' and (select private.can_use_photo(name)));
