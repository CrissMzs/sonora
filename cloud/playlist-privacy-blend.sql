-- Default-private playlists; public listings and linked references share the same access rule.
-- Based on the deployed functions, retaining existing cover/mix projections.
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
 select jsonb_build_object('user_id',p_user,'display_name',public.noise_social_name(p_user),'avatar',case when allowed and p.avatar ~ '^r2j:[a-f0-9]{64}$' then p.avatar else null end,'is_friend',allowed and me<>p_user,'is_self',me=p_user)
 into profile from auth.users u left join public.noise_social_profiles p on p.user_id=u.id where u.id=p_user;
 -- Only explicitly public playlists appear in profiles, including the owner's preview.

 off := greatest(0,least(10000,coalesce(p_offset,0)));
 if p_playlist is not null and (length(p_playlist)>150 or length(p_playlist)=0) then raise exception 'Invalid playlist' using errcode='22023'; end if;
 select coalesce(jsonb_agg(q.item order by q.ord),'[]'::jsonb) into page from (
  select e.ord, jsonb_build_object('id',e.p->>'id','name',left(e.p->>'name',70),'description',left(coalesce(e.p->>'description',''),200),
   'cover',case when (e.p->>'cover') ~ '^r2j:[a-f0-9]{64}$' then e.p->>'cover' else null end,
   'spotifyCover',case when (e.p->'spotifyCover'->>'id') ~ '^[A-Za-z0-9]{22}$' then jsonb_build_object('id',e.p->'spotifyCover'->>'id') else null end,
   'count',case when jsonb_typeof(e.p->'tracks')='array' then jsonb_array_length(e.p->'tracks') else 0 end,
   'owner_id',p_user,'owner_name',profile->>'display_name','isPublic',coalesce(e.p->'isPublic'='true'::jsonb,false))
   || case when p_playlist is not null then jsonb_build_object('tracks',case when jsonb_typeof(e.p->'tracks')='array' then e.p->'tracks' else '[]'::jsonb end) || case when jsonb_typeof(e.p->'mix')='object' and octet_length((e.p->'mix')::text)<=2000000 then jsonb_build_object('mix',e.p->'mix') else '{}'::jsonb end else '{}'::jsonb end as item
  from public.sonora_library l
  cross join lateral jsonb_array_elements(case when jsonb_typeof(l.data->'playlists')='array' then l.data->'playlists' else '[]'::jsonb end) with ordinality e(p,ord)
  where l.user_id=p_user and jsonb_typeof(e.p)='object' and length(e.p->>'id') between 1 and 150 and length(e.p->>'name') between 1 and 70
    and (e.p->'isPublic' = 'true'::jsonb or (me=p_user and p_playlist is not null))
    and (p_playlist is null or e.p->>'id'=p_playlist)
  order by e.ord offset (case when p_playlist is null then off else 0 end) limit (case when p_playlist is null then 41 else 1 end)
 ) q;
 select coalesce(jsonb_agg(v order by n),'[]'::jsonb) into lists from jsonb_array_elements(page) with ordinality j(v,n) where n<=40;
 return jsonb_build_object('profile',profile,'playlists',lists,'more',jsonb_array_length(page)>40);
end $function$;

