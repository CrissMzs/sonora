-- A single auth RPC checks the caller, peer, active membership and friendship.
-- No chat messages, presence rows, or counters are stored in Postgres.
create or replace function public.noise_chat_peer(p_peer uuid)
returns uuid language sql stable security invoker set search_path='' as $$
 select case when p_peer<>auth.uid() and public.noise_social_are_friends(auth.uid(),p_peer) then auth.uid() else null end
$$;
revoke all on function public.noise_chat_peer(uuid) from public, anon;
grant execute on function public.noise_chat_peer(uuid) to authenticated;
