alter table public.noise_social_tops add column if not exists recent_tracks text[] not null default '{}';
alter table public.noise_social_tops add constraint noise_recent_tracks_limit check(cardinality(recent_tracks)<=10 and array_position(recent_tracks,null) is null);
create or replace function public.noise_social_publish_top_v2(p_tracks text[],p_recent text[])
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null or not public.noise_social_member(auth.uid()) then raise exception 'Membership required' using errcode='42501';end if;
 if p_tracks is null or p_recent is null or cardinality(p_tracks)>10 or cardinality(p_recent)>10 or exists(select 1 from unnest(p_tracks||p_recent) x where x is null or char_length(x) not between 1 and 128) then raise exception 'Invalid activity';end if;
 update public.noise_social_tops set tracks=p_tracks,recent_tracks=p_recent,updated_at=now() where user_id=auth.uid() and enabled;
 return found;
end $$;
create or replace function public.noise_social_top_snapshot()
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('enabled',coalesce((select t.enabled from public.noise_social_tops t where t.user_id=auth.uid()),false),
 'friends',coalesce((select jsonb_agg(jsonb_build_object('user_id',t.user_id,'tracks',t.tracks,'recent_tracks',t.recent_tracks)) from public.noise_social_tops t where t.user_id<>auth.uid() and t.enabled),'[]'::jsonb))
$$;
create or replace function public.noise_social_set_top_sharing(p_enabled boolean)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null or not public.noise_social_member(auth.uid()) then raise exception 'Membership required' using errcode='42501';end if;
 insert into public.noise_social_tops(user_id,enabled,tracks,recent_tracks) values(auth.uid(),coalesce(p_enabled,false),'{}','{}')
 on conflict(user_id) do update set enabled=excluded.enabled,tracks=case when excluded.enabled then noise_social_tops.tracks else '{}'::text[] end,recent_tracks=case when excluded.enabled then noise_social_tops.recent_tracks else '{}'::text[] end,updated_at=now();
 return coalesce(p_enabled,false);
end $$;
revoke all on function public.noise_social_publish_top_v2(text[],text[]) from public,anon;
grant execute on function public.noise_social_publish_top_v2(text[],text[]) to authenticated;
