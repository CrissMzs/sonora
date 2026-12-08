create table if not exists public.sonora_library (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.sonora_library enable row level security;
revoke all on public.sonora_library from anon;
grant select,insert,update,delete on public.sonora_library to authenticated;
drop policy if exists "own library" on public.sonora_library;
create policy "own library" on public.sonora_library for all to authenticated
using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
