-- Messages can hold photos, a link preview and a parent; the rules that change with that are replaced in one go.
alter table public.messages add column parent_id uuid references public.messages (id) on delete cascade;
alter table public.messages add column photos jsonb not null default '[]'
  check (jsonb_typeof(photos) = 'array' and jsonb_array_length(photos) <= 4);
alter table public.messages add column link_preview jsonb;
alter table public.messages drop constraint messages_body_check;
alter table public.messages add constraint messages_body_check
  check (char_length(body) <= 4000 and (btrim(body) <> '' or jsonb_array_length(photos) > 0));

create function private.can_post_photos(target_channel uuid, photos jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(bool_and(
    photo ->> 'path' ~ ('^' || target_channel || '/[0-9a-f-]{36}\.(jpg|png|webp|gif)$')
    and jsonb_typeof(photo -> 'width') = 'number' and jsonb_typeof(photo -> 'height') = 'number'
    and char_length(coalesce(photo ->> 'alt', '')) <= 300
  ), true)
  from jsonb_array_elements(photos) photo;
$$;


revoke all on function private.can_post_photos(uuid, jsonb) from public;
grant execute on function private.can_post_photos(uuid, jsonb) to authenticated;

grant insert (parent_id, photos) on public.messages to authenticated;

drop policy "Channel members post as themselves" on public.messages;
create policy "Channel members post as themselves" on public.messages
  for insert to authenticated with check (
    author_id = (select auth.uid()) and (select private.is_channel_member(channel_id))
    and (select private.can_post_photos(channel_id, photos))
  );


-- New topic: user:<profile id>, for one person on all their devices. "workspace" says only that something about the
-- clubs changed; each client reads again what it may see, so nothing private travels in the event.
create or replace function private.can_use_topic(topic text, kinds text[]) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  kind text := split_part(topic, ':', 1);
  target text := split_part(topic, ':', 2);
begin
  if not kind = any (kinds) or topic <> kind || ':' || target
    or target !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
    return false;
  end if;
  if kind = 'user' then
    return target::uuid = (select auth.uid());
  end if;
  if kind = 'club' then
    return private.is_club_member(target::uuid);
  end if;
  return private.is_channel_member(target::uuid);
end;
$$;

drop policy "Members listen to their topics" on realtime.messages;
create policy "Members listen to their topics" on realtime.messages
  for select to authenticated using (
    (select private.can_use_topic((select realtime.topic()), array['channel', 'typing', 'club', 'user']))
  );

