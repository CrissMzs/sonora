create table if not exists noise_private.live_playlist_codes(
 code text primary key check(code ~ '^SNR-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$'),
 owner_id uuid not null references auth.users(id) on delete cascade,playlist_id text not null check(length(playlist_id) between 1 and 150),unique(owner_id,playlist_id));
alter table noise_private.live_playlist_codes enable row level security;
revoke all on noise_private.live_playlist_codes from public,anon,authenticated;
create or replace function noise_private.live_playlist(p_action text,p_value text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); entry noise_private.live_playlist_codes%rowtype; raw text; v jsonb;
begin
 if me is null or not public.noise_social_member(me) then raise exception 'Unauthorized' using errcode='42501';end if;
 if p_action='publish' then
  if not exists(select 1 from public.sonora_library l cross join lateral jsonb_array_elements(coalesce(l.data->'playlists','[]'::jsonb)) p where l.user_id=me and p->>'id'=p_value) then raise exception 'Playlist unavailable';end if;
  raw:=upper(substr(encode(extensions.digest(me::text||':'||p_value,'sha256'),'hex'),1,16));
  insert into noise_private.live_playlist_codes(code,owner_id,playlist_id) values('SNR-'||substr(raw,1,4)||'-'||substr(raw,5,4)||'-'||substr(raw,9,4)||'-'||substr(raw,13,4),me,p_value) on conflict(owner_id,playlist_id) do nothing;
  select * into entry from noise_private.live_playlist_codes where owner_id=me and playlist_id=p_value;return jsonb_build_object('code',entry.code);
 elsif p_action='resolve' then
  select * into entry from noise_private.live_playlist_codes where code=p_value;
  if not found then return null;end if;
  if not public.noise_social_member(entry.owner_id) or (entry.owner_id<>me and not public.noise_social_are_friends(me,entry.owner_id)) then return jsonb_build_object('unavailable',true);end if;
  v:=noise_private.profile_view(entry.owner_id,entry.playlist_id,0);
  if jsonb_array_length(v->'playlists')=0 then return jsonb_build_object('unavailable',true);end if;
  return jsonb_build_object('playlist',(v->'playlists')->0,'profile',v->'profile','owner_id',entry.owner_id,'playlist_id',entry.playlist_id,'code',entry.code);
 else raise exception 'Invalid action';end if;
end $$;
revoke all on function noise_private.live_playlist(text,text) from public,anon;
grant execute on function noise_private.live_playlist(text,text) to authenticated;
create or replace function public.noise_live_playlist(p_action text,p_value text)
returns jsonb language sql security invoker set search_path='' as $$select noise_private.live_playlist(p_action,p_value)$$;
revoke all on function public.noise_live_playlist(text,text) from public,anon;
grant execute on function public.noise_live_playlist(text,text) to authenticated;