CREATE OR REPLACE FUNCTION noise_private.follow_list(p_action text DEFAULT 'list'::text, p_owner uuid DEFAULT NULL::uuid, p_playlist text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid:=auth.uid(); result jsonb;
begin
 if me is null or not public.noise_social_member(me) then raise exception 'Unauthorized' using errcode='42501';end if;
 if p_action='add' then
  if p_owner is null or p_owner=me or not public.noise_social_member(p_owner) then raise exception 'Not authorized' using errcode='42501';end if;
  if not exists(select 1 from public.sonora_library l cross join lateral jsonb_array_elements(coalesce(l.data->'playlists','[]'::jsonb)) p where l.user_id=p_owner and p->>'id'=p_playlist and p->'isPublic'='true'::jsonb) then raise exception 'Playlist unavailable';end if;
  if (select count(*) from noise_private.playlist_follows where follower=me)>=200 then raise exception 'Follow limit';end if;
  insert into noise_private.playlist_follows(follower,owner_id,playlist_id) values(me,p_owner,p_playlist) on conflict do nothing;
 elsif p_action='remove' then delete from noise_private.playlist_follows where follower=me and owner_id=p_owner and playlist_id=p_playlist;
 elsif p_action<>'list' then raise exception 'Invalid action';end if;
 select coalesce(jsonb_agg(jsonb_build_object('owner_id',f.owner_id,'id',f.playlist_id,'owner_name',public.noise_social_name(f.owner_id),'name',left(p.item->>'name',70),'cover',case when p.item->>'cover' ~ '^r2j:[a-f0-9]{64}$' then p.item->>'cover' end,'spotifyCover',case when p.item->'spotifyCover'->>'id' ~ '^[A-Za-z0-9]{22}$' then p.item->'spotifyCover' end,'count',jsonb_array_length(coalesce(p.item->'tracks','[]'::jsonb))) order by f.created_at desc),'[]'::jsonb) into result
 from noise_private.playlist_follows f join public.sonora_library l on l.user_id=f.owner_id
 cross join lateral (select item from jsonb_array_elements(coalesce(l.data->'playlists','[]'::jsonb)) item where item->>'id'=f.playlist_id and item->'isPublic'='true'::jsonb limit 1) p
 where f.follower=me and public.noise_social_member(f.owner_id);
 return result;
end $function$;

CREATE OR REPLACE FUNCTION noise_private.live_playlist(p_action text, p_value text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid:=auth.uid(); entry noise_private.live_playlist_codes%rowtype; raw text; v jsonb;
begin
 if me is null or not public.noise_social_member(me) then raise exception 'Unauthorized' using errcode='42501';end if;
 if p_action='publish' then
  if not exists(select 1 from public.sonora_library l cross join lateral jsonb_array_elements(coalesce(l.data->'playlists','[]'::jsonb)) p where l.user_id=me and p->>'id'=p_value and p->'isPublic'='true'::jsonb) then raise exception 'Playlist unavailable';end if;
  raw:=upper(substr(encode(extensions.digest(me::text||':'||p_value,'sha256'),'hex'),1,16));
  insert into noise_private.live_playlist_codes(code,owner_id,playlist_id) values('SNR-'||substr(raw,1,4)||'-'||substr(raw,5,4)||'-'||substr(raw,9,4)||'-'||substr(raw,13,4),me,p_value) on conflict(owner_id,playlist_id) do nothing;
  select * into entry from noise_private.live_playlist_codes where owner_id=me and playlist_id=p_value;return jsonb_build_object('code',entry.code);
 elsif p_action='resolve' then
  select * into entry from noise_private.live_playlist_codes where code=p_value;
  if not found then return null;end if;
  if not public.noise_social_member(entry.owner_id) then return jsonb_build_object('unavailable',true);end if;
  if not exists(select 1 from public.sonora_library l cross join lateral jsonb_array_elements(coalesce(l.data->'playlists','[]'::jsonb)) p where l.user_id=entry.owner_id and p->>'id'=entry.playlist_id and p->'isPublic'='true'::jsonb) then return jsonb_build_object('unavailable',true);end if;
  v:=noise_private.profile_view(entry.owner_id,entry.playlist_id,0);
  if jsonb_array_length(v->'playlists')=0 then return jsonb_build_object('unavailable',true);end if;
  return jsonb_build_object('playlist',(v->'playlists')->0,'profile',v->'profile','owner_id',entry.owner_id,'playlist_id',entry.playlist_id,'code',entry.code);
 else raise exception 'Invalid action';end if;
end $function$;

CREATE OR REPLACE FUNCTION noise_private.playlist_previews(p_codes text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid:=auth.uid(); result jsonb;
begin
 if me is null or not public.noise_social_member(me) then raise exception 'Unauthorized' using errcode='42501';end if;
 if coalesce(cardinality(p_codes),0)>16 then raise exception 'Too many codes';end if;
 select coalesce(jsonb_agg(jsonb_build_object('code',c.code,'owner_id',c.owner_id,'owner_name',public.noise_social_name(c.owner_id),'name',left(p.item->>'name',70),'cover',case when p.item->>'cover' ~ '^r2j:[a-f0-9]{64}$' then p.item->>'cover' end,'spotifyCover',case when p.item->'spotifyCover'->>'id' ~ '^[A-Za-z0-9]{22}$' then p.item->'spotifyCover' end,'count',jsonb_array_length(coalesce(p.item->'tracks','[]'::jsonb)),'first_track',p.item->'tracks'->>0)),'[]'::jsonb) into result
 from noise_private.live_playlist_codes c join public.sonora_library l on l.user_id=c.owner_id
 cross join lateral(select item from jsonb_array_elements(coalesce(l.data->'playlists','[]'::jsonb)) item where item->>'id'=c.playlist_id and item->'isPublic'='true'::jsonb limit 1)p
 where c.code=any(p_codes) and public.noise_social_member(c.owner_id);
 return result;
end $function$;

CREATE OR REPLACE FUNCTION noise_private.notify_playlist_followers()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare old_lists jsonb; new_lists jsonb; recipient record;
begin
 old_lists:=case when TG_OP='INSERT' then '[]'::jsonb else coalesce(old.data->'playlists','[]'::jsonb) end;
 new_lists:=case when TG_OP='DELETE' then '[]'::jsonb else coalesce(new.data->'playlists','[]'::jsonb) end;
 if old_lists is not distinct from new_lists then return null;end if;
 for recipient in
  select f.follower, jsonb_agg(f.playlist_id) as ids
  from noise_private.playlist_follows f
  where f.owner_id=case when TG_OP='DELETE' then old.user_id else new.user_id end
    and public.noise_social_member(f.follower)
    and (select p from jsonb_array_elements(old_lists) p where p->>'id'=f.playlist_id limit 1)
        is distinct from (select p from jsonb_array_elements(new_lists) p where p->>'id'=f.playlist_id limit 1)
  group by f.follower
 loop
  begin
   perform realtime.send(jsonb_build_object('owner_id',case when TG_OP='DELETE' then old.user_id else new.user_id end,'ids',recipient.ids),'playlist-changed','noise-k-v1:'||recipient.follower::text,true);
  exception when others then
   -- Never prevent a library edit because a notification could not be sent.
   null;
  end;
 end loop;
 return null;
end $function$;


-- A Blend requires an explicit choice in the chat by each participant.
-- The private rows never leave the database: only a fixed list of track IDs does.
create table if not exists noise_private.blend_pairs (
  id uuid not null default gen_random_uuid(),
  user_a uuid not null references auth.users(id) on delete cascade,
  user_b uuid not null references auth.users(id) on delete cascade,
  consent_a boolean not null default false,
  consent_b boolean not null default false,
  tracks jsonb,
  primary key (user_a,user_b),
  unique(id),
  check (user_a < user_b),
  check (tracks is null or (jsonb_typeof(tracks)='array' and jsonb_array_length(tracks)<=30))
);
alter table noise_private.blend_pairs enable row level security;
revoke all on noise_private.blend_pairs from public,anon,authenticated;

-- Safe bounded counters; no arbitrary user-provided text is cast to numbers.
create or replace function noise_private.blend_counter(v jsonb)
returns double precision language sql immutable set search_path='' as $$
 select case when jsonb_typeof(v)='number' then greatest(0,least(86400,(v::numeric)))::double precision else 0 end
$$;
revoke all on function noise_private.blend_counter(jsonb) from public,anon,authenticated;

-- Same direct ADN signal weights and 90-day decay as createADN, plus old listens
-- as a weak fallback. Artist and genre affinities connect the two sets of tastes.
create or replace function noise_private.blend_selection(a uuid,b uuid)
returns jsonb language sql stable set search_path='' as $$
 with library as (
  select user_id,data from public.sonora_library where user_id in (a,b)
 ), evidence as (
  select l.user_id,r->>'id' id, nullif(lower(trim(r->>'artist')),'') artist,
   case when jsonb_typeof(r->'genres')='array' then r->'genres' else '[]'::jsonb end genres,
   (3*noise_private.blend_counter(r->'completed')+.4*noise_private.blend_counter(r->'partial')-3*noise_private.blend_counter(r->'skipped')-1.5*noise_private.blend_counter(r->'removedLikes')
    +case when not (r ?| array['completed','partial','skipped','removedLikes']) then .15*ln(1+noise_private.blend_counter(r->'seconds')/60)+.1*ln(1+noise_private.blend_counter(r->'plays')) else 0 end)
    *power(2::double precision,-greatest(0,current_date-case when pg_input_is_valid(r->>'day','date') then (r->>'day')::date else current_date end)/90.0) weight
  from library l cross join lateral jsonb_array_elements(case when jsonb_typeof(l.data->'wrapped')='array' then l.data->'wrapped' else '[]'::jsonb end) r
  where length(r->>'id') between 1 and 150
  union all
  select l.user_id,f.id,null,'[]'::jsonb,5 from library l
  cross join lateral (select distinct value id from jsonb_array_elements_text(case when jsonb_typeof(l.data->'favorites')='array' then l.data->'favorites' else '[]'::jsonb end) where length(value) between 1 and 150) f
 ), direct as (
  select user_id,id,sum(weight) score from evidence group by user_id,id
 ), metadata as (
  select id,max(artist) artist from evidence group by id
 ), tags as (
  select distinct e.id,lower(trim(t.value)) tag from evidence e cross join lateral jsonb_array_elements_text(e.genres) t where length(t.value) between 1 and 100
 ), artist_taste as (
  select d.user_id,m.artist,sum(d.score) score from direct d join metadata m using(id) where m.artist is not null group by d.user_id,m.artist
 ), genre_taste as (
  select d.user_id,t.tag,sum(d.score) score from direct d join tags t using(id) group by d.user_id,t.tag
 ), candidates as (
  select distinct id from direct where score>0
 ), scored as (
  select c.id,u.uid,
   .5*tanh(coalesce(d.score,0)/8)+.3*tanh(coalesce(at.score,0)/12)+.2*coalesce(g.score,0) score
  from candidates c cross join (values(a),(b)) u(uid)
  left join direct d on d.user_id=u.uid and d.id=c.id
  left join metadata m on m.id=c.id
  left join artist_taste at on at.user_id=u.uid and at.artist=m.artist
  left join lateral (select avg(tanh(coalesce(gt.score,0)/12)) score from tags t left join genre_taste gt on gt.user_id=u.uid and gt.tag=t.tag where t.id=c.id) g on true
 ), joint as (
  select id,max(score) filter(where uid=a) sa,max(score) filter(where uid=b) sb from scored group by id
 ), ordered as (
  select id,case when sa>=sb then 0 else 1 end side,
   row_number() over (partition by case when sa>=sb then 0 else 1 end order by greatest(sa,sb)+.65*least(sa,sb) desc,id) position
  from joint where greatest(sa,sb)>0 and least(sa,sb)>-.45
 ), result as (
  select id,position,side from ordered order by position,side,id limit 30
 )
 select case when exists(select 1 from direct where user_id=a and score>0) and exists(select 1 from direct where user_id=b and score>0)
 then coalesce((select jsonb_agg(id order by position,side,id) from result),'[]'::jsonb) else '[]'::jsonb end
$$;
revoke all on function noise_private.blend_selection(uuid,uuid) from public,anon,authenticated;

create or replace function noise_private.blend_chat(p_peer uuid,p_action text default 'status')
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); a uuid; b uuid; pair noise_private.blend_pairs%rowtype; joined boolean; result jsonb;
begin
 if me is null or p_peer is null or me=p_peer or not public.noise_social_member(me) or not public.noise_social_member(p_peer) or not public.noise_social_are_friends(me,p_peer) then
  raise exception 'Blend unavailable' using errcode='42501';
 end if;
 if p_action not in ('join','status','cancel') or p_action is null then raise exception 'Invalid action' using errcode='22023';end if;
 a:=least(me,p_peer); b:=greatest(me,p_peer);
 if p_action='join' then
  insert into noise_private.blend_pairs(user_a,user_b) values(a,b) on conflict do nothing;
 end if;
 select * into pair from noise_private.blend_pairs where user_a=a and user_b=b for update;
 if not found then return jsonb_build_object('status','new');end if;
 if p_action='cancel' then
  if pair.tracks is null then update noise_private.blend_pairs set consent_a=case when me=a then false else consent_a end,consent_b=case when me=b then false else consent_b end where user_a=a and user_b=b;end if;
  return jsonb_build_object('status','cancelled');
 end if;
 if p_action='join' then
  joined:=not case when me=a then pair.consent_a else pair.consent_b end;
  update noise_private.blend_pairs set consent_a=consent_a or me=a,consent_b=consent_b or me=b where user_a=a and user_b=b returning * into pair;
 end if;
 if not (case when me=a then pair.consent_a else pair.consent_b end) then
  return jsonb_build_object('status',case when (case when me=a then pair.consent_b else pair.consent_a end) then 'invited' else 'new' end);
 end if;
 if not (pair.consent_a and pair.consent_b) then return jsonb_build_object('status','waiting','invite',coalesce(joined,false));end if;
 if pair.tracks is null then
  result:=noise_private.blend_selection(a,b);
  if jsonb_array_length(result)=0 then return jsonb_build_object('status','insufficient');end if;
  update noise_private.blend_pairs set tracks=result where user_a=a and user_b=b returning * into pair;
 end if;
 return jsonb_build_object('status','ready','id',pair.id,'tracks',pair.tracks,'joined',coalesce(joined,false));
end $$;
revoke all on function noise_private.blend_chat(uuid,text) from public,anon,authenticated;
grant execute on function noise_private.blend_chat(uuid,text) to authenticated;
create or replace function public.noise_blend_chat(p_peer uuid,p_action text default 'status')
returns jsonb language sql security invoker set search_path='' as $$ select noise_private.blend_chat(p_peer,p_action) $$;
revoke all on function public.noise_blend_chat(uuid,text) from public,anon,authenticated;
grant execute on function public.noise_blend_chat(uuid,text) to authenticated;
