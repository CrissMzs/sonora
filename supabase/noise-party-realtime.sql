
alter table noise_share_private.rooms add column if not exists party jsonb;
-- All party data stays in the existing private room and disappears with it.
create or replace function noise_share_private.party_call(
 p_action text,p_room uuid,p_user uuid,p_track text,p_entry text,p_position double precision,p_playing boolean,p_roster text,p_mode text,p_generation bigint,p_command text,p_duration double precision
) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); r noise_share_private.rooms%rowtype; d jsonb; s jsonb; rid uuid; pos double precision; now_at timestamptz; changed boolean:=false; winner text; candidates jsonb; votes jsonb; k text; u text; duration double precision;
begin
 if me is null or not public.noise_social_member(me) then raise exception 'Cuenta no autorizada' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(718322041);
 select x.* into r from noise_share_private.rooms x join noise_share_private.members m on m.room_id=x.id where m.user_id=me and m.status='joined' and x.expires_at>clock_timestamp();
 if p_action='command' and r.party is not null then raise exception 'En Nøise Party solo el anfitrión controla el audio' using errcode='42501'; end if;
 if p_action like 'party_%' then
  if r.id is null or r.id is distinct from p_room then raise exception 'Sesión no disponible';end if;
  if p_action in ('party_enable','party_disable','party_close','party_duration') and r.host<>me then raise exception 'Solo anfitrión' using errcode='42501';end if;
  if p_action not in ('party_enable','party_disable','party_propose','party_vote','party_close','party_duration') then raise exception 'Acción inválida';end if;
  if p_action='party_enable' then
   if r.party is null then
    s:=jsonb_build_object('round',gen_random_uuid(),'entry',r.entry_id,'track',r.track_id,'duration',case when p_duration between 1 and 86400 then p_duration else 0 end,'closed',false,'winner',null,'proposals','{}'::jsonb,'votes','{}'::jsonb);
    update noise_share_private.rooms set party=s,command=null where id=r.id;changed:=true;
   end if;
  elsif p_action='party_disable' then
   update noise_share_private.rooms set party=null where id=r.id and party is not null;changed:=found;
  elsif r.party is null then raise exception 'Party no está activo';
  end if;
  d:=noise_share_private.call_v2('heartbeat',r.id,null,null,null,0,false,p_roster,null,null,null);
 else
  d:=noise_share_private.call_v2(p_action,p_room,p_user,p_track,p_entry,p_position,p_playing,p_roster,p_mode,p_generation,p_command);
 end if;
 rid:=(d->'room'->>'id')::uuid;
 if rid is null then return d;end if;
 select * into r from noise_share_private.rooms where id=rid;
 s:=r.party;now_at:=clock_timestamp();
 if s is not null then
  if (s->>'entry') is distinct from r.entry_id or (s->>'track') is distinct from r.track_id then
   s:=jsonb_build_object('round',gen_random_uuid(),'entry',r.entry_id,'track',r.track_id,'duration',0,'closed',false,'winner',null,'proposals','{}'::jsonb,'votes','{}'::jsonb);changed:=true;
  end if;
  if r.host=me and p_action in ('publish','prepare','party_duration','party_enable') and p_duration between 1 and 86400 and (p_action='party_enable' or p_entry is not distinct from r.entry_id) and coalesce((s->>'duration')::double precision,0)<>p_duration then
   s:=jsonb_set(s,'{duration}',to_jsonb(p_duration));changed:=true;
  end if;
  candidates:=coalesce(s->'proposals','{}'::jsonb);votes:=coalesce(s->'votes','{}'::jsonb);
  -- Remove departed members and their ballots without opening a new round.
  select coalesce(jsonb_object_agg(e.key,e.value),'{}'::jsonb) into candidates from jsonb_each(candidates) e join noise_share_private.members m on m.room_id=rid and m.user_id::text=e.key and m.status='joined';
  select coalesce(jsonb_object_agg(e.key,e.value),'{}'::jsonb) into votes from jsonb_each(votes) e join noise_share_private.members m on m.room_id=rid and m.user_id::text=e.key and m.status='joined';
  if candidates is distinct from s->'proposals' or votes is distinct from s->'votes' then changed:=true;end if;
  s:=jsonb_set(jsonb_set(s,'{proposals}',candidates),'{votes}',votes);
  duration:=coalesce((s->>'duration')::double precision,0);
  pos:=r.position+case when r.playing then greatest(0,extract(epoch from now_at-coalesce(r.start_at,r.updated_at))) else 0 end;
  if not coalesce((s->>'closed')::boolean,false) and duration>0 and pos>=greatest(0,duration-20) then
   -- Count only candidates still proposed; ties use earliest proposal then ID.
   select c.value->>'track' into winner from jsonb_each(candidates) c
   where exists(select 1 from jsonb_each_text(votes) v where v.value=c.value->>'track')
   group by c.value->>'track'
   order by (select count(*) from jsonb_each_text(votes) v where v.value=c.value->>'track') desc,min((c.value->>'at')::numeric),c.value->>'track' limit 1;
   s:=s||jsonb_build_object('closed',true,'winner',winner);changed:=true;
  end if;
  if p_action in ('party_propose','party_vote') then
   if p_entry is distinct from s->>'round' then raise exception 'La canción cambió';end if;
   if r.entry_id is null or duration<=20 or (s->>'closed')::boolean then
    -- Commit the authoritative close even if a late ballot arrives.
    d:=d||jsonb_build_object('party_error','La votación terminó');
   elsif p_track is null or char_length(p_track)>128 or p_track='' or p_track=r.track_id then raise exception 'Canción inválida';
   elsif p_action='party_propose' then
    if candidates->(me::text)->>'track' is distinct from p_track then
     candidates:=jsonb_set(candidates,array[me::text],jsonb_build_object('track',p_track,'at',extract(epoch from now_at)*1000));s:=jsonb_set(s,'{proposals}',candidates);changed:=true;
    end if;
   elsif votes ? me::text then
    if votes->>me::text is distinct from p_track then d:=d||jsonb_build_object('party_error','Ya votaste en esta canción');end if;
   elsif not exists(select 1 from jsonb_each(candidates) c where c.value->>'track'=p_track) then raise exception 'Propuesta no disponible';
   else
    s:=jsonb_set(s,'{votes}',jsonb_set(votes,array[me::text],to_jsonb(p_track)));changed:=true;
   end if;
  end if;
  if changed then update noise_share_private.rooms set party=s where id=rid;end if;
 end if;
 if changed then
  insert into public.noise_share_signals(user_id,revision)
  select user_id,gen_random_uuid() from noise_share_private.members where room_id=rid and status='joined' and user_id<>me
  on conflict(user_id) do update set revision=excluded.revision;
 end if;
 return jsonb_set(d,'{room,party}',coalesce(s,'null'::jsonb),true);
