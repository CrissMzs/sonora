-- Explicit sender/recipient invitation lifecycle. No chat history or ADN
-- statistics are moved out of R2. The pair holds only the invitation state.
alter table noise_private.blend_pairs add column if not exists invitation_id uuid;
alter table noise_private.blend_pairs add column if not exists inviter uuid;
alter table noise_private.blend_pairs add column if not exists requested_at timestamptz;
alter table noise_private.blend_pairs add column if not exists decision text;
-- Disable the unpublished prototype without deleting any rows or functions.
-- A new explicit invitation replaces its pending consent only for that pair.
revoke all on function public.noise_blend_chat(uuid,text,jsonb) from public,anon,authenticated;
revoke all on function noise_private.blend_chat(uuid,text,jsonb) from public,anon,authenticated;

create or replace function noise_private.blend_invitation(p_peer uuid,p_action text default 'status',p_candidates jsonb default '[]'::jsonb,p_invitation_id uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); a uuid; b uuid; pair noise_private.blend_pairs%rowtype; outcome text; result jsonb; changed boolean:=false;
begin
 if me is null or p_peer is null or me=p_peer or not public.noise_social_member(me) or not public.noise_social_member(p_peer) or not public.noise_social_are_friends(me,p_peer) then
  raise exception 'Blend unavailable' using errcode='42501';
 end if;
 if p_action not in ('invite','accept','reject','cancel','status') or p_action is null then raise exception 'Invalid action' using errcode='22023';end if;
 if p_action in ('invite','accept') then
  if jsonb_typeof(p_candidates) is distinct from 'array' then raise exception 'Invalid candidates' using errcode='22023';end if;
  if jsonb_array_length(p_candidates)>80 or exists(select 1 from jsonb_array_elements(p_candidates) x where jsonb_typeof(x)<>'string' or length(x#>>'{}') not between 1 and 150) then raise exception 'Invalid candidates' using errcode='22023';end if;
  if jsonb_array_length(p_candidates)=0 then return jsonb_build_object('status','insufficient');end if;
 end if;
 a:=least(me,p_peer); b:=greatest(me,p_peer);
 if p_action='invite' then insert into noise_private.blend_pairs(user_a,user_b) values(a,b) on conflict do nothing;end if;
 select * into pair from noise_private.blend_pairs where user_a=a and user_b=b for update;
 if not found then
  if p_action='status' then return jsonb_build_object('status','new');end if;
  raise exception 'Invitation unavailable' using errcode='22023';
 end if;
 if p_action='invite' and pair.tracks is null and pair.decision is distinct from 'pending' then
  update noise_private.blend_pairs set invitation_id=gen_random_uuid(),inviter=me,requested_at=clock_timestamp(),decision='pending',
   consent_a=(me=a),consent_b=(me=b),
   candidates_a=case when me=a then p_candidates else null end,candidates_b=case when me=b then p_candidates else null end
   where user_a=a and user_b=b returning * into pair;
  changed:=true;
 elsif p_action in ('accept','reject','cancel') then
  -- Matching a specific invitation prevents old cards accepting a newer request.
  if p_invitation_id is null or pair.invitation_id is distinct from p_invitation_id or pair.decision is distinct from 'pending' or pair.tracks is not null then raise exception 'Invitation no longer pending' using errcode='22023';end if;
  if (p_action='cancel' and pair.inviter is distinct from me) or (p_action in ('accept','reject') and pair.inviter is distinct from p_peer) then raise exception 'Not authorized for this invitation' using errcode='42501';end if;
  if p_action='accept' then
   update noise_private.blend_pairs set consent_a=consent_a or me=a,consent_b=consent_b or me=b,
    candidates_a=case when me=a then p_candidates else candidates_a end,candidates_b=case when me=b then p_candidates else candidates_b end
    where user_a=a and user_b=b returning * into pair;
   if not (pair.consent_a and pair.consent_b) or pair.candidates_a is null or pair.candidates_b is null then raise exception 'Both consents required' using errcode='22023';end if;
   result:=noise_private.blend_merge(pair.candidates_a,pair.candidates_b);
   if jsonb_array_length(result)=0 then raise exception 'Insufficient candidates' using errcode='22023';end if;
   update noise_private.blend_pairs set tracks=result,candidates_a=null,candidates_b=null,decision='ready' where user_a=a and user_b=b returning * into pair;
  else
   update noise_private.blend_pairs set consent_a=false,consent_b=false,candidates_a=null,candidates_b=null,decision=case when p_action='reject' then 'rejected' else 'cancelled' end
    where user_a=a and user_b=b returning * into pair;
  end if;
  changed:=true;
 end if;
 if pair.tracks is not null and pair.consent_a and pair.consent_b then outcome:='ready';
 elsif pair.decision='pending' then outcome:=case when pair.inviter=me then 'waiting' else 'invited' end;
 elsif pair.decision in ('rejected','cancelled') then outcome:=pair.decision;
 else outcome:='new'; end if;
 -- The existing private topics wake both clients. No music or stats on broadcast.
 if changed then
  begin
   perform realtime.send(jsonb_build_object('peer',me,'invitation_id',pair.invitation_id),'blend-changed','noise-k-v1:'||p_peer::text,true);
   perform realtime.send(jsonb_build_object('peer',p_peer,'invitation_id',pair.invitation_id),'blend-changed','noise-k-v1:'||me::text,true);
  exception when others then null; end;
 end if;
 return jsonb_build_object('status',outcome,'invitation_id',pair.invitation_id,'inviter',pair.inviter,'requested_at',case when pair.requested_at is not null then floor(extract(epoch from pair.requested_at)*1000)::bigint end,'changed',changed)
  || case when outcome='ready' then jsonb_build_object('id',pair.id,'tracks',pair.tracks) else '{}'::jsonb end;
end $$;
revoke all on function noise_private.blend_invitation(uuid,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function noise_private.blend_invitation(uuid,text,jsonb,uuid) to authenticated;
create or replace function public.noise_blend_invitation(p_peer uuid,p_action text default 'status',p_candidates jsonb default '[]'::jsonb,p_invitation_id uuid default null)
returns jsonb language sql security invoker set search_path='' as $$ select noise_private.blend_invitation(p_peer,p_action,p_candidates,p_invitation_id) $$;
revoke all on function public.noise_blend_invitation(uuid,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.noise_blend_invitation(uuid,text,jsonb,uuid) to authenticated;
