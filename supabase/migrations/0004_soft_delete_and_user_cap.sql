-- ============================================================================
-- DayLedger 0004_soft_delete_and_user_cap.sql
-- 1. Soft delete (deleted_at) with 30-day restore on personal tables.
-- 2. Strict server-side invite-only allowlist capped at 30 registered users
--    using pg_advisory_xact_lock to prevent concurrent signup races.
-- 3. Admin role ONLY manages allowed_emails — CANNOT read personal data.
-- ============================================================================

-- 1. SOFT DELETE COLUMNS (30-day recoverable trash)
alter table public.habits add column if not exists deleted_at timestamptz;
alter table public.subjects add column if not exists deleted_at timestamptz;
alter table public.transactions add column if not exists deleted_at timestamptz;
alter table public.budgets add column if not exists deleted_at timestamptz;
alter table public.recurring_rules add column if not exists deleted_at timestamptz;
alter table public.loans add column if not exists deleted_at timestamptz;

create index if not exists idx_habits_deleted on public.habits(user_id, deleted_at) where deleted_at is not null;
create index if not exists idx_subjects_deleted on public.subjects(user_id, deleted_at) where deleted_at is not null;
create index if not exists idx_transactions_deleted on public.transactions(user_id, deleted_at) where deleted_at is not null;
create index if not exists idx_loans_deleted on public.loans(user_id, deleted_at) where deleted_at is not null;

-- Purge soft-deleted records older than 30 days (schedule via pg_cron or Edge Function)
create or replace function public.purge_expired_soft_deletes()
returns void
language plpgsql security definer set search_path = public
as $$
begin
  delete from public.habits where deleted_at < now() - interval '30 days';
  delete from public.subjects where deleted_at < now() - interval '30 days';
  delete from public.transactions where deleted_at < now() - interval '30 days';
  delete from public.budgets where deleted_at < now() - interval '30 days';
  delete from public.recurring_rules where deleted_at < now() - interval '30 days';
  delete from public.loans where deleted_at < now() - interval '30 days';
end;
$$;

-- ============================================================================
-- 2. INVITE-ONLY ALLOWLIST (HARD CAP: 30 USERS TOTAL)
-- ============================================================================
create table if not exists public.allowed_emails (
  email text primary key check (email = lower(trim(email)) and char_length(email) > 3),
  is_admin boolean not null default false,
  note text,
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.allowed_emails enable row level security;

-- Helper: true only if signed-in user's email is marked is_admin = true
create or replace function public.is_app_admin()
returns boolean
language sql stable security definer set search_path = public, auth
as $$
  select exists (
    select 1
    from public.allowed_emails ae
    join auth.users u on lower(u.email) = ae.email
    where u.id = auth.uid()
      and ae.is_admin = true
  );
$$;

-- RLS on allowed_emails: ONLY admin can list/add/remove; users can check ONLY their own row
create policy "allowed_emails_admin_all" on public.allowed_emails
  for all using (public.is_app_admin())
  with check (public.is_app_admin());

create policy "allowed_emails_self_read" on public.allowed_emails
  for select using (
    email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

-- Enforce max 30 rows on allowed_emails with an exclusive transaction lock
create or replace function public.enforce_allowed_emails_cap()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_count integer;
begin
  perform pg_advisory_xact_lock(hashtext('dayledger_allowed_emails_cap'));
  select count(*) into v_count from public.allowed_emails;
  if v_count >= 30 then
    raise exception 'User limit reached: maximum 30 allowed email addresses.';
  end if;
  new.email := lower(trim(new.email));
  return new;
end;
$$;

drop trigger if exists trg_allowed_emails_cap on public.allowed_emails;
create trigger trg_allowed_emails_cap
  before insert on public.allowed_emails
  for each row execute function public.enforce_allowed_emails_cap();

-- Enforce invite-only + max 30 registered users atomically BEFORE INSERT on auth.users
-- Prevents bypassing via API, Google OAuth, email link, group invite link, or concurrent race!
create or replace function public.enforce_invite_only_and_user_cap()
returns trigger
language plpgsql security definer set search_path = public, auth
as $$
declare
  v_email text;
  v_allowed boolean;
  v_user_count integer;
begin
  -- Serialize concurrent signups so a 31st user can NEVER slip in
  perform pg_advisory_xact_lock(hashtext('dayledger_user_cap'));

  v_email := lower(trim(coalesce(new.email, '')));

  select exists (
    select 1 from public.allowed_emails where email = v_email
  ) into v_allowed;

  if not v_allowed then
    raise exception 'This app is invite-only. Ask the admin for access.';
  end if;

  select count(*) into v_user_count from auth.users;
  if v_user_count >= 30 then
    raise exception 'This app is invite-only. Ask the admin for access.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_invite_and_cap on auth.users;
create trigger trg_enforce_invite_and_cap
  before insert on auth.users
  for each row execute function public.enforce_invite_only_and_user_cap();

-- Hardening: group invite RPC also double-checks caller is on allowed_emails
create or replace function public.is_caller_allowed()
returns boolean
language sql stable security definer set search_path = public, auth
as $$
  select exists (
    select 1
    from public.allowed_emails ae
    join auth.users u on lower(u.email) = ae.email
    where u.id = auth.uid()
  );
$$;

-- Note: Personal tables (habits, subjects, transactions, budgets, loans, etc.)
-- remain strictly locked by `user_id = auth.uid()` — NO admin bypass exists.
