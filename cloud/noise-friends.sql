-- Nøise Friends v1. Apply AFTER cloud/noise-social.sql. Safe to run again.
-- Existing accounts, music, library and notifications remain intact.
begin;
create table if not exists public.noise_social_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check(char_length(btrim(display_name)) between 1 and 60),
 avatar text check(avatar is null or (char_length(avatar)<=32791 and avatar ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]*={0,2}$')),
 updated_at timestamptz not null default now()
);
create table if not exists public.noise_social_friend_codes (
 user_id uuid primary key references auth.users(id) on delete cascade,
 code text unique not null check(code ~ '^[A-F0-9]{16}$')
);
create table if not exists public.noise_social_friendships (
 user_a uuid not null references auth.users(id) on delete cascade,
 user_b uuid not null references auth.users(id) on delete cascade,
 active boolean not null default true,
 updated_at timestamptz not null default now(),
 primary key(user_a,user_b), check(user_a<user_b)
);
create index if not exists noise_social_friendships_b on public.noise_social_friendships(user_b,user_a);
alter table public.noise_social_profiles enable row level security;
alter table public.noise_social_friend_codes enable row level security;
alter table public.noise_social_friendships enable row level security;
revoke all on public.noise_social_profiles,public.noise_social_friend_codes,public.noise_social_friendships from public,anon,authenticated;
grant select on public.noise_social_profiles,public.noise_social_friendships to authenticated;
-- Codes are never directly readable by clients. Only the owner receives their own code.
create or replace function public.noise_social_are_friends(a uuid,b uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(auth.uid() in (a,b),false) and public.noise_social_member(a) and public.noise_social_member(b)
 and exists(select 1 from public.noise_social_friendships f where f.user_a=least(a,b) and f.user_b=greatest(a,b) and f.active)
$$;
revoke all on function public.noise_social_are_friends(uuid,uuid) from public,anon,authenticated;
grant execute on function public.noise_social_are_friends(uuid,uuid) to authenticated;
drop policy if exists noise_social_profiles_read on public.noise_social_profiles;
create policy noise_social_profiles_read on public.noise_social_profiles for select to authenticated
 using(public.noise_social_member(auth.uid()) and (user_id=auth.uid() or public.noise_social_are_friends(auth.uid(),user_id)));
drop policy if exists noise_social_friendships_read on public.noise_social_friendships;
create policy noise_social_friendships_read on public.noise_social_friendships for select to authenticated
 using(public.noise_social_member(auth.uid()) and auth.uid() in (user_a,user_b));
drop policy if exists noise_social_activity_read on public.noise_social_activity;
create policy noise_social_activity_read on public.noise_social_activity for select to authenticated
 using(public.noise_social_member(auth.uid()) and (user_id=auth.uid() or public.noise_social_are_friends(auth.uid(),user_id)));
create or replace function public.noise_social_name(who uuid)
returns text language sql stable security definer set search_path='' as $$
 select left(coalesce(p.display_name,nullif(btrim(u.raw_user_meta_data->>'display_name'),''),nullif(split_part(u.email,'@',1),''),'Colaborador'),60)
 from auth.users u left join public.noise_social_profiles p on p.user_id=u.id where u.id=who
$$;
revoke all on function public.noise_social_name(uuid) from public,anon,authenticated;
create or replace function public.noise_social_my_code(p_rotate boolean default false)
returns text language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); result text; candidate text;
begin
 if not public.noise_social_member(me) then raise exception 'Social membership required' using errcode='42501'; end if;
 -- Serialize requests for the same account, including simultaneous first starts.
 perform pg_advisory_xact_lock(hashtextextended(me::text,0));
 select c.code into result from public.noise_social_friend_codes c where c.user_id=me;
 if result is null or p_rotate then
  loop
   candidate:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)||right(replace(gen_random_uuid()::text,'-',''),8));
   begin
    insert into public.noise_social_friend_codes(user_id,code) values(me,candidate)
     on conflict(user_id) do update set code=excluded.code returning code into result;
    exit;
   exception when unique_violation then null;
   end;
  end loop;
 end if;
 return 'SNR-F-'||substr(result,1,4)||'-'||substr(result,5,4)||'-'||substr(result,9,4)||'-'||substr(result,13,4);
end $$;
create or replace function public.noise_social_directory()
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); result jsonb;
begin
 if not public.noise_social_member(me) then raise exception 'Social membership required' using errcode='42501'; end if;
 select jsonb_build_object('user_id',me,'display_name',public.noise_social_name(me),'avatar',p.avatar) into result
 from auth.users u left join public.noise_social_profiles p on p.user_id=u.id where u.id=me;
 return jsonb_build_object('profile',result,'code',public.noise_social_my_code(false),
 'people',coalesce((select jsonb_agg(to_jsonb(x) order by x.is_friend desc,x.display_name,x.user_id) from (
 select u.id as user_id,public.noise_social_name(u.id) as display_name,
 public.noise_social_are_friends(me,u.id) as is_friend,
 case when public.noise_social_are_friends(me,u.id) then p.avatar else null end as avatar
 from auth.users u left join public.noise_social_profiles p on p.user_id=u.id
 where u.id<>me and public.noise_social_member(u.id)
 ) x),'[]'::jsonb));
