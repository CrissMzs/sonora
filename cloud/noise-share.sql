-- Nøise Share: private rooms, invitation consent, host-only transport.
-- Requires noise-social.sql and noise-friends.sql.
begin;
create schema if not exists noise_share_private;
revoke all on schema noise_share_private from public,anon,authenticated;
grant usage on schema noise_share_private to authenticated;
create table if not exists noise_share_private.rooms(
 id uuid primary key default gen_random_uuid(),
 host uuid not null unique references auth.users(id) on delete cascade,
 track_id text check(track_id is null or char_length(track_id) between 1 and 128),
 entry_id text check(entry_id is null or char_length(entry_id)<=128),
 position double precision not null default 0 check(position between 0 and 86400),
 playing boolean not null default false,
 updated_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null default now()+interval '10 minutes'
);
create table if not exists noise_share_private.members(
 room_id uuid not null references noise_share_private.rooms(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 status text not null check(status in ('invited','joined')),
 primary key(room_id,user_id)
);
create unique index if not exists share_one_joined on noise_share_private.members(user_id) where status='joined';
create index if not exists share_member_user on noise_share_private.members(user_id);
alter table noise_share_private.rooms enable row level security;
alter table noise_share_private.members enable row level security;
revoke all on all tables in schema noise_share_private from public,anon,authenticated;
create or replace function noise_share_private.call(p_action text,p_room uuid,p_user uuid,p_track text,p_entry text,p_position double precision,p_playing boolean,p_roster text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); room noise_share_private.rooms%rowtype; rid uuid; roster text; member_rows jsonb; invitations jsonb; now_at timestamptz:=clock_timestamp();
begin
 if me is null or not public.noise_social_member(me) then raise exception 'Cuenta no autorizada' using errcode='42501'; end if;
 if p_action not in ('snapshot','create','invite','accept','decline','remove','leave','end','publish') then raise exception 'Acción inválida';end if;
 if p_action<>'snapshot' then
  -- Serialize only mutations. Reads never contend with playback publication.
  perform pg_advisory_xact_lock(718322041);
  if p_action in ('create','accept') then delete from noise_share_private.rooms where expires_at<=now_at; end if;
  select r.* into room from noise_share_private.rooms r join noise_share_private.members m on m.room_id=r.id where m.user_id=me and m.status='joined' and r.expires_at>now_at;
  if p_action='create' then
   if room.id is null then
    insert into noise_share_private.rooms(host) values(me) returning * into room;
    insert into noise_share_private.members values(room.id,me,'joined');
   elsif room.host<>me then raise exception 'Sal de la sesión actual primero'; end if;
  elsif p_action='accept' then
   if room.id is not null then raise exception 'Sal de la sesión actual primero';end if;
   select * into room from noise_share_private.rooms where id=p_room and expires_at>now_at;
   if room.id is null or not public.noise_social_are_friends(me,room.host) then raise exception 'Invitación no disponible';end if;
   update noise_share_private.members set status='joined' where room_id=room.id and user_id=me and status='invited';
   if not found then raise exception 'Invitación no disponible';end if;
   delete from noise_share_private.members where user_id=me and status='invited';
  elsif p_action='decline' then
   delete from noise_share_private.members where room_id=p_room and user_id=me and status='invited';
  else
   if room.id is null or room.id is distinct from p_room then raise exception 'Sesión no disponible';end if;
   if p_action='leave' and room.host<>me then
    delete from noise_share_private.members where room_id=room.id and user_id=me;
   else
    if room.host<>me then raise exception 'Solo el anfitrión' using errcode='42501';end if;
    if p_action in ('end','leave') then delete from noise_share_private.rooms where id=room.id;
    elsif p_action='invite' then
     if p_user is null or p_user=me or not public.noise_social_are_friends(me,p_user) then raise exception 'Solo puedes invitar amigos';end if;
     if (select count(*) from noise_share_private.members where room_id=room.id)>=8 and not exists(select 1 from noise_share_private.members where room_id=room.id and user_id=p_user) then raise exception 'Sesión llena (8 personas)';end if;
     insert into noise_share_private.members values(room.id,p_user,'invited') on conflict do nothing;
    elsif p_action='remove' then
     if p_user is null or p_user=me then raise exception 'No puedes expulsar al anfitrión';end if;
     delete from noise_share_private.members where room_id=room.id and user_id=p_user;
    elsif p_action='publish' then
     if p_position is null or not (p_position between 0 and 86400) or char_length(coalesce(p_track,''))>128 or char_length(coalesce(p_entry,''))>128 then raise exception 'Posición inválida';end if;
     update noise_share_private.rooms set track_id=nullif(p_track,''),entry_id=nullif(p_entry,''),position=p_position,playing=coalesce(p_playing,false) and nullif(p_track,'') is not null,updated_at=now_at,expires_at=now_at+interval '10 minutes' where id=room.id;
    end if;
   end if;
  end if;
 end if;
 select r.* into room from noise_share_private.rooms r join noise_share_private.members m on m.room_id=r.id where m.user_id=me and m.status='joined' and r.expires_at>now_at and public.noise_social_member(r.host);
 select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'host',r.host,'name',public.noise_social_name(r.host)) order by r.id),'[]'::jsonb) into invitations
 from noise_share_private.members m join noise_share_private.rooms r on r.id=m.room_id where m.user_id=me and m.status='invited' and r.expires_at>now_at and public.noise_social_are_friends(me,r.host);
 if room.id is null then return jsonb_build_object('room',null,'members','[]'::jsonb,'roster','','invites',invitations,'server_ms',extract(epoch from now_at)*1000);end if;
 select coalesce(string_agg(m.user_id::text||':'||m.status,',' order by m.user_id),'') into roster from noise_share_private.members m where m.room_id=room.id and (m.status='joined' or room.host=me) and public.noise_social_member(m.user_id);
 if p_roster is distinct from room.id::text||':'||roster then
  select coalesce(jsonb_agg(jsonb_build_object('user_id',m.user_id,'status',m.status,'display_name',public.noise_social_name(m.user_id),'avatar',p.avatar) order by (m.user_id=room.host) desc,m.user_id),'[]'::jsonb) into member_rows
  from noise_share_private.members m left join public.noise_social_profiles p on p.user_id=m.user_id where m.room_id=room.id and (m.status='joined' or room.host=me) and public.noise_social_member(m.user_id);
 end if;
 return jsonb_build_object('room',jsonb_build_object('id',room.id,'host',room.host,'track_id',room.track_id,'entry_id',room.entry_id,'position',room.position,'playing',room.playing,'updated_ms',extract(epoch from room.updated_at)*1000),'roster',room.id::text||':'||roster,'members',member_rows,'invites',invitations,'server_ms',extract(epoch from now_at)*1000);
end $$;
revoke all on function noise_share_private.call(text,uuid,uuid,text,text,double precision,boolean,text) from public,anon,authenticated;
grant execute on function noise_share_private.call(text,uuid,uuid,text,text,double precision,boolean,text) to authenticated;
create or replace function public.noise_share(p_action text,p_room uuid default null,p_user uuid default null,p_track text default null,p_entry text default null,p_position double precision default 0,p_playing boolean default false,p_roster text default '')
returns jsonb language sql security invoker set search_path='' as $$ select noise_share_private.call(p_action,p_room,p_user,p_track,p_entry,p_position,p_playing,p_roster) $$;
revoke all on function public.noise_share(text,uuid,uuid,text,text,double precision,boolean,text) from public,anon,authenticated;
grant execute on function public.noise_share(text,uuid,uuid,text,text,double precision,boolean,text) to authenticated;
commit;
