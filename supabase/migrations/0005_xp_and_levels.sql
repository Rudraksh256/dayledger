-- ============================================================================
-- DayLedger 0005_xp_and_levels.sql
-- Server-only XP calculation, 12 levels, Squad public profile (ONLY exception
-- to main privacy rule), private XP history, weekly opt-in leaderboard, and
-- admin-editable XP rules & level titles.
-- SPLIT SECTION IS COMPLETELY EXCLUDED FROM XP.
-- ============================================================================

-- 1. Admin-editable XP configuration (single row)
create table if not exists public.xp_config (
  id smallint primary key default 1 check (id = 1),
  habit_xp integer not null default 10 check (habit_xp >= 0),
  habit_daily_cap integer not null default 5 check (habit_daily_cap >= 1),
  all_habits_bonus_xp integer not null default 20 check (all_habits_bonus_xp >= 0),
  all_habits_min_count integer not null default 3 check (all_habits_min_count >= 1),
  class_xp integer not null default 5 check (class_xp >= 0),
  class_daily_cap integer not null default 6 check (class_daily_cap >= 1),
  expense_xp integer not null default 2 check (expense_xp >= 0),
  expense_daily_cap integer not null default 3 check (expense_daily_cap >= 1),
  streak_7_xp integer not null default 50 check (streak_7_xp >= 0),
  updated_at timestamptz not null default now()
);

insert into public.xp_config (id) values (1) on conflict (id) do nothing;

-- 2. Admin-editable level definitions (1..12)
create table if not exists public.xp_levels (
  level smallint primary key check (level >= 1),
  title text not null,
  min_xp integer not null check (min_xp >= 0),
  badge_color text not null default '#7aa2ff'
);

insert into public.xp_levels (level, title, min_xp, badge_color) values
  (1,  'NPC',            0,     '#d4d8e8'),
  (2,  'Lowkey Starter', 100,   '#6bc5f8'),
  (3,  'Vibe Check',     300,   '#9be564'),
  (4,  'Let Him Cook',   700,   '#ff844b'),
  (5,  'Locked In',      1200,  '#7aa2ff'),
  (6,  'No Cap Pro',     2000,  '#b98eff'),
  (7,  'Rizzler',        3000,  '#ff7b89'),
  (8,  'Main Character', 4500,  '#e67af5'),
  (9,  'Aura Farmer',    6500,  '#5ee2a0'),
  (10, 'Sigma',          9000,  '#f7c948'),
  (11, 'GigaChad',       12000, '#ff844b'),
  (12, 'GOAT',           16000, '#f7c948')
on conflict (level) do nothing;

-- 3. PRIVATE XP EVENT HISTORY (ONLY owner can read; clients CANNOT write)
create table if not exists public.xp_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  action_type text not null check (action_type in ('habit', 'all_habits_bonus', 'class', 'expense', 'streak_7')),
  source_ref_id text not null,
  event_date date not null,
  xp_amount integer not null check (xp_amount > 0),
  reason text not null,
  created_at timestamptz not null default now(),
  unique (user_id, action_type, source_ref_id, event_date)
);

create index if not exists idx_xp_events_user_date on public.xp_events(user_id, event_date desc);

-- 4. PUBLIC SQUAD PROFILE (ONLY exception to main privacy rule)
-- Exposes name, photo, level, title, badge, total_xp, and weekly_xp (ONLY if opted in).
-- NEVER exposes habits, classes, expenses, or xp_events.
create table if not exists public.xp_public_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Student',
  avatar_url text,
  total_xp integer not null default 0 check (total_xp >= 0),
  weekly_xp integer not null default 0 check (weekly_xp >= 0),
  level smallint not null default 1 check (level >= 1),
  level_title text not null default 'NPC',
  badge_color text not null default '#d4d8e8',
  leaderboard_opt_in boolean not null default false,
  updated_at timestamptz not null default now()
);

-- RLS Policies
alter table public.xp_config enable row level security;
alter table public.xp_levels enable row level security;
alter table public.xp_events enable row level security;
alter table public.xp_public_profiles enable row level security;

