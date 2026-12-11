begin;
alter table noise_share_private.members add column if not exists seen_at timestamptz not null default clock_timestamp();
alter table noise_share_private.rooms add column if not exists command_result jsonb;
create or replace function noise_share_private.call_v2(p_action text,p_room uuid,p_user uuid,p_track text,p_entry text,p_position double precision,p_playing boolean,p_roster text,p_mode text,p_generation bigint,p_command text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); r noise_share_private.rooms%rowtype; d jsonb; rid uuid; affected uuid[]:='{}'; now_at timestamptz:=clock_timestamp(); changed boolean:=false; pos double precision; joined_count integer; ready_count integer; started_count integer; stale record; recipients uuid[]; remaining integer;
begin
 if me is null or not public.noise_social_member(me) then raise exception 'Cuenta no autorizada' using errcode='42501';end if;
 if p_action not in ('snapshot','create','invite','accept','decline','remove','leave','end','publish','mode','prepare','ready','started','blocked','command','heartbeat','ack','abandon') then raise exception 'Acción inválida';end if;
 -- Expire only rooms in which the caller participates. An active peer performs
 -- the sweep; no cron, polling service or additional socket is necessary.
 perform pg_advisory_xact_lock(718322041);
 for stale in select x.id,x.host from noise_share_private.rooms x join noise_share_private.members m on m.room_id=x.id where m.user_id=me and m.status='joined' loop
  select coalesce(array_agg(user_id),'{}') into recipients from noise_share_private.members where room_id=stale.id;
  if exists(select 1 from noise_share_private.members where room_id=stale.id and user_id=stale.host and seen_at<now_at-interval '90 seconds') then
   delete from noise_share_private.rooms where id=stale.id;
   insert into public.noise_share_signals(user_id,revision) select u,gen_random_uuid() from unnest(recipients) u where u<>me on conflict(user_id) do update set revision=excluded.revision;
  else
   delete from noise_share_private.members where room_id=stale.id and status='joined' and user_id<>stale.host and seen_at<now_at-interval '90 seconds';
   if found then
    select count(*) into remaining from noise_share_private.members where room_id=stale.id and status='joined';
    update noise_share_private.rooms set mode=case when remaining=1 then 'single' else mode end, generation=case when phase='preparing' then generation+1 else generation end where id=stale.id;
    insert into public.noise_share_signals(user_id,revision) select u,gen_random_uuid() from unnest(recipients) u where u<>me on conflict(user_id) do update set revision=excluded.revision;
   end if;
  end if;
 end loop;
 update noise_share_private.members set seen_at=now_at where user_id=me and status='joined' and seen_at<now_at-interval '25 seconds';
 if p_action<>'snapshot' then
  select x.* into r from noise_share_private.rooms x join noise_share_private.members m on m.room_id=x.id where m.user_id=me and m.status='joined' and x.expires_at>now_at;
  if p_action in ('accept','decline') and not exists(select 1 from noise_share_private.members where room_id=p_room and user_id=me and status='invited') then raise exception 'Invitación no disponible';end if;
  rid:=case when p_action in ('accept','decline') then p_room else coalesce(r.id,p_room) end;
  if rid is not null then select coalesce(array_agg(user_id),'{}') into affected from noise_share_private.members where room_id=rid;end if;
  if p_action='abandon' then
   if r.id=p_room then
    if r.host=me then delete from noise_share_private.rooms where id=r.id;else delete from noise_share_private.members where room_id=r.id and user_id=me;end if;
    select count(*) into remaining from noise_share_private.members where room_id=r.id and status='joined';
    update noise_share_private.rooms set mode=case when remaining=1 then 'single' else mode end,generation=case when phase='preparing' then generation+1 else generation end where id=r.id;
    changed:=true;
   end if;
  elsif p_action in ('create','invite','accept','decline','remove','leave','end') then
   d:=noise_share_private.call(p_action,p_room,p_user,null,null,0,false,'');
   if p_action in ('create','accept') then rid:=(d->'room'->>'id')::uuid;end if;
   if p_action='create' and p_mode='both' then update noise_share_private.rooms set mode='both' where id=rid and host=me;end if;
   if p_action='accept' then
    update noise_share_private.members set seen_at=now_at where room_id=rid and user_id=me;
    update noise_share_private.rooms set position=least(86400,position+case when playing then greatest(0,extract(epoch from now_at-coalesce(start_at,updated_at))) else 0 end),playing=false,phase='preparing',generation=generation+1,start_at=null,updated_at=now_at where id=rid and mode='both' and (playing or phase='preparing') and track_id is not null;
   end if;
   if p_action in ('remove','leave') then
    select count(*) into remaining from noise_share_private.members where room_id=rid and status='joined';
    if remaining=1 then update noise_share_private.rooms set mode='single' where id=rid;end if;
    update noise_share_private.rooms set generation=generation+1,start_at=null,playing=false,phase='preparing',updated_at=now_at where id=rid and mode='both' and phase='preparing';
   end if;
   changed:=true;
  elsif p_action='heartbeat' and (r.id is null or r.id is distinct from p_room) then
   -- A lease can expire during this call; return the empty snapshot and commit the cleanup.
   null;
  else
   if r.id is null or r.id is distinct from p_room then raise exception 'Sesión no disponible';end if;
   if p_action in ('publish','mode','prepare','ack') and r.host<>me then raise exception 'Solo anfitrión' using errcode='42501';end if;
   if p_action in ('publish','prepare') and (p_position is null or not(p_position between 0 and 86400) or char_length(coalesce(p_track,''))>128 or char_length(coalesce(p_entry,''))>128) then raise exception 'Posición inválida';end if;
   if p_action='heartbeat' then if r.host=me then update noise_share_private.rooms set expires_at=now_at+interval '10 minutes' where id=r.id;end if;
   elsif p_action='ack' then update noise_share_private.rooms set command_result=jsonb_build_object('id',p_command,'ok',coalesce(p_playing,false)),command=null where id=r.id and command->>'id'=p_command;changed:=found;
   elsif p_action='publish' then
    if r.mode='both' and p_playing then raise exception 'Usa preparación compartida';end if;
    update noise_share_private.rooms set track_id=nullif(p_track,''),entry_id=nullif(p_entry,''),position=p_position,playing=coalesce(p_playing,false) and nullif(p_track,'') is not null,phase=case when p_playing and r.mode='single' then 'scheduled' else 'paused' end,generation=generation+1,start_at=case when p_playing then now_at else null end,updated_at=now_at,expires_at=now_at+interval '10 minutes' where id=r.id;changed:=true;
   elsif p_action='mode' then
    if p_mode not in ('single','both') then raise exception 'Modo inválido';end if;
    if r.mode<>p_mode then
     pos:=least(86400,r.position+case when r.playing then greatest(0,extract(epoch from now_at-coalesce(r.start_at,r.updated_at))) else 0 end);
     update noise_share_private.rooms set mode=p_mode,position=pos,generation=generation+1,playing=false,start_at=null,phase=case when track_id is not null and (r.playing or r.phase='preparing') then 'preparing' else 'paused' end,updated_at=now_at,expires_at=now_at+interval '10 minutes' where id=r.id;changed:=true;
    end if;
   elsif p_action='prepare' then
    if r.mode<>'both' or nullif(p_track,'') is null then raise exception 'Modo o canción inválida';end if;
    update noise_share_private.rooms set track_id=p_track,entry_id=p_entry,position=p_position,playing=false,phase='preparing',generation=generation+1,start_at=null,updated_at=now_at,expires_at=now_at+interval '10 minutes' where id=r.id;changed:=true;
   elsif p_action='ready' then
    if r.mode='both' and r.phase='preparing' and r.generation=p_generation then
     update noise_share_private.members set ready_generation=p_generation where room_id=r.id and user_id=me and status='joined' and ready_generation<>p_generation;changed:=found;
     select count(*),count(*) filter(where ready_generation=p_generation) into joined_count,ready_count from noise_share_private.members where room_id=r.id and status='joined';
     if joined_count>=2 and ready_count=joined_count then update noise_share_private.rooms set phase='scheduled',playing=true,start_at=clock_timestamp()+interval '3 seconds',updated_at=clock_timestamp(),expires_at=clock_timestamp()+interval '10 minutes' where id=r.id;changed:=true;end if;
    end if;
   elsif p_action='started' then
    if r.mode='both' and r.phase='scheduled' and r.generation=p_generation then update noise_share_private.members set started_generation=p_generation where room_id=r.id and user_id=me and status='joined' and started_generation<>p_generation;changed:=found;end if;
   elsif p_action='blocked' then
    if r.mode='both' and r.generation=p_generation and r.phase='scheduled' then update noise_share_private.rooms set position=least(86400,position+greatest(0,extract(epoch from now_at-start_at))),phase='paused',playing=false,generation=generation+1,start_at=null,updated_at=now_at where id=r.id;changed:=true;end if;
   elsif p_action='command' then
    if p_command not in ('toggle','pause','play','next','prev','seek','select') or (p_command='seek' and not(p_position between 0 and 86400)) then raise exception 'Comando inválido';end if;
    if r.host=me then raise exception 'El anfitrión controla su reproductor directamente';end if;
    if p_command='select' and (nullif(p_track,'') is null or char_length(p_track)>128) then raise exception 'Canción inválida';end if;
    if r.command is not null and now_at-to_timestamp((r.command->>'at')::double precision/1000)<interval '15 seconds' then raise exception 'Espera a que se procese el comando anterior';end if;
    update noise_share_private.rooms set command=jsonb_build_object('id',gen_random_uuid(),'type',p_command,'track',case when p_command='select' then p_track else null end,'position',p_position,'at',extract(epoch from now_at)*1000) where id=r.id;changed:=true;
   end if;
  end if;
  if changed then
   insert into public.noise_share_signals(user_id,revision)
   select u,gen_random_uuid() from (select distinct u from unnest(affected||array[me,p_user]||array(select user_id from noise_share_private.members where room_id=rid)) u) distinct_users
   where u is not null and u<>me and exists(select 1 from auth.users where id=u)
   on conflict(user_id) do update set revision=excluded.revision;
  end if;
 end if;
 d:=noise_share_private.call('snapshot',null,null,null,null,0,false,p_roster);
 rid:=(d->'room'->>'id')::uuid;
 if rid is not null then
  select * into r from noise_share_private.rooms where id=rid;
  select count(*),count(*) filter(where ready_generation=r.generation),count(*) filter(where started_generation=r.generation) into joined_count,ready_count,started_count from noise_share_private.members where room_id=rid and status='joined';
  d:=jsonb_set(d,'{room}',(d->'room')||jsonb_build_object('mode',r.mode,'generation',r.generation,'phase',r.phase,'start_ms',extract(epoch from r.start_at)*1000,'joined_count',joined_count,'ready_count',ready_count,'started_count',started_count,'command',case when r.host=me then r.command else null end,'pending_command',r.command->>'id','command_result',r.command_result));
 end if;
 return d;
