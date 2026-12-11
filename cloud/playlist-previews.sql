create or replace function noise_private.playlist_previews(p_codes text[])
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid(); result jsonb;
begin
 if me is null or not public.noise_social_member(me) then raise exception 'Unauthorized' using errcode='42501';end if;
 if coalesce(cardinality(p_codes),0)>16 then raise exception 'Too many codes';end if;
 select coalesce(jsonb_agg(jsonb_build_object('code',c.code,'owner_id',c.owner_id,'owner_name',public.noise_social_name(c.owner_id),'name',left(p.item->>'name',70),'cover',case when p.item->>'cover' ~ '^r2j:[a-f0-9]{64}$' then p.item->>'cover' end,'spotifyCover',case when p.item->'spotifyCover'->>'id' ~ '^[A-Za-z0-9]{22}$' then p.item->'spotifyCover' end,'count',jsonb_array_length(coalesce(p.item->'tracks','[]'::jsonb)),'first_track',p.item->'tracks'->>0)),'[]'::jsonb) into result
 from noise_private.live_playlist_codes c join public.sonora_library l on l.user_id=c.owner_id
 cross join lateral(select item from jsonb_array_elements(coalesce(l.data->'playlists','[]'::jsonb)) item where item->>'id'=c.playlist_id limit 1)p
 where c.code=any(p_codes) and public.noise_social_member(c.owner_id) and (c.owner_id=me or public.noise_social_are_friends(me,c.owner_id));
 return result;
end $$;
revoke all on function noise_private.playlist_previews(text[]) from public,anon;
grant execute on function noise_private.playlist_previews(text[]) to authenticated;
create or replace function public.noise_playlist_previews(p_codes text[]) returns jsonb language sql stable security invoker set search_path='' as $$select noise_private.playlist_previews(p_codes)$$;
revoke all on function public.noise_playlist_previews(text[]) from public,anon;
grant execute on function public.noise_playlist_previews(text[]) to authenticated;
