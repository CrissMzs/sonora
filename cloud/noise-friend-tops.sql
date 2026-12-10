-- Friend top recommendations. Opt-in only; no individual listening history is exposed.
begin;
create table if not exists public.noise_social_tops (
 user_id uuid primary key references auth.users(id) on delete cascade,
 enabled boolean not null default false,
 tracks text[] not null default '{}' check(cardinality(tracks)<=10),
 updated_at timestamptz not null default now()
);
alter table public.noise_social_tops enable row level security;
revoke all on public.noise_social_tops from public,anon,authenticated;
grant select,insert,update on public.noise_social_tops to authenticated;
drop policy if exists noise_top_read on public.noise_social_tops;
create policy noise_top_read on public.noise_social_tops for select to authenticated
 using(public.noise_social_member(auth.uid()) and (user_id=auth.uid() or (enabled and public.noise_social_are_friends(auth.uid(),user_id))));
drop policy if exists noise_top_insert on public.noise_social_tops;
create policy noise_top_insert on public.noise_social_tops for insert to authenticated
 with check(user_id=auth.uid() and public.noise_social_member(auth.uid()));
drop policy if exists noise_top_update on public.noise_social_tops;
create policy noise_top_update on public.noise_social_tops for update to authenticated
 using(user_id=auth.uid() and public.noise_social_member(auth.uid()))
 with check(user_id=auth.uid() and public.noise_social_member(auth.uid()));
create or replace function public.noise_social_top_snapshot()
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('enabled',coalesce((select t.enabled from public.noise_social_tops t where t.user_id=auth.uid()),false),
 'friends',coalesce((select jsonb_agg(jsonb_build_object('user_id',t.user_id,'tracks',t.tracks)) from public.noise_social_tops t where t.user_id<>auth.uid() and t.enabled),'[]'::jsonb))
$$;
create or replace function public.noise_social_set_top_sharing(p_enabled boolean)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null or not public.noise_social_member(auth.uid()) then raise exception 'Membership required' using errcode='42501'; end if;
 insert into public.noise_social_tops(user_id,enabled,tracks) values(auth.uid(),coalesce(p_enabled,false),'{}')
 on conflict(user_id) do update set enabled=excluded.enabled,tracks=case when excluded.enabled then noise_social_tops.tracks else '{}'::text[] end,updated_at=now();
 return coalesce(p_enabled,false);
end $$;
create or replace function public.noise_social_publish_top(p_tracks text[])
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null or not public.noise_social_member(auth.uid()) then raise exception 'Membership required' using errcode='42501'; end if;
 if p_tracks is null or cardinality(p_tracks)>10 or exists(select 1 from unnest(p_tracks) x where x is null or char_length(x) not between 1 and 128) then raise exception 'Invalid top'; end if;
 update public.noise_social_tops set tracks=p_tracks,updated_at=now() where user_id=auth.uid() and enabled;
 return found;
end $$;
revoke all on function public.noise_social_top_snapshot(), public.noise_social_set_top_sharing(boolean), public.noise_social_publish_top(text[]) from public,anon,authenticated;
grant execute on function public.noise_social_top_snapshot(), public.noise_social_set_top_sharing(boolean), public.noise_social_publish_top(text[]) to authenticated;
commit;