-- ============================================================================
-- DayLedger 0008_security_and_xp_fixes.sql
-- Fixes audit findings:
--   1. Prevent unauthorized self-join on group_members (CRITICAL)
--   2. Prevent settlement creator from self-confirming (HIGH)
--   3. Mask weekly_xp for opted-out users via squad_public_profiles view (HIGH)
--   4. Use Asia/Kolkata date in XP triggers instead of UTC current_date (MEDIUM)
--   5. Align default Lv 4 title to 'Let Them Cook' (LOW)
-- ============================================================================

-- 1. CRITICAL: Only existing group members or the group creator can insert into group_members.
-- Invite-based joins MUST go through the SECURITY DEFINER join_group_by_invite RPC.
drop policy if exists "group_members_insert" on public.group_members;
create policy "group_members_insert" on public.group_members
  for insert with check (
    public.is_group_member(group_id)
    or exists (
      select 1 from public.groups g
      where g.id = group_members.group_id
        and g.created_by = auth.uid()
    )
  );

-- 2. HIGH: Prevent settlement creator from unilaterally changing status to confirmed/rejected.
drop policy if exists "group_settlements_update_pending" on public.group_settlements;
create policy "group_settlements_update_pending" on public.group_settlements
  for update
  using (
    public.is_group_member(group_id)
    and status = 'pending'
    and created_by = auth.uid()
  )
  with check (
    status = 'pending'
    and created_by = auth.uid()
  );

-- 3. HIGH: Expose weekly_xp ONLY when leaderboard_opt_in = true or reading own row.
create or replace view public.squad_public_profiles as
  select
    user_id,
    display_name,
    avatar_url,
    total_xp,
    case
      when leaderboard_opt_in or user_id = auth.uid() then weekly_xp
      else null
    end as weekly_xp,
    level,
    level_title,
    badge_color,
    leaderboard_opt_in,
    updated_at
  from public.xp_public_profiles;

grant select on public.squad_public_profiles to authenticated;

-- 4. MEDIUM: Use Asia/Kolkata date in XP triggers so 00:00–05:30 IST entries earn XP properly.
create or replace function public.trg_award_expense_xp()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_cfg public.xp_config%rowtype;
  v_today_count integer;
  v_local_today date := (now() at time zone 'Asia/Kolkata')::date;
begin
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

  if new.txn_date < v_local_today - 1 or new.txn_date > v_local_today then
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

create or replace function public.trg_award_attendance_xp()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_cfg public.xp_config%rowtype;
  v_count integer;
  v_local_today date := (now() at time zone 'Asia/Kolkata')::date;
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

  if new.class_date < v_local_today - 1 or new.class_date > v_local_today then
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

create or replace function public.trg_award_habit_xp()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_cfg public.xp_config%rowtype;
  v_target integer;
  v_count integer;
  v_local_today date := (now() at time zone 'Asia/Kolkata')::date;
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

  if new.log_date < v_local_today - 1 or new.log_date > v_local_today then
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

-- 5. LOW: Align default Lv 4 title with frontend ('Let Them Cook')
update public.xp_levels
set title = 'Let Them Cook'
where level = 4 and title = 'Let Him Cook';
