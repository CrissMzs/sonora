-- Owner-only PostgreSQL health snapshot. No billing secrets or user records.
begin;
create or replace function public.noise_db_usage()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null or not exists(select 1 from public.noise_social_legacy l where l.user_id=me and l.is_owner)
 or not public.noise_social_member(me) then
  raise exception 'Owner required' using errcode='42501';
 end if;
 return jsonb_build_object(
  'version',1,'measured_at',now(),
  'database_bytes',(select coalesce(sum(pg_database_size(datname)),0) from pg_database),
  'connections',(select count(*) from pg_stat_activity where backend_type='client backend'),
  'max_connections',current_setting('max_connections')::integer,
  'registered_users',(select count(*) from auth.users),
  'signed_in_30d',(select count(*) from auth.users where last_sign_in_at>=now()-interval '30 days'),
  'libraries',(select count(*) from public.sonora_library),
  'tables',coalesce((select jsonb_agg(to_jsonb(t) order by t.total_bytes desc,t.name) from (
   select c.relname as name, pg_total_relation_size(c.oid) as total_bytes,
    pg_table_size(c.oid) as table_bytes,pg_indexes_size(c.oid) as index_bytes,
    greatest(0,coalesce(st.n_live_tup,0)) as estimated_rows,
    greatest(0,coalesce(st.n_dead_tup,0)) as estimated_dead_rows
   from pg_class c join pg_namespace n on n.oid=c.relnamespace
   left join pg_stat_user_tables st on st.relid=c.oid
   where n.nspname='public' and c.relkind in ('r','m')
   order by pg_total_relation_size(c.oid) desc limit 50
  ) t),'[]'::jsonb)
 );
end $$;
revoke all on function public.noise_db_usage() from public,anon,authenticated;
grant execute on function public.noise_db_usage() to authenticated;
commit;
