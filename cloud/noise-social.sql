-- Nøise Social v1: run once in Supabase SQL Editor. Existing data untouched.
begin;
create table if not exists public.noise_social_legacy (
 user_id uuid primary key references auth.users(id) on delete cascade,
 is_owner boolean not null default false
);
alter table public.noise_social_legacy enable row level security;
revoke all on public.noise_social_legacy from public,anon,authenticated;
create or replace function public.noise_social_member(who uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users u left join public.noise_social_legacy l on l.user_id=u.id
 where u.id=who and (coalesce(l.is_owner,false) or
 (coalesce(u.raw_app_meta_data->>'sonora_access','')<>'suspended' and
 (l.user_id is not null or u.raw_app_meta_data->>'sonora_access'='active'))))
$$;
revoke all on function public.noise_social_member(uuid) from public,anon,authenticated;
grant execute on function public.noise_social_member(uuid) to authenticated;
create or replace function public.noise_social_name(who uuid)
returns text language sql stable security definer set search_path='' as $$
 select left(coalesce(nullif(trim(raw_user_meta_data->>'display_name'),''),nullif(split_part(email,'@',1),''),'Colaborador'),60) from auth.users where id=who
$$;
revoke all on function public.noise_social_name(uuid) from public,anon,authenticated;
create table if not exists public.noise_social_activity (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check(char_length(display_name)<=60),
 track_id text not null check(char_length(track_id) between 1 and 128),
 listen_id uuid not null,
 status text not null check(status in ('playing','paused','stopped')),
 updated_at timestamptz not null default now(),
 expires_at timestamptz not null
);
create table if not exists public.noise_social_notifications (
 id uuid primary key default gen_random_uuid(),
 recipient_id uuid not null references auth.users(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 sender_name text not null check(char_length(sender_name)<=60),
 track_id text not null check(char_length(track_id) between 1 and 128),
 listen_id uuid not null,
 created_at timestamptz not null default now(),
 read_at timestamptz,
 unique(recipient_id,sender_id,listen_id),
 check(recipient_id<>sender_id)
);
create index if not exists noise_social_recipient_time on public.noise_social_notifications(recipient_id,created_at desc);
alter table public.noise_social_activity enable row level security;
alter table public.noise_social_notifications enable row level security;
revoke all on public.noise_social_activity,public.noise_social_notifications from public,anon,authenticated;
grant select on public.noise_social_activity,public.noise_social_notifications to authenticated;
drop policy if exists noise_social_activity_read on public.noise_social_activity;
create policy noise_social_activity_read on public.noise_social_activity for select to authenticated
 using ((select public.noise_social_member(auth.uid())) and public.noise_social_member(user_id));
drop policy if exists noise_social_notifications_read on public.noise_social_notifications;
create policy noise_social_notifications_read on public.noise_social_notifications for select to authenticated
 using(recipient_id=(select auth.uid()) and (select public.noise_social_member(auth.uid())));
create or replace function public.noise_social_snapshot()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if not public.noise_social_member(me) then raise exception 'Social membership required' using errcode='42501'; end if;
 return jsonb_build_object(
 'activity',coalesce((select jsonb_agg(to_jsonb(a)) from public.noise_social_activity a where a.user_id<>me and public.noise_social_member(a.user_id) and a.status<>'stopped' and a.expires_at>now()),'[]'::jsonb),
 'notifications',coalesce((select jsonb_agg(to_jsonb(n) order by n.created_at desc) from (select * from public.noise_social_notifications where recipient_id=me and created_at>now()-interval '30 days' order by created_at desc limit 100)n),'[]'::jsonb),
 'liked',coalesce((select jsonb_agg(n.listen_id) from public.noise_social_notifications n join public.noise_social_activity a on a.user_id=n.recipient_id and a.listen_id=n.listen_id where n.sender_id=me and a.expires_at>now()),'[]'::jsonb));
end $$;
create or replace function public.noise_social_publish(p_track text,p_listen uuid,p_status text,p_remaining integer)
returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); stamp timestamptz:=clock_timestamp();
begin
 if not public.noise_social_member(me) then raise exception 'Social membership required' using errcode='42501'; end if;
 if p_status is null or p_status not in ('playing','paused','stopped') or p_listen is null or p_track is null or char_length(p_track) not between 1 and 128 then raise exception 'Invalid activity'; end if;
 if p_status='playing' then
  insert into public.noise_social_activity(user_id,display_name,track_id,listen_id,status,updated_at,expires_at)
  values(me,public.noise_social_name(me),p_track,p_listen,'playing',stamp,stamp+make_interval(secs=>least(43200,greatest(0,coalesce(p_remaining,0)))+45))
  on conflict(user_id) do update set display_name=excluded.display_name,track_id=excluded.track_id,listen_id=excluded.listen_id,status=excluded.status,updated_at=excluded.updated_at,expires_at=excluded.expires_at;
 else
  update public.noise_social_activity set status=p_status,updated_at=stamp,expires_at=stamp+case when p_status='paused' then interval '5 minutes' else interval '0 seconds' end
  where user_id=me and listen_id=p_listen and track_id=p_track;
 end if;