end $$;
revoke all on function noise_share_private.party_call(text,uuid,uuid,text,text,double precision,boolean,text,text,bigint,text,double precision) from public,anon;
grant execute on function noise_share_private.party_call(text,uuid,uuid,text,text,double precision,boolean,text,text,bigint,text,double precision) to authenticated;
create or replace function public.noise_share_v2(p_action text,p_room uuid default null,p_user uuid default null,p_track text default null,p_entry text default null,p_position double precision default 0,p_playing boolean default false,p_roster text default '',p_mode text default null,p_generation bigint default null,p_command text default null) returns jsonb language sql set search_path='' as $$select noise_share_private.party_call(p_action,p_room,p_user,p_track,p_entry,p_position,p_playing,p_roster,p_mode,p_generation,p_command,null)$$;
create or replace function public.noise_share_v3(p_action text,p_room uuid default null,p_user uuid default null,p_track text default null,p_entry text default null,p_position double precision default 0,p_playing boolean default false,p_roster text default '',p_mode text default null,p_generation bigint default null,p_command text default null,p_duration double precision default null) returns jsonb language sql set search_path='' as $$select noise_share_private.party_call(p_action,p_room,p_user,p_track,p_entry,p_position,p_playing,p_roster,p_mode,p_generation,p_command,p_duration)$$;
revoke all on function public.noise_share_v3(text,uuid,uuid,text,text,double precision,boolean,text,text,bigint,text,double precision) from public,anon;
grant execute on function public.noise_share_v3(text,uuid,uuid,text,text,double precision,boolean,text,text,bigint,text,double precision) to authenticated;
revoke execute on function noise_share_private.call_v2(text,uuid,uuid,text,text,double precision,boolean,text,text,bigint,text) from authenticated;
