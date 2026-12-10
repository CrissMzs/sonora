-- Incremental sync over the existing row; old PWA versions remain compatible.
create or replace function public.noise_library_sync(p_version timestamptz,p_stats jsonb,p_library jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare me uuid:=auth.uid(); old_data jsonb; old_stamp timestamptz; next_data jsonb; stamp timestamptz; have_row boolean;
begin
 if me is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_stats is null or jsonb_typeof(p_stats)<>'array' then raise exception 'Invalid stats'; end if;
 if jsonb_array_length(p_stats)>250 then raise exception 'Too many stats'; end if;
 if p_library is not null and (jsonb_typeof(p_library)<>'object' or jsonb_typeof(p_library->'playlists') is distinct from 'array' or jsonb_typeof(p_library->'favorites') is distinct from 'array') then raise exception 'Invalid library'; end if;
 if exists(select 1 from jsonb_array_elements(p_stats) x where jsonb_typeof(x)<>'object' or coalesce(length(x->>'id'),0) not between 1 and 150 or coalesce(length(x->>'device'),0) not between 1 and 150 or coalesce(x->>'day','') !~ '^\d{4}-\d{2}-\d{2}$') then raise exception 'Invalid stat identity'; end if;
 select data,updated_at into old_data,old_stamp from public.sonora_library where user_id=me for update;
 have_row:=found;
 if old_stamp is distinct from p_version then
  return jsonb_build_object('version',old_stamp,'snapshot',coalesce(old_data,'{}'::jsonb));
 end if;
 if jsonb_array_length(p_stats)=0 and p_library is null then return jsonb_build_object('version',old_stamp); end if;
 next_data:=coalesce(old_data,'{}'::jsonb);
 if p_library is not null then next_data:=next_data||jsonb_build_object('playlists',p_library->'playlists','favorites',p_library->'favorites'); end if;
 if jsonb_array_length(p_stats)>0 then
  next_data:=jsonb_set(next_data,'{wrapped}',coalesce((
   select jsonb_agg(x order by x->>'day',x->>'device',x->>'id') from (
    select a.x from jsonb_array_elements(case when jsonb_typeof(next_data->'wrapped')='array' then next_data->'wrapped' else '[]'::jsonb end) a(x)
    where not exists(select 1 from jsonb_array_elements(p_stats) b(x) where a.x->>'device'=b.x->>'device' and a.x->>'day'=b.x->>'day' and a.x->>'id'=b.x->>'id')
    union all
    select x from jsonb_array_elements(p_stats) b(x)
   ) merged
  ),'[]'::jsonb));
 end if;
 if have_row and next_data=old_data then return jsonb_build_object('version',old_stamp); end if;
 stamp:=greatest(clock_timestamp(),coalesce(old_stamp,'-infinity'::timestamptz)+interval '1 millisecond');
 if have_row then
  update public.sonora_library set data=next_data,updated_at=stamp where user_id=me;
 else
  insert into public.sonora_library(user_id,data,updated_at) values(me,next_data,stamp) on conflict(user_id) do nothing;
  if not found then
   select data,updated_at into old_data,old_stamp from public.sonora_library where user_id=me;
   return jsonb_build_object('version',old_stamp,'snapshot',coalesce(old_data,'{}'::jsonb));
  end if;
 end if;
 return jsonb_build_object('version',stamp);
end $$;
revoke all on function public.noise_library_sync(timestamptz,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.noise_library_sync(timestamptz,jsonb,jsonb) to authenticated;