end $$;
revoke all on function noise_share_private.call_v2(text,uuid,uuid,text,text,double precision,boolean,text,text,bigint,text) from public,anon,authenticated;
grant execute on function noise_share_private.call_v2(text,uuid,uuid,text,text,double precision,boolean,text,text,bigint,text) to authenticated;
create or replace function public.noise_share_v2(p_action text,p_room uuid default null,p_user uuid default null,p_track text default null,p_entry text default null,p_position double precision default 0,p_playing boolean default false,p_roster text default '',p_mode text default null,p_generation bigint default null,p_command text default null)
returns jsonb language sql security invoker set search_path='' as $$select noise_share_private.call_v2(p_action,p_room,p_user,p_track,p_entry,p_position,p_playing,p_roster,p_mode,p_generation,p_command)$$;
revoke all on function public.noise_share_v2(text,uuid,uuid,text,text,double precision,boolean,text,text,bigint,text) from public,anon,authenticated;
grant execute on function public.noise_share_v2(text,uuid,uuid,text,text,double precision,boolean,text,text,bigint,text) to authenticated;
revoke execute on function public.noise_share(text,uuid,uuid,text,text,double precision,boolean,text) from authenticated;
revoke execute on function noise_share_private.call(text,uuid,uuid,text,text,double precision,boolean,text) from authenticated;
commit;
