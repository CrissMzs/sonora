
create table if not exists noise_share_private.device_playback(
 user_id uuid primary key references auth.users(id) on delete cascade,
 device_id uuid not null,
 label text not null default 'Dispositivo',
 state jsonb not null default '{}'::jsonb,
 commands jsonb not null default '[]'::jsonb,
 updated_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null
);
alter table noise_share_private.device_playback enable row level security;
revoke all on noise_share_private.device_playback from public,anon,authenticated;
create table if not exists public.noise_device_signals(
 user_id uuid primary key references auth.users(id) on delete cascade,
 sender uuid not null, revision uuid not null default gen_random_uuid()
);
alter table public.noise_device_signals enable row level security;
revoke all on public.noise_device_signals from public,anon,authenticated;
grant select on public.noise_device_signals to authenticated;
drop policy if exists own_device_signal on public.noise_device_signals;
create policy own_device_signal on public.noise_device_signals for select to authenticated using ((select auth.uid())=user_id);
do $$ begin if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='noise_device_signals') then alter publication supabase_realtime add table public.noise_device_signals; end if; end $$;
create or replace function noise_share_private.device_control(p_action text,p_device uuid,p_label text,p_state jsonb,p_command jsonb,p_ack uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); r noise_share_private.device_playback%rowtype; t timestamptz:=clock_timestamp(); changed boolean:=false; cmd jsonb; clean jsonb; kind text; position double precision; duration double precision; playing boolean;
begin
 if me is null or p_device is null or not public.noise_social_member(me) then raise exception 'Cuenta no autorizada' using errcode='42501'; end if;
 if p_action not in ('snapshot','claim','takeover','publish','heartbeat','command','ack','release') then raise exception 'Acción inválida';end if;
 perform pg_advisory_xact_lock(hashtextextended('noise-device:'||me::text,0));
 t:=clock_timestamp();
 delete from noise_share_private.device_playback where user_id=me and (expires_at<=t or updated_at+case when coalesce((state->>'playing')::boolean,false) then interval '90 seconds' when state->>'track' is not null then interval '20 seconds' else interval '30 seconds' end<=t);
 if found then changed:=true;end if;
 select * into r from noise_share_private.device_playback where user_id=me;
 if p_action='claim' and r.user_id is null then
  insert into noise_share_private.device_playback(user_id,device_id,label,expires_at) values(me,p_device,left(coalesce(nullif(p_label,''),'Dispositivo'),60),t+interval '30 seconds');
  changed:=true;
 elsif p_action='takeover' then
  if r.user_id is not null and r.device_id<>p_device and r.device_id::text is distinct from p_command->>'device' then raise exception 'El dispositivo activo cambió. Vuelve a intentarlo.';end if;
  if r.user_id is null then
   insert into noise_share_private.device_playback(user_id,device_id,label,expires_at) values(me,p_device,left(coalesce(nullif(p_label,''),'Dispositivo'),60),t+interval '30 seconds');
  elsif r.device_id<>p_device then
   position:=coalesce((r.state->>'position')::double precision,0)+case when coalesce((r.state->>'playing')::boolean,false) then greatest(0,extract(epoch from t-r.updated_at)) else 0 end;
   duration:=coalesce((r.state->>'duration')::double precision,0);
   if duration>0 then position:=least(position,duration);end if;
   clean:=r.state||jsonb_build_object('position',least(86400,greatest(0,position)),'playing',false);
   update noise_share_private.device_playback set device_id=p_device,label=left(coalesce(nullif(p_label,''),'Dispositivo'),60),state=clean,commands='[]'::jsonb,updated_at=t,expires_at=t+interval '30 seconds' where user_id=me;
  end if;
  changed:=true;
 elsif p_action in ('publish','heartbeat') and r.device_id=p_device then
  if p_state is not null then
   if jsonb_typeof(p_state)<>'object' or length(p_state::text)>8192 or length(coalesce(p_state->>'track',''))>128 or length(coalesce(p_state->>'entry',''))>128 then raise exception 'Estado inválido';end if;
   position:=coalesce((p_state->>'position')::double precision,0); duration:=coalesce((p_state->>'duration')::double precision,0); playing:=coalesce((p_state->>'playing')::boolean,false);
   if not(position between 0 and 86400 and duration between 0 and 86400) then raise exception 'Posición inválida';end if;
   clean:=jsonb_build_object('track',nullif(p_state->>'track',''),'entry',nullif(p_state->>'entry',''),'position',position,'duration',duration,'playing',playing and nullif(p_state->>'track','') is not null);
   changed:=p_action='publish';
   update noise_share_private.device_playback set state=clean,updated_at=t,expires_at=t+case when playing and nullif(p_state->>'track','') is not null then interval '90 seconds' when nullif(p_state->>'track','') is not null then interval '20 seconds' else interval '30 seconds' end where user_id=me;
  else update noise_share_private.device_playback set expires_at=least(expires_at,t+interval '30 seconds') where user_id=me and not coalesce((state->>'playing')::boolean,false);end if;
 elsif p_action='command' then
  if r.user_id is null or r.device_id=p_device then raise exception 'No hay otro reproductor activo';end if;
  kind:=p_command->>'type';
  if kind is null or kind not in ('select','toggle','play','pause','next','prev','seek','enqueue','shuffle','repeat') or length(coalesce(p_command->>'track',''))>128 then raise exception 'Comando inválido';end if;
  if kind in ('select','enqueue') and nullif(p_command->>'track','') is null then raise exception 'Canción inválida';end if;
  position:=coalesce((p_command->>'position')::double precision,0);if not(position between 0 and 86400) then raise exception 'Posición inválida';end if;
  select coalesce(jsonb_agg(v order by ord),'[]'::jsonb) into cmd from jsonb_array_elements(r.commands) with ordinality e(v,ord) where (v->>'at')::double precision>extract(epoch from t)*1000-30000;
  if jsonb_array_length(cmd)>=12 then raise exception 'El reproductor está ocupado';end if;
  cmd:=cmd||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'type',kind,'track',p_command->>'track','position',position,'at',extract(epoch from t)*1000));
  update noise_share_private.device_playback set commands=cmd where user_id=me;changed:=true;
 elsif p_action='ack' and r.device_id=p_device then
  update noise_share_private.device_playback set commands=coalesce((select jsonb_agg(v order by ord) from jsonb_array_elements(r.commands) with ordinality e(v,ord) where v->>'id'<>p_ack::text),'[]'::jsonb) where user_id=me;
 elsif p_action='release' and r.device_id=p_device and (p_command->>'updated_ms' is null or abs(extract(epoch from r.updated_at)*1000-(p_command->>'updated_ms')::numeric)<0.01) then
  delete from noise_share_private.device_playback where user_id=me;changed:=true;
 end if;
 if changed then insert into public.noise_device_signals(user_id,sender,revision) values(me,p_device,gen_random_uuid()) on conflict(user_id) do update set sender=excluded.sender,revision=excluded.revision;end if;
 select * into r from noise_share_private.device_playback where user_id=me;
 return jsonb_build_object('server_ms',extract(epoch from clock_timestamp())*1000,'session',case when r.user_id is null then null else jsonb_build_object('device',r.device_id,'label',r.label,'state',r.state,'updated_ms',extract(epoch from r.updated_at)*1000,'expires_ms',extract(epoch from least(r.expires_at,r.updated_at+case when coalesce((r.state->>'playing')::boolean,false) then interval '90 seconds' when r.state->>'track' is not null then interval '20 seconds' else interval '30 seconds' end))*1000,'commands',case when r.device_id=p_device then r.commands else '[]'::jsonb end) end);
end $$;
revoke all on function noise_share_private.device_control(text,uuid,text,jsonb,jsonb,uuid) from public,anon;
grant execute on function noise_share_private.device_control(text,uuid,text,jsonb,jsonb,uuid) to authenticated;
create or replace function public.noise_device_control(p_action text,p_device uuid,p_label text default null,p_state jsonb default null,p_command jsonb default null,p_ack uuid default null)
returns jsonb language sql set search_path='' as $$select noise_share_private.device_control(p_action,p_device,p_label,p_state,p_command,p_ack)$$;
revoke all on function public.noise_device_control(text,uuid,text,jsonb,jsonb,uuid) from public,anon;
grant execute on function public.noise_device_control(text,uuid,text,jsonb,jsonb,uuid) to authenticated;
