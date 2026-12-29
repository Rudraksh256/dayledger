-- ============================================================================
-- DayLedger 0006_notes.sql
-- Strictly PRIVATE personal notes (user_id = auth.uid() ONLY, no admin bypass).
-- ============================================================================
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '',
  body text not null default '',
  category text not null default 'Personal',
  color text not null default '#7aa2ff',
  pinned boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_notes_user on public.notes(user_id, pinned desc, updated_at desc) where deleted_at is null;

alter table public.notes enable row level security;

create policy "notes_owner_only" on public.notes
  for all using (user_id = auth.uid())
  with check (user_id = auth.uid());
