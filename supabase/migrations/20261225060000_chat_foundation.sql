-- Clubs, channels and messages, readable only by their members, with private real-time topics.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- People. A signed-up person's profile has the same id as their auth user; the sample members have no sign-in.
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 60),
  avatar_seed text not null,
  created_at timestamptz(3) not null default now(),
  constraint profiles_id_matches_user check (user_id is null or user_id = id)
);

create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  description text not null default '' check (char_length(description) <= 200),
  crest text not null check (crest in ('run', 'game', 'book', 'film')),
  color_pair text not null
    check (color_pair in ('towpath', 'slate', 'oxblood', 'petrol', 'plum', 'midnight', 'lagoon', 'cocoa')),
  owner_id uuid not null references public.profiles (id),
  created_at timestamptz(3) not null default now()
);
create index clubs_owner_id_idx on public.clubs (owner_id);

create table public.club_members (
  club_id uuid not null references public.clubs (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  created_at timestamptz(3) not null default now(),
  primary key (club_id, profile_id)
);
create index club_members_profile_id_idx on public.club_members (profile_id);

create table public.channels (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  name text not null check (name ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(name) <= 40),
  topic text not null default '' check (char_length(topic) <= 200),
  is_private boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz(3) not null default now(),
  -- Lets channel_members prove that a channel and a membership belong to the same club.
  unique (id, club_id)
);
create index channels_club_id_idx on public.channels (club_id);
create index channels_created_by_idx on public.channels (created_by);

-- Leaving a club deletes its club_members row, which takes every channel membership with it.
create table public.channel_members (
  channel_id uuid not null,
  club_id uuid not null,
  profile_id uuid not null,
  created_at timestamptz(3) not null default now(),
  primary key (channel_id, profile_id),
  foreign key (channel_id, club_id) references public.channels (id, club_id) on delete cascade,
  foreign key (club_id, profile_id) references public.club_members (club_id, profile_id) on delete cascade
);
create index channel_members_club_profile_idx on public.channel_members (club_id, profile_id);
create index channel_members_profile_id_idx on public.channel_members (profile_id);

create table public.messages (
  -- Made by the sender's browser, so a retry after a timeout arrives once.
  id uuid primary key,
  channel_id uuid not null references public.channels (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz(3) not null default now()
);
create index messages_channel_created_idx on public.messages (channel_id, created_at desc, id desc);
create index messages_author_id_idx on public.messages (author_id);

-- Membership checks. Security definer, so a policy can ask without triggering the policies of the table it asks.
create function private.is_club_member(target_club uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.club_members
    where club_id = target_club and profile_id = (select auth.uid())
  );
$$;

create function private.is_channel_member(target_channel uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.channel_members
    where channel_id = target_channel and profile_id = (select auth.uid())
  );
$$;

create function private.shares_club_with(target_profile uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.club_members mine
    join public.club_members theirs using (club_id)
    where mine.profile_id = (select auth.uid()) and theirs.profile_id = target_profile
  );
$$;

revoke all on function private.is_club_member(uuid) from public;
revoke all on function private.is_channel_member(uuid) from public;
revoke all on function private.shares_club_with(uuid) from public;
grant execute on function private.is_club_member(uuid) to authenticated;
grant execute on function private.is_channel_member(uuid) to authenticated;
grant execute on function private.shares_club_with(uuid) to authenticated;

-- Row level security. Nothing here is readable without a session.
alter table public.profiles enable row level security;
alter table public.clubs enable row level security;
alter table public.club_members enable row level security;
alter table public.channels enable row level security;
alter table public.channel_members enable row level security;
alter table public.messages enable row level security;

revoke all on public.profiles, public.clubs, public.club_members, public.channels, public.channel_members, public.messages
  from anon, authenticated;
grant select on public.profiles, public.clubs, public.club_members, public.channels, public.channel_members, public.messages
  to authenticated;
-- The server sets created_at, so nobody can post into the past.
grant insert (id, channel_id, author_id, body) on public.messages to authenticated;

create policy "People see themselves and the people in their clubs" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or (select private.shares_club_with(id)));

create policy "Members see their clubs" on public.clubs
  for select to authenticated using ((select private.is_club_member(id)));

create policy "Members see who is in their clubs" on public.club_members
  for select to authenticated using ((select private.is_club_member(club_id)));

create policy "Club members see public channels, and private ones they are in" on public.channels
  for select to authenticated using (
    (not is_private and (select private.is_club_member(club_id))) or (select private.is_channel_member(id))
  );

create policy "Channel members see who is in the channel" on public.channel_members
  for select to authenticated using ((select private.is_channel_member(channel_id)));

create policy "Channel members read its messages" on public.messages
  for select to authenticated using ((select private.is_channel_member(channel_id)));

create policy "Channel members post as themselves" on public.messages
  for insert to authenticated with check (
    author_id = (select auth.uid()) and (select private.is_channel_member(channel_id))
  );

-- A profile for each new account. The name comes from the sign-up form, so it is trimmed and capped here too.
create function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, user_id, display_name, avatar_seed)
  values (
    new.id,
    new.id,
    coalesce(nullif(btrim(left(btrim(new.raw_user_meta_data ->> 'display_name'), 60)), ''), 'New member'),
    new.id::text
  );
  return new;
end;
$$;
revoke all on function private.create_profile() from public;
create trigger create_profile_on_sign_up after insert on auth.users
  for each row execute function private.create_profile();

-- Real time. Three kinds of private topic:
--   channel:<channel id>  new messages, sent only by the trigger below (members can listen, not send)
--   typing:<channel id>   typing broadcasts between a channel's members
--   club:<club id>        presence between a club's members
create function private.announce_message() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(
    jsonb_build_object(
      'id', new.id,
      'channel_id', new.channel_id,
      'author_id', new.author_id,
      'body', new.body,
      'created_at', new.created_at
    ),
    'message',
    'channel:' || new.channel_id,
    true
  );
  return null;
end;
$$;
revoke all on function private.announce_message() from public;
create trigger announce_message after insert on public.messages
  for each row execute function private.announce_message();

create function private.can_use_topic(topic text, kinds text[]) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  kind text := split_part(topic, ':', 1);
  target text := split_part(topic, ':', 2);
begin
  if not kind = any (kinds) or topic <> kind || ':' || target
    or target !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
    return false;
  end if;
  if kind = 'club' then
    return private.is_club_member(target::uuid);
  end if;
  return private.is_channel_member(target::uuid);
end;
$$;
revoke all on function private.can_use_topic(text, text[]) from public;
grant execute on function private.can_use_topic(text, text[]) to authenticated;

create policy "Members listen to their topics" on realtime.messages
  for select to authenticated using (
    (select private.can_use_topic((select realtime.topic()), array['channel', 'typing', 'club']))
  );

create policy "Channel members say they are typing" on realtime.messages
  for insert to authenticated with check (
    extension = 'broadcast' and (select private.can_use_topic((select realtime.topic()), array['typing']))
  );

create policy "Club members share their presence" on realtime.messages
  for insert to authenticated with check (
    extension = 'presence' and (select private.can_use_topic((select realtime.topic()), array['club']))
  );
