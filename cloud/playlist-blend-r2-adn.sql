-- Stats are kept in R2, not in sonora_library. Each consenting client uses
-- createADN and sends only a bounded ranked list, stored in the private pair.
alter table noise_private.blend_pairs add column if not exists candidates_a jsonb;
alter table noise_private.blend_pairs add column if not exists candidates_b jsonb;

create or replace function noise_private.blend_merge(a jsonb,b jsonb)
returns jsonb language sql immutable set search_path='' as $$
 with ranks as (
  select value id,n::integer rank,0 side from jsonb_array_elements_text(a) with ordinality x(value,n)
  union all
  select value id,n::integer rank,1 side from jsonb_array_elements_text(b) with ordinality x(value,n)
 ), joint as (
  select id,min(rank) filter(where side=0) a_rank,min(rank) filter(where side=1) b_rank from ranks group by id
 ), ordered as (
  select id,case when coalesce(a_rank,999)<=coalesce(b_rank,999) then 0 else 1 end side,
  row_number() over (partition by case when coalesce(a_rank,999)<=coalesce(b_rank,999) then 0 else 1 end
   order by coalesce(1.0/(8+a_rank),0)+coalesce(1.0/(8+b_rank),0) desc,id) position
  from joint
 ), result as (select id,position,side from ordered order by position,side,id limit 30)
 select coalesce(jsonb_agg(id order by position,side,id),'[]'::jsonb) from result
$$;
revoke all on function noise_private.blend_merge(jsonb,jsonb) from public,anon,authenticated;

-- Remove the old prototype endpoint, ensuring there is only one callable RPC.
drop function if exists public.noise_blend_chat(uuid,text);
drop function if exists noise_private.blend_chat(uuid,text);
drop function if exists noise_private.blend_selection(uuid,uuid);
drop function if exists noise_private.blend_counter(jsonb);
create or replace function noise_private.blend_chat(p_peer uuid,p_action text default 'status',p_candidates jsonb default '[]'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); a uuid; b uuid; pair noise_private.blend_pairs%rowtype; joined boolean; result jsonb;
begin
 if me is null or p_peer is null or me=p_peer or not public.noise_social_member(me) or not public.noise_social_member(p_peer) or not public.noise_social_are_friends(me,p_peer) then
  raise exception 'Blend unavailable' using errcode='42501';
 end if;
 if p_action not in ('join','status','cancel') or p_action is null then raise exception 'Invalid action' using errcode='22023';end if;
 if p_action='join' then
  if jsonb_typeof(p_candidates) is distinct from 'array' or jsonb_array_length(p_candidates)>80 then raise exception 'Invalid candidates' using errcode='22023';end if;
  if exists(select 1 from jsonb_array_elements(p_candidates) x where jsonb_typeof(x)<>'string' or length(x#>>'{}') not between 1 and 150) then raise exception 'Invalid candidates' using errcode='22023';end if;
  if jsonb_array_length(p_candidates)=0 then return jsonb_build_object('status','insufficient');end if;
 end if;
 a:=least(me,p_peer); b:=greatest(me,p_peer);
 if p_action='join' then insert into noise_private.blend_pairs(user_a,user_b) values(a,b) on conflict do nothing;end if;
 select * into pair from noise_private.blend_pairs where user_a=a and user_b=b for update;
 if not found then return jsonb_build_object('status','new');end if;
 if p_action='cancel' then
  if pair.tracks is null then update noise_private.blend_pairs set consent_a=case when me=a then false else consent_a end,consent_b=case when me=b then false else consent_b end,candidates_a=case when me=a then null else candidates_a end,candidates_b=case when me=b then null else candidates_b end where user_a=a and user_b=b;end if;
  return jsonb_build_object('status','cancelled');
 end if;
 if p_action='join' and pair.tracks is null then
  joined:=not case when me=a then pair.consent_a else pair.consent_b end;
  update noise_private.blend_pairs set consent_a=consent_a or me=a,consent_b=consent_b or me=b,
   candidates_a=case when me=a then p_candidates else candidates_a end,candidates_b=case when me=b then p_candidates else candidates_b end
   where user_a=a and user_b=b returning * into pair;
 end if;
 if not (case when me=a then pair.consent_a else pair.consent_b end) then
  return jsonb_build_object('status',case when (case when me=a then pair.consent_b else pair.consent_a end) then 'invited' else 'new' end);
 end if;
 if not (pair.consent_a and pair.consent_b) then return jsonb_build_object('status','waiting','invite',coalesce(joined,false));end if;
 if pair.tracks is null then
  if pair.candidates_a is null or pair.candidates_b is null then return jsonb_build_object('status','insufficient');end if;
  result:=noise_private.blend_merge(pair.candidates_a,pair.candidates_b);
  if jsonb_array_length(result)=0 then return jsonb_build_object('status','insufficient');end if;
  update noise_private.blend_pairs set tracks=result,candidates_a=null,candidates_b=null where user_a=a and user_b=b returning * into pair;
 end if;
 return jsonb_build_object('status','ready','id',pair.id,'tracks',pair.tracks,'joined',coalesce(joined,false));
end $$;
revoke all on function noise_private.blend_chat(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function noise_private.blend_chat(uuid,text,jsonb) to authenticated;
create or replace function public.noise_blend_chat(p_peer uuid,p_action text default 'status',p_candidates jsonb default '[]'::jsonb)
returns jsonb language sql security invoker set search_path='' as $$ select noise_private.blend_chat(p_peer,p_action,p_candidates) $$;
revoke all on function public.noise_blend_chat(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.noise_blend_chat(uuid,text,jsonb) to authenticated;
