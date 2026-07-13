-- FlowTree submission-v1: one JSONB row per authenticated user.
-- Safe to run more than once in the Supabase SQL Editor.

create table if not exists public.flowtree_user_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  schema_version integer not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.flowtree_user_states
  add column if not exists state jsonb not null default '{}'::jsonb,
  add column if not exists schema_version integer not null default 1,
  add column if not exists updated_at timestamptz not null default now();

alter table public.flowtree_user_states enable row level security;

-- Preserve data from the prototype's singular table name when it exists.
do $migration$
begin
  if to_regclass('public.flowtree_user_state') is not null then
    execute $copy$
      insert into public.flowtree_user_states (user_id, state, schema_version, updated_at)
      select user_id, state, 1, updated_at
      from public.flowtree_user_state
      on conflict (user_id) do update
      set state = excluded.state,
          schema_version = excluded.schema_version,
          updated_at = excluded.updated_at
      where public.flowtree_user_states.updated_at < excluded.updated_at
    $copy$;
  end if;
end
$migration$;

drop policy if exists "Users can read their own Flowtree state" on public.flowtree_user_states;
create policy "Users can read their own Flowtree state"
on public.flowtree_user_states
for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own Flowtree state" on public.flowtree_user_states;
create policy "Users can create their own Flowtree state"
on public.flowtree_user_states
for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own Flowtree state" on public.flowtree_user_states;
create policy "Users can update their own Flowtree state"
on public.flowtree_user_states
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

grant select, insert, update on table public.flowtree_user_states to authenticated;
revoke all on table public.flowtree_user_states from anon;
