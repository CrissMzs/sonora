-- Invalidation only, never transmit a playlist body over Realtime.
create or replace function noise_private.notify_playlist_followers()
returns trigger language plpgsql security definer set search_path='' as $$
declare old_lists jsonb; new_lists jsonb; recipient record;
begin
 old_lists:=case when TG_OP='INSERT' then '[]'::jsonb else coalesce(old.data->'playlists','[]'::jsonb) end;
 new_lists:=case when TG_OP='DELETE' then '[]'::jsonb else coalesce(new.data->'playlists','[]'::jsonb) end;
 if old_lists is not distinct from new_lists then return null;end if;
 for recipient in
  select f.follower, jsonb_agg(f.playlist_id) as ids
  from noise_private.playlist_follows f
  where f.owner_id=case when TG_OP='DELETE' then old.user_id else new.user_id end
    and public.noise_social_are_friends(f.follower,f.owner_id)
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
end $$;
revoke all on function noise_private.notify_playlist_followers() from public,anon,authenticated;
drop trigger if exists noise_playlist_follow_notify on public.sonora_library;
create trigger noise_playlist_follow_notify after insert or update of data or delete on public.sonora_library for each row execute function noise_private.notify_playlist_followers();
