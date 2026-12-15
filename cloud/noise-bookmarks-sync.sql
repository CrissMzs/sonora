-- Extend the existing authenticated library RPC without changing its signature or RLS.
-- Older clients omit bookmarks, so their library writes preserve them.
do $migration$
declare definition text; target text := 'if p_library is not null then next_data:=next_data||jsonb_build_object(''playlists'',p_library->''playlists'',''favorites'',p_library->''favorites''); end if;';
begin
 select pg_get_functiondef('public.noise_library_sync(timestamptz,jsonb,jsonb)'::regprocedure) into definition;
 if position('p_library ? ''bookmarks''' in definition)>0 then return; end if;
 if position(target in definition)=0 then raise exception 'Unexpected library RPC; review before applying'; end if;
 definition:=replace(definition,target,target||$patch$
 if p_library is not null and p_library ? 'bookmarks' then
  if jsonb_typeof(p_library->'bookmarks') is distinct from 'array' then raise exception 'Invalid bookmarks'; end if;
  if jsonb_array_length(p_library->'bookmarks')>5000 then raise exception 'Too many bookmarks'; end if;
  if exists(select 1 from jsonb_array_elements(p_library->'bookmarks') b where jsonb_typeof(b)<>'object'
    or jsonb_typeof(b->'id') is distinct from 'string' or coalesce(length(b->>'id'),0) not between 1 and 150
    or jsonb_typeof(b->'track') is distinct from 'string' or coalesce(length(b->>'track'),0) not between 1 and 150
    or jsonb_typeof(b->'label') is distinct from 'string' or length(b->>'label')>80
    or jsonb_typeof(b->'time') is distinct from 'number' or jsonb_typeof(b->'created') is distinct from 'number') then raise exception 'Invalid bookmark'; end if;
  if exists(select 1 from jsonb_array_elements(p_library->'bookmarks') b where (b->>'time')::numeric<0 or (b->>'created')::numeric<0) then raise exception 'Invalid bookmark position'; end if;
  next_data:=jsonb_set(next_data,'{bookmarks}',p_library->'bookmarks',true);
 end if;
 $patch$);
 execute definition;
end $migration$;
