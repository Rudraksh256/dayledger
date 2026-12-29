-- ============================================================================
-- DayLedger 0001_schema.sql
-- Strict separation of PRIVATE personal tables vs SHARED group split tables.
-- All money is stored as BIGINT in paise (minor currency units).
-- ============================================================================
create extension if not exists "pgcrypto";

-- Enums
create type habit_frequency as enum ('daily', 'weekdays', 'times_per_week');
create type habit_kind as enum ('boolean', 'count');
create type habit_log_status as enum ('done', 'skipped');

create type attendance_status as enum ('present', 'absent', 'cancelled', 'holiday');

create type txn_type as enum ('income', 'expense');
create type payment_mode as enum ('cash', 'upi', 'card', 'other');
create type txn_source as enum ('manual', 'recurring', 'group_split');

create type loan_direction as enum ('lent', 'borrowed');
create type recurring_cadence as enum ('daily', 'weekly', 'monthly', 'yearly');

create type split_method as enum ('equal', 'exact', 'percentage', 'shares');
create type settlement_status as enum ('pending', 'confirmed', 'rejected');

-- ============================================================================
-- PUBLIC-TO-GROUP IDENTITY (ONLY display name & photo)
-- ============================================================================
create table public.public_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 80),
  avatar_url text,
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- PRIVATE USER SETTINGS & PUSH
-- ============================================================================
create table public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  currency text not null default 'INR' check (char_length(currency) = 3),
  week_start smallint not null default 1 check (week_start in (0, 1)), -- 1 = Monday, 0 = Sunday
  pin_hash text,
  pin_salt text,
  notify_classes boolean not null default true,
  notify_habits boolean not null default true,
  notify_budgets boolean not null default true,
  notify_dues boolean not null default true,
  reminder_habit_time time,
  updated_at timestamptz not null default now()
);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth_key text not null,
  created_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

-- ============================================================================
-- PRIVATE: HABITS
-- ============================================================================
create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 100),
  kind habit_kind not null default 'boolean',
  target_count integer not null default 1 check (target_count >= 1),
  unit text,
  frequency habit_frequency not null default 'daily',
  weekdays smallint[] not null default '{}',
  times_per_week smallint check (times_per_week between 1 and 7),
  color text not null default '#0ea5e9',
  icon text not null default 'check-circle',
  notes text,
  reminder_time time,
  archived boolean not null default false,
  idempotency_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

create table public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_id uuid not null references public.habits(id) on delete cascade,
  log_date date not null,
  status habit_log_status not null default 'done',
  count integer not null default 1 check (count >= 0),
  note text,
  updated_at timestamptz not null default now(),
  unique (habit_id, log_date)
);

-- ============================================================================
-- PRIVATE: ATTENDANCE
-- ============================================================================
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 100),
  code text,
  teacher_name text,
  color text not null default '#6366f1',
  target_pct smallint not null default 75 check (target_pct between 1 and 100),
  initial_attended integer not null default 0 check (initial_attended >= 0),
  initial_total integer not null default 0 check (initial_total >= initial_attended),
  semester_end_date date,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.timetable_slots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null check (end_time > start_time),
  room text,
  created_at timestamptz not null default now()
);

create table public.attendance_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  timetable_slot_id uuid references public.timetable_slots(id) on delete set null,
  class_date date not null,
  slot_index smallint not null default 1 check (slot_index >= 1),
  status attendance_status not null,
  note text,
  updated_at timestamptz not null default now(),
  unique (subject_id, class_date, slot_index)
);

-- ============================================================================
-- PRIVATE: PERSONAL MONEY
-- ============================================================================
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 50),
  kind txn_type not null default 'expense',
  color text not null default '#f59e0b',
  icon text not null default 'tag',
  unique (user_id, name, kind)
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type txn_type not null,
  amount_paise bigint not null check (amount_paise > 0),
  txn_date date not null,
  category_id uuid references public.categories(id) on delete set null,
  category_name text not null default 'General',
  mode payment_mode not null default 'upi',
  description text not null default '',
  note text,
  source_type txn_source not null default 'manual',
  source_ref_id uuid,
  idempotency_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, idempotency_key),
  unique (user_id, source_type, source_ref_id)
);

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  month date not null,
  category_id uuid references public.categories(id) on delete cascade,
  limit_paise bigint not null check (limit_paise > 0),
  updated_at timestamptz not null default now(),
  unique nulls not distinct (user_id, month, category_id)
);

