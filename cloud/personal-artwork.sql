-- R2 artwork references, not embedded JPEGs in profile projections.
alter table public.noise_social_profiles drop constraint noise_social_profiles_avatar_check;
alter table public.noise_social_profiles add constraint noise_social_profiles_avatar_check check (avatar is null or avatar ~ '^r2j:[a-f0-9]{64}$' or (char_length(avatar)<=32791 and avatar ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]*={0,2}$'));
CREATE OR REPLACE FUNCTION noise_private.profile_view(p_user uuid, p_playlist text DEFAULT NULL::text, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := auth.uid(); allowed boolean; profile jsonb; lists jsonb := '[]'::jsonb; page jsonb; off integer;
begin
 if me is null or not public.noise_social_member(me) or not public.noise_social_member(p_user) then
  raise exception 'Profile unavailable' using errcode='42501';
 end if;
 allowed := me=p_user or public.noise_social_are_friends(me,p_user);
 select jsonb_build_object('user_id',p_user,'display_name',public.noise_social_name(p_user),'avatar',case when allowed and p.avatar ~ '^r2j:[a-f0-9]{64},'is_friend',allowed and me<>p_user,'is_self',me=p_user)
 into profile from auth.users u left join public.noise_social_profiles p on p.user_id=u.id where u.id=p_user;
 if not allowed then return jsonb_build_object('profile',profile,'playlists',lists,'more',false); end if;
 off := greatest(0,least(10000,coalesce(p_offset,0)));
 if p_playlist is not null and (length(p_playlist)>150 or length(p_playlist)=0) then raise exception 'Invalid playlist' using errcode='22023'; end if;
 select coalesce(jsonb_agg(q.item order by q.ord),'[]'::jsonb) into page from (
  select e.ord, jsonb_build_object('id',e.p->>'id','name',left(e.p->>'name',70),'description',left(coalesce(e.p->>'description',''),200),
   'cover',case when (e.p->>'cover') ~ '^r2j:[a-f0-9]{64} then e.p->>'cover' else null end,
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
end $function$
 then e.p->>'cover' else null end,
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
end $function$
 then p.avatar else null end,'is_friend',allowed and me<>p_user,'is_self',me=p_user)
 into profile from auth.users u left join public.noise_social_profiles p on p.user_id=u.id where u.id=p_user;
 if not allowed then return jsonb_build_object('profile',profile,'playlists',lists,'more',false); end if;
 off := greatest(0,least(10000,coalesce(p_offset,0)));
 if p_playlist is not null and (length(p_playlist)>150 or length(p_playlist)=0) then raise exception 'Invalid playlist' using errcode='22023'; end if;
 select coalesce(jsonb_agg(q.item order by q.ord),'[]'::jsonb) into page from (
  select e.ord, jsonb_build_object('id',e.p->>'id','name',left(e.p->>'name',70),'description',left(coalesce(e.p->>'description',''),200),
   'cover',case when (e.p->>'cover') ~ '^r2j:[a-f0-9]{64} then e.p->>'cover' else null end,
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
end $function$
 then e.p->>'cover' else null end,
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
end $function$
;
CREATE OR REPLACE FUNCTION public.noise_social_edit_profile(p_name text, p_avatar text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid:=auth.uid(); clean text:=btrim(p_name);
begin
 if not public.noise_social_member(me) then raise exception 'Social membership required' using errcode='42501'; end if;
 if clean is null or char_length(clean) not between 1 and 60 or clean ~ '[[:cntrl:]]' then raise exception 'Invalid name'; end if;
 if p_avatar is not null and p_avatar !~ '^r2j:[a-f0-9]{64} then raise exception 'Invalid avatar'; end if;
 insert into public.noise_social_profiles(user_id,display_name,avatar) values(me,clean,p_avatar)
 on conflict(user_id) do update set display_name=excluded.display_name,avatar=excluded.avatar,updated_at=now();
 update public.noise_social_activity set display_name=clean where user_id=me;
 return public.noise_social_directory();
end $function$
 then raise exception 'Invalid avatar'; end if;
 insert into public.noise_social_profiles(user_id,display_name,avatar) values(me,clean,p_avatar)
 on conflict(user_id) do update set display_name=excluded.display_name,avatar=excluded.avatar,updated_at=now();
 update public.noise_social_activity set display_name=clean where user_id=me;
 return public.noise_social_directory();
end $function$
;