-- Everyone signed in can read config & levels; ONLY admin can update
create policy "xp_config_read" on public.xp_config for select using (auth.role() = 'authenticated');
create policy "xp_config_admin_write" on public.xp_config
  for update using (public.is_app_admin()) with check (public.is_app_admin());

create policy "xp_levels_read" on public.xp_levels for select using (auth.role() = 'authenticated');
create policy "xp_levels_admin_write" on public.xp_levels
  for all using (public.is_app_admin()) with check (public.is_app_admin());

-- xp_events: strictly owner SELECT only. ZERO client INSERT/UPDATE/DELETE!
create policy "xp_events_owner_select" on public.xp_events
  for select using (user_id = auth.uid());

-- xp_public_profiles: all authenticated members can read squad rows;
-- user can ONLY toggle their own leaderboard_opt_in via RPC (never edit XP/level directly!)
create policy "xp_public_read_squad" on public.xp_public_profiles
  for select using (auth.role() = 'authenticated');

-- Safe RPC for toggling leaderboard opt-in ONLY
create or replace function public.set_leaderboard_opt_in(p_opt_in boolean)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  update public.xp_public_profiles
  set leaderboard_opt_in = p_opt_in, updated_at = now()
  where user_id = auth.uid();
end;
$$;

-- Recompute user's level & totals from xp_events (server-side only; levels never drop for inactivity)
create or replace function public.recompute_user_xp(p_user_id uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_total integer;
  v_weekly integer;
  v_lvl public.xp_levels%rowtype;
  v_profile public.public_profiles%rowtype;
begin
  select coalesce(sum(xp_amount), 0) into v_total
  from public.xp_events where user_id = p_user_id;

  select coalesce(sum(xp_amount), 0) into v_weekly
  from public.xp_events
  where user_id = p_user_id
    and event_date >= date_trunc('week', current_date)::date;

  select * into v_lvl
  from public.xp_levels
  where min_xp <= v_total
  order by min_xp desc
  limit 1;

  select * into v_profile from public.public_profiles where id = p_user_id;

  insert into public.xp_public_profiles (
    user_id, display_name, avatar_url, total_xp, weekly_xp, level, level_title, badge_color, updated_at
  ) values (
    p_user_id,
    coalesce(v_profile.display_name, 'Student'),
    v_profile.avatar_url,
    v_total,
    v_weekly,
    coalesce(v_lvl.level, 1),
    coalesce(v_lvl.title, 'NPC'),
    coalesce(v_lvl.badge_color, '#d4d8e8'),
    now()
  )
  on conflict (user_id) do update set
    display_name = excluded.display_name,
    avatar_url = excluded.avatar_url,
    total_xp = excluded.total_xp,
    weekly_xp = excluded.weekly_xp,
    level = excluded.level,
    level_title = excluded.level_title,
    badge_color = excluded.badge_color,
    updated_at = now();
end;
$$;

-- Trigger helper: award personal expense XP (NEVER for group_split; max 3/day; no backdate > 1 day)
create or replace function public.trg_award_expense_xp()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_cfg public.xp_config%rowtype;
  v_today_count integer;
begin
  -- Split-synced expenses NEVER earn or affect XP
  if (tg_op = 'DELETE') then
    if old.source_type <> 'group_split' then
      delete from public.xp_events where user_id = old.user_id and action_type = 'expense' and source_ref_id = old.id::text;
      perform public.recompute_user_xp(old.user_id);
    end if;
    return old;
  end if;

  if new.deleted_at is not null then
    delete from public.xp_events where user_id = new.user_id and action_type = 'expense' and source_ref_id = new.id::text;
    perform public.recompute_user_xp(new.user_id);
    return new;
  end if;

  if new.type <> 'expense' or new.source_type = 'group_split' then
    return new;
  end if;

  -- Backdated entries older than 1 day earn 0 XP
  if new.txn_date < current_date - 1 or new.txn_date > current_date then
    return new;
  end if;

  select * into v_cfg from public.xp_config where id = 1;
  select count(*) into v_today_count
  from public.xp_events
  where user_id = new.user_id and action_type = 'expense' and event_date = new.txn_date;

  if v_today_count < v_cfg.expense_daily_cap then
    insert into public.xp_events (user_id, action_type, source_ref_id, event_date, xp_amount, reason)
    values (new.user_id, 'expense', new.id::text, new.txn_date, v_cfg.expense_xp, 'Logged personal expense')
    on conflict (user_id, action_type, source_ref_id, event_date) do nothing;
    perform public.recompute_user_xp(new.user_id);
  end if;

  return new;
end;
$$;

drop trigger if exists trg_xp_transactions on public.transactions;
create trigger trg_xp_transactions
  after insert or update or delete on public.transactions
  for each row execute function public.trg_award_expense_xp();

-- Trigger helper: award attendance class XP (status = 'present' only; max 6/day; no backdate > 1 day)
create or replace function public.trg_award_attendance_xp()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_cfg public.xp_config%rowtype;
  v_count integer;
begin
  if (tg_op = 'DELETE') then
    delete from public.xp_events where user_id = old.user_id and action_type = 'class' and source_ref_id = old.id::text;
    perform public.recompute_user_xp(old.user_id);
    return old;
  end if;

  if new.status <> 'present' then
    delete from public.xp_events where user_id = new.user_id and action_type = 'class' and source_ref_id = new.id::text;
    perform public.recompute_user_xp(new.user_id);
    return new;
  end if;

  if new.class_date < current_date - 1 or new.class_date > current_date then
    return new;
  end if;

  select * into v_cfg from public.xp_config where id = 1;
  select count(*) into v_count
  from public.xp_events
  where user_id = new.user_id and action_type = 'class' and event_date = new.class_date;

  if v_count < v_cfg.class_daily_cap then
    insert into public.xp_events (user_id, action_type, source_ref_id, event_date, xp_amount, reason)
    values (new.user_id, 'class', new.id::text, new.class_date, v_cfg.class_xp, 'Attended a class')
    on conflict (user_id, action_type, source_ref_id, event_date) do nothing;
    perform public.recompute_user_xp(new.user_id);
  end if;

  return new;
end;
$$;

drop trigger if exists trg_xp_attendance on public.attendance_logs;
create trigger trg_xp_attendance
  after insert or update or delete on public.attendance_logs
  for each row execute function public.trg_award_attendance_xp();

-- Trigger helper: award habit completion XP (max 5/day; no backdate > 1 day)
create or replace function public.trg_award_habit_xp()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_cfg public.xp_config%rowtype;
  v_target integer;
  v_count integer;
begin
  if (tg_op = 'DELETE') then
    delete from public.xp_events where user_id = old.user_id and action_type = 'habit' and source_ref_id = old.habit_id::text and event_date = old.log_date;
    perform public.recompute_user_xp(old.user_id);
    return old;
  end if;

  select target_count into v_target from public.habits where id = new.habit_id;
  if new.status <> 'done' or new.count < coalesce(v_target, 1) then
    delete from public.xp_events where user_id = new.user_id and action_type = 'habit' and source_ref_id = new.habit_id::text and event_date = new.log_date;
    perform public.recompute_user_xp(new.user_id);
    return new;
  end if;

  if new.log_date < current_date - 1 or new.log_date > current_date then
    return new;
  end if;

  select * into v_cfg from public.xp_config where id = 1;
  select count(*) into v_count
  from public.xp_events
  where user_id = new.user_id and action_type = 'habit' and event_date = new.log_date;

  if v_count < v_cfg.habit_daily_cap then
    insert into public.xp_events (user_id, action_type, source_ref_id, event_date, xp_amount, reason)
    values (new.user_id, 'habit', new.habit_id::text, new.log_date, v_cfg.habit_xp, 'Completed habit')
    on conflict (user_id, action_type, source_ref_id, event_date) do nothing;
    perform public.recompute_user_xp(new.user_id);
  end if;

  return new;
end;
$$;

drop trigger if exists trg_xp_habits on public.habit_logs;
create trigger trg_xp_habits
  after insert or update or delete on public.habit_logs
  for each row execute function public.trg_award_habit_xp();