create table public.recurring_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type txn_type not null default 'expense',
  amount_paise bigint not null check (amount_paise > 0),
  category_id uuid references public.categories(id) on delete set null,
  category_name text not null default 'Subscriptions',
  mode payment_mode not null default 'upi',
  description text not null,
  cadence recurring_cadence not null default 'monthly',
  next_run_date date not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Separate from transactions so lent/borrowed NEVER counts as income or expense
create table public.loans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  direction loan_direction not null,
  person_name text not null check (char_length(trim(person_name)) between 1 and 80),
  principal_paise bigint not null check (principal_paise > 0),
  loan_date date not null,
  due_date date,
  note text,
  settled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.loan_repayments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  loan_id uuid not null references public.loans(id) on delete cascade,
  amount_paise bigint not null check (amount_paise > 0),
  repaid_date date not null,
  mode payment_mode not null default 'upi',
  note text,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- GROUP SPLIT TABLES (SHARED ONLY WITH MEMBERS OF EACH GROUP)
-- ============================================================================
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 80),
  kind text not null default 'trip' check (kind in ('hostel', 'trip', 'project', 'other')),
  currency text not null default 'INR' check (char_length(currency) = 3),
  simplify_debts boolean not null default true,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  display_name text not null check (char_length(trim(display_name)) between 1 and 80),
  upi_id text,
  role text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz,
  created_at timestamptz not null default now(),
  unique (group_id, user_id)
);

create table public.group_invites (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  token text not null unique default encode(gen_random_bytes(16), 'hex'),
  created_by uuid not null references auth.users(id),
  expires_at timestamptz not null default (now() + interval '14 days'),
  revoked boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.group_expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  description text not null check (char_length(trim(description)) between 1 and 140),
  total_paise bigint not null check (total_paise > 0),
  expense_date date not null,
  category_name text not null default 'Shared',
  split_method split_method not null default 'equal',
  note text,
  created_by uuid not null references auth.users(id),
  updated_by uuid not null references auth.users(id),
  idempotency_key text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (group_id, idempotency_key)
);

create table public.group_expense_payers (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  expense_id uuid not null references public.group_expenses(id) on delete cascade,
  member_id uuid not null references public.group_members(id) on delete cascade,
  amount_paise bigint not null check (amount_paise >= 0),
  unique (expense_id, member_id)
);

create table public.group_expense_shares (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  expense_id uuid not null references public.group_expenses(id) on delete cascade,
  member_id uuid not null references public.group_members(id) on delete cascade,
  share_paise bigint not null check (share_paise >= 0),
  split_value numeric(12, 4),
  unique (expense_id, member_id)
);

create table public.group_settlements (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  from_member_id uuid not null references public.group_members(id) on delete cascade,
  to_member_id uuid not null references public.group_members(id) on delete cascade,
  amount_paise bigint not null check (amount_paise > 0),
  settled_date date not null default current_date,
  status settlement_status not null default 'pending',
  note text,
  created_by uuid not null references auth.users(id),
  confirmed_by uuid references auth.users(id),
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  check (from_member_id <> to_member_id)
);

create table public.group_comments (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  expense_id uuid not null references public.group_expenses(id) on delete cascade,
  author_member_id uuid not null references public.group_members(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table public.group_receipts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  expense_id uuid not null references public.group_expenses(id) on delete cascade,
  storage_path text not null,
  uploaded_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.group_activity_log (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  summary text not null,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);

-- Indexes
create index idx_habits_user on public.habits(user_id) where not archived;
create index idx_habit_logs_user_date on public.habit_logs(user_id, log_date);
create index idx_attendance_logs_user_date on public.attendance_logs(user_id, class_date);
create index idx_transactions_user_date on public.transactions(user_id, txn_date desc);
create index idx_budgets_user_month on public.budgets(user_id, month);
create index idx_loans_user on public.loans(user_id) where not settled;
create index idx_group_members_group on public.group_members(group_id);
create index idx_group_members_user on public.group_members(user_id) where user_id is not null;
create index idx_group_expenses_group_date on public.group_expenses(group_id, expense_date desc) where deleted_at is null;
create index idx_group_activity_group_time on public.group_activity_log(group_id, created_at desc);
