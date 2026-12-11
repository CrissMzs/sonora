create table if not exists noise_private.playlist_follows (
 follower uuid not null references auth.users(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 playlist_id text not null check(length(playlist_id) between 1 and 150),
 created_at timestamptz not null default now(),
 primary key(follower,owner_id,playlist_id),check(follower<>owner_id)
);
alter table noise_private.playlist_follows enable row level security;
revoke all on noise_private.playlist_follows from public,anon,authenticated;
create index if not exists playlist_follows_owner on noise_private.playlist_follows(owner_id,playlist_id);
create or replace function noise_private.follow_list(p_action text default 'list',p_owner uuid default null,p_playlist text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); result jsonb;
begin
 if me is null or not public.noise_social_member(me) then raise exception 'Unauthorized' using errcode='42501';end if;
 if p_action='add' then
  if p_owner is null or p_owner=me or not public.noise_social_are_friends(me,p_owner) or not public.noise_social_member(p_owner) then raise exception 'Not authorized' using errcode='42501';end if;
  if not exists(select 1 from public.sonora_library l cross join lateral jsonb_array_elements(coalesce(l.data->'playlists','[]'::jsonb)) p where l.user_id=p_owner and p->>'id'=p_playlist) then raise exception 'Playlist unavailable';end if;
  if (select count(*) from noise_private.playlist_follows where follower=me)>=200 then raise exception 'Follow limit';end if;
  insert into noise_private.playlist_follows(follower,owner_id,playlist_id) values(me,p_owner,p_playlist) on conflict do nothing;
 elsif p_action='remove' then delete from noise_private.playlist_follows where follower=me and owner_id=p_owner and playlist_id=p_playlist;
 elsif p_action<>'list' then raise exception 'Invalid action';end if;
 select coalesce(jsonb_agg(jsonb_build_object('owner_id',f.owner_id,'id',f.playlist_id,'owner_name',public.noise_social_name(f.owner_id),'name',left(p.item->>'name',70),'cover',case when p.item->>'cover' ~ '^r2j:[a-f0-9]{64}$' then p.item->>'cover' end,'spotifyCover',case when p.item->'spotifyCover'->>'id' ~ '^[A-Za-z0-9]{22}$' then p.item->'spotifyCover' end,'count',jsonb_array_length(coalesce(p.item->'tracks','[]'::jsonb))) order by f.created_at desc),'[]'::jsonb) into result
 from noise_private.playlist_follows f join public.sonora_library l on l.user_id=f.owner_id
 cross join lateral (select item from jsonb_array_elements(coalesce(l.data->'playlists','[]'::jsonb)) item where item->>'id'=f.playlist_id limit 1) p
 where f.follower=me and public.noise_social_member(f.owner_id) and public.noise_social_are_friends(me,f.owner_id);
 return result;
end $$;
revoke all on function noise_private.follow_list(text,uuid,text) from public,anon;
grant execute on function noise_private.follow_list(text,uuid,text) to authenticated;
create or replace function public.noise_follow_list(p_action text default 'list',p_owner uuid default null,p_playlist text default null)
returns jsonb language sql security invoker set search_path='' as $$ select noise_private.follow_list(p_action,p_owner,p_playlist) $$;
revoke all on function public.noise_follow_list(text,uuid,text) from public,anon;
grant execute on function public.noise_follow_list(text,uuid,text) to authenticated;
