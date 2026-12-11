-- Profiles reuse existing accounts and the private library; no new user-data table.
-- Only active members can see a name. Playlists and avatars are visible to their
-- owner and mutual friends. Never expose favorites, stats, credentials or audio URLs.
create schema if not exists noise_private;
revoke all on schema noise_private from public, anon;
grant usage on schema noise_private to authenticated;
create or replace function noise_private.profile_view(p_user uuid, p_playlist text default null, p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); allowed boolean; profile jsonb; lists jsonb := '[]'::jsonb; page jsonb; off integer;
begin
 if me is null or not public.noise_social_member(me) or not public.noise_social_member(p_user) then
  raise exception 'Profile unavailable' using errcode='42501';
 end if;
 allowed := me=p_user or public.noise_social_are_friends(me,p_user);
 select jsonb_build_object('user_id',p_user,'display_name',public.noise_social_name(p_user),'avatar',case when allowed then p.avatar else null end,'is_friend',allowed and me<>p_user,'is_self',me=p_user)
 into profile from auth.users u left join public.noise_social_profiles p on p.user_id=u.id where u.id=p_user;
 if not allowed then return jsonb_build_object('profile',profile,'playlists',lists,'more',false); end if;
 off := greatest(0,least(10000,coalesce(p_offset,0)));
 if p_playlist is not null and (length(p_playlist)>150 or length(p_playlist)=0) then raise exception 'Invalid playlist' using errcode='22023'; end if;
 select coalesce(jsonb_agg(q.item order by q.ord),'[]'::jsonb) into page from (
  select e.ord, jsonb_build_object('id',e.p->>'id','name',left(e.p->>'name',70),'description',left(coalesce(e.p->>'description',''),200),
   'cover',case when length(e.p->>'cover')<=32791 and (e.p->>'cover') ~ '^data:image/jpeg;base64,/9j/' then e.p->>'cover' else null end,
   'spotifyCover',case when (e.p->'spotifyCover'->>'id') ~ '^[A-Za-z0-9]{22}$' then jsonb_build_object('id',e.p->'spotifyCover'->>'id') else null end,
   'count',case when jsonb_typeof(e.p->'tracks')='array' then jsonb_array_length(e.p->'tracks') else 0 end,
   'owner_id',p_user,'owner_name',profile->>'display_name')
   || case when p_playlist is not null then jsonb_build_object('tracks',case when jsonb_typeof(e.p->'tracks')='array' then e.p->'tracks' else '[]'::jsonb end) else '{}'::jsonb end as item
  from public.sonora_library l
  cross join lateral jsonb_array_elements(case when jsonb_typeof(l.data->'playlists')='array' then l.data->'playlists' else '[]'::jsonb end) with ordinality e(p,ord)
  where l.user_id=p_user and jsonb_typeof(e.p)='object' and length(e.p->>'id') between 1 and 150 and length(e.p->>'name') between 1 and 70
    and (p_playlist is null or e.p->>'id'=p_playlist)
  order by e.ord offset (case when p_playlist is null then off else 0 end) limit (case when p_playlist is null then 41 else 1 end)
 ) q;
 select coalesce(jsonb_agg(v order by n),'[]'::jsonb) into lists from jsonb_array_elements(page) with ordinality j(v,n) where n<=40;
 return jsonb_build_object('profile',profile,'playlists',lists,'more',jsonb_array_length(page)>40);
end $$;
revoke all on function noise_private.profile_view(uuid,text,integer) from public, anon;
grant execute on function noise_private.profile_view(uuid,text,integer) to authenticated;
create or replace function public.noise_profile_view(p_user uuid,p_playlist text default null,p_offset integer default 0)
returns jsonb language sql stable security invoker set search_path = '' as $$
 select noise_private.profile_view(p_user,p_playlist,p_offset)
$$;
revoke all on function public.noise_profile_view(uuid,text,integer) from public, anon;
grant execute on function public.noise_profile_view(uuid,text,integer) to authenticated;