end $$;
create or replace function public.noise_social_edit_profile(p_name text,p_avatar text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); clean text:=btrim(p_name);
begin
 if not public.noise_social_member(me) then raise exception 'Social membership required' using errcode='42501'; end if;
 if clean is null or char_length(clean) not between 1 and 60 or clean ~ '[[:cntrl:]]' then raise exception 'Invalid name'; end if;
 if p_avatar is not null and (char_length(p_avatar)>32791 or p_avatar !~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]*={0,2}$') then raise exception 'Invalid avatar'; end if;
 insert into public.noise_social_profiles(user_id,display_name,avatar) values(me,clean,p_avatar)
 on conflict(user_id) do update set display_name=excluded.display_name,avatar=excluded.avatar,updated_at=now();
 update public.noise_social_activity set display_name=clean where user_id=me;
 return public.noise_social_directory();
end $$;
create or replace function public.noise_social_add_friend(p_code text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); other uuid; normalized text;
begin
 if not public.noise_social_member(me) then raise exception 'Social membership required' using errcode='42501'; end if;
 if p_code is null or char_length(p_code)>64 then raise exception 'Invalid friend code'; end if;
 normalized:=regexp_replace(upper(btrim(p_code)),'[[:space:]-]','','g');
 if normalized !~ '^SNRF[A-F0-9]{16}$' then raise exception 'Invalid friend code'; end if;
 select c.user_id into other from public.noise_social_friend_codes c where c.code=substr(normalized,5) for share;
 if other is null or not public.noise_social_member(other) then raise exception 'Invalid friend code'; end if;
 if other=me then raise exception 'Cannot add yourself'; end if;
 insert into public.noise_social_friendships(user_a,user_b,active) values(least(me,other),greatest(me,other),true)
 on conflict(user_a,user_b) do update set active=true,updated_at=now();
 return public.noise_social_directory();
end $$;
create or replace function public.noise_social_remove_friend(p_user uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if not public.noise_social_member(me) then raise exception 'Social membership required' using errcode='42501'; end if;
 if p_user is null or p_user=me then raise exception 'Invalid friend'; end if;
 update public.noise_social_friendships set active=false,updated_at=now() where user_a=least(me,p_user) and user_b=greatest(me,p_user);
 return public.noise_social_directory();
end $$;
create or replace function public.noise_social_snapshot()
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if not public.noise_social_member(me) then raise exception 'Social membership required' using errcode='42501'; end if;
 return jsonb_build_object(
 'friendsVersion',1,'directory',public.noise_social_directory(),
 'activity',coalesce((select jsonb_agg(to_jsonb(a)) from public.noise_social_activity a where a.user_id<>me and public.noise_social_are_friends(me,a.user_id) and public.noise_social_member(a.user_id) and a.status<>'stopped' and a.expires_at>now()),'[]'::jsonb),
 'notifications',coalesce((select jsonb_agg(to_jsonb(n) order by n.created_at desc) from (select * from public.noise_social_notifications where recipient_id=me and created_at>now()-interval '30 days' order by created_at desc limit 100)n),'[]'::jsonb),
 'liked',coalesce((select jsonb_agg(n.listen_id) from public.noise_social_notifications n join public.noise_social_activity a on a.user_id=n.recipient_id and a.listen_id=n.listen_id where n.sender_id=me and public.noise_social_are_friends(me,a.user_id) and a.expires_at>now()),'[]'::jsonb));
end $$;

create or replace function public.noise_social_like(p_recipient uuid,p_listen uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); song text; added uuid;
begin
 if not public.noise_social_member(me) or not public.noise_social_member(p_recipient) or me=p_recipient or not public.noise_social_are_friends(me,p_recipient) then raise exception 'Social membership required' using errcode='42501'; end if;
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

revoke all on function public.noise_social_my_code(boolean),public.noise_social_directory(),public.noise_social_edit_profile(text,text),public.noise_social_add_friend(text),public.noise_social_remove_friend(uuid),public.noise_social_snapshot(),public.noise_social_like(uuid,uuid) from public,anon,authenticated;
grant execute on function public.noise_social_my_code(boolean),public.noise_social_directory(),public.noise_social_edit_profile(text,text),public.noise_social_add_friend(text),public.noise_social_remove_friend(uuid),public.noise_social_snapshot(),public.noise_social_like(uuid,uuid) to authenticated;
do $$ begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='noise_social_profiles') then alter publication supabase_realtime add table public.noise_social_profiles; end if;
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='noise_social_friendships') then alter publication supabase_realtime add table public.noise_social_friendships; end if;
end $$;
commit;