end $$;
create or replace function public.noise_social_like(p_recipient uuid,p_listen uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); song text; added uuid;
begin
 if not public.noise_social_member(me) or not public.noise_social_member(p_recipient) or me=p_recipient then raise exception 'Social membership required' using errcode='42501'; end if;
 select a.track_id into song from public.noise_social_activity a where a.user_id=p_recipient and a.listen_id=p_listen and a.status in ('playing','paused') and a.expires_at>now();
 if song is null then raise exception 'Activity expired'; end if;
 insert into public.noise_social_notifications(recipient_id,sender_id,sender_name,track_id,listen_id)
 values(p_recipient,me,public.noise_social_name(me),song,p_listen)
 on conflict(recipient_id,sender_id,listen_id) do nothing returning id into added;
 delete from public.noise_social_notifications n where n.recipient_id=p_recipient and n.created_at<now()-interval '30 days';
 delete from public.noise_social_notifications n where n.recipient_id=p_recipient and n.id in
 (select x.id from public.noise_social_notifications x where x.recipient_id=p_recipient and not exists(select 1 from public.noise_social_activity a where a.user_id=x.recipient_id and a.listen_id=x.listen_id and a.expires_at>now()) order by x.created_at desc offset 100);
 return added is not null;
end $$;
create or replace function public.noise_social_read(p_ids uuid[])
returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if not public.noise_social_member(me) then raise exception 'Social membership required' using errcode='42501'; end if;
 if coalesce(cardinality(p_ids),0)>100 then raise exception 'Too many notifications'; end if;
 update public.noise_social_notifications set read_at=now() where recipient_id=me and id=any(p_ids) and read_at is null;
end $$;
revoke all on function public.noise_social_snapshot(),public.noise_social_publish(text,uuid,text,integer),public.noise_social_like(uuid,uuid),public.noise_social_read(uuid[]) from public,anon,authenticated;
grant execute on function public.noise_social_snapshot(),public.noise_social_publish(text,uuid,text,integer),public.noise_social_like(uuid,uuid),public.noise_social_read(uuid[]) to authenticated;
drop policy if exists noise_social_realtime_read on realtime.messages;
create policy noise_social_realtime_read on realtime.messages for select to authenticated
 using(realtime.topic()='noise-social-v1' and (select public.noise_social_member(auth.uid())));
do $$ begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='noise_social_activity') then alter publication supabase_realtime add table public.noise_social_activity; end if;
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='noise_social_notifications') then alter publication supabase_realtime add table public.noise_social_notifications; end if;
end $$;
commit;
-- Enroll ONLY the existing owner and legacy Worker contributors:
-- insert into public.noise_social_legacy(user_id,is_owner)
-- values ('OWNER_UUID'::uuid,true),('LEGACY_COLLABORATOR_UUID'::uuid,false)
-- on conflict(user_id) do update set is_owner=excluded.is_owner;
-- Active managed collaborators (app_metadata.sonora_access=active) need no row.
