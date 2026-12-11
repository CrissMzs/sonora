-- Private receive-only channel, separate from the existing Social policy.
create policy noise_k_realtime_receive on realtime.messages for select to authenticated using (extension = 'broadcast' and realtime.topic() = 'noise-k-v1:' || (select auth.uid())::text and (select public.noise_social_member(auth.uid())));
