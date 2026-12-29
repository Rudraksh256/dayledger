-- ============================================================================
-- DayLedger 0007_challenges_and_todos.sql
-- Stores custom Challenges (+ daily logs) and To-Do List permanently in Supabase.
-- Strictly PRIVATE to account owner (user_id = auth.uid() ONLY, no admin bypass).
-- ============================================================================

create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  start_date date not null,
  end_date date not null,
  rules jsonb not null default '[]',
  logs jsonb not null default '{}',
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_challenges_user on public.challenges(user_id) where deleted_at is null;

alter table public.challenges enable row level security;

create policy "challenges_owner_only" on public.challenges
  for all using (user_id = auth.uid())
  with check (user_id = auth.uid());

create table if not exists public.todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  text text not null,
  done boolean not null default false,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  due_date date,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_todos_user on public.todos(user_id, created_at desc) where deleted_at is null;

alter table public.todos enable row level security;

create policy "todos_owner_only" on public.todos
  for all using (user_id = auth.uid())
  with check (user_id = auth.uid());
