-- ============================================================================
-- DayLedger 0003_functions.sql
-- Triggers, RPCs, personal share sync (privacy-safe), and Realtime publication.
-- ============================================================================

-- 1. Bootstrap public_profiles & user_settings on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.public_profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1), 'Student'),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Sync each linked member's share into their PRIVATE transactions table ONCE
create or replace function public.sync_group_share_to_personal()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid;
  v_exp public.group_expenses%rowtype;
begin
  if (tg_op = 'DELETE') then
    select gm.user_id into v_user_id from public.group_members gm where gm.id = old.member_id;
    if v_user_id is not null then
      delete from public.transactions
      where user_id = v_user_id
        and source_type = 'group_split'
        and source_ref_id = old.expense_id;
    end if;
    return old;
  end if;

  select * into v_exp from public.group_expenses where id = new.expense_id;
  select gm.user_id into v_user_id from public.group_members gm where gm.id = new.member_id;

  if v_user_id is null then
    return new;
  end if;

  if v_exp.deleted_at is not null or new.share_paise <= 0 then
    delete from public.transactions
    where user_id = v_user_id
      and source_type = 'group_split'
      and source_ref_id = new.expense_id;
  else
    insert into public.transactions (
      user_id, type, amount_paise, txn_date, category_name, mode,
      description, note, source_type, source_ref_id
    ) values (
      v_user_id, 'expense', new.share_paise, v_exp.expense_date, v_exp.category_name, 'upi',
      v_exp.description, v_exp.note, 'group_split', v_exp.id
    )
    on conflict (user_id, source_type, source_ref_id)
    do update set
      amount_paise = excluded.amount_paise,
      txn_date = excluded.txn_date,
      category_name = excluded.category_name,
      description = excluded.description,
      note = excluded.note,
      updated_at = now();
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sync_group_share on public.group_expense_shares;
create trigger trg_sync_group_share
  after insert or update or delete on public.group_expense_shares
  for each row execute function public.sync_group_share_to_personal();

-- Also sync soft-deletes / edits from group_expenses back to members' private transactions
create or replace function public.sync_group_expense_to_personal()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.deleted_at is not null then
    delete from public.transactions
    where source_type = 'group_split'
      and source_ref_id = new.id;
  else
    update public.transactions t
    set txn_date = new.expense_date,
        description = new.description,
        category_name = new.category_name,
        note = new.note,
        updated_at = now()
    where t.source_type = 'group_split'
      and t.source_ref_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_group_expense on public.group_expenses;
create trigger trg_sync_group_expense
  after update of deleted_at, expense_date, description, category_name, note on public.group_expenses
  for each row execute function public.sync_group_expense_to_personal();

-- 3. Join group by invite token + optional placeholder claim + backfill private transactions
create or replace function public.join_group_by_invite(
  p_token text,
  p_claim_member_id uuid default null
)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_invite public.group_invites%rowtype;
  v_member_id uuid;
  v_display_name text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into v_invite
  from public.group_invites
  where token = p_token
    and not revoked
    and expires_at > now();

  if v_invite.id is null then
    raise exception 'Invalid or expired invite link';
  end if;

  -- Already a member?
  select id into v_member_id
  from public.group_members
  where group_id = v_invite.group_id and user_id = auth.uid();

  if v_member_id is not null then
    return v_invite.group_id;
  end if;

  select display_name into v_display_name
  from public.public_profiles where id = auth.uid();

  if p_claim_member_id is not null then
    update public.group_members
    set user_id = auth.uid(),
        joined_at = now()
    where id = p_claim_member_id
      and group_id = v_invite.group_id
      and user_id is null
    returning id into v_member_id;

    if v_member_id is null then
      raise exception 'Selected placeholder member is unavailable';
    end if;
  else
    insert into public.group_members (group_id, user_id, display_name, role, joined_at)
    values (v_invite.group_id, auth.uid(), coalesce(v_display_name, 'Member'), 'member', now())
    returning id into v_member_id;
  end if;

  -- Backfill any existing shares for this claimed member into their private transactions
  insert into public.transactions (
    user_id, type, amount_paise, txn_date, category_name, mode,
    description, note, source_type, source_ref_id
  )
  select auth.uid(), 'expense', s.share_paise, e.expense_date, e.category_name, 'upi',
         e.description, e.note, 'group_split', e.id
  from public.group_expense_shares s
  join public.group_expenses e on e.id = s.expense_id
  where s.member_id = v_member_id
    and e.deleted_at is null
    and s.share_paise > 0
  on conflict (user_id, source_type, source_ref_id) do nothing;

  insert into public.group_activity_log (group_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_invite.group_id, auth.uid(), 'member.joined', 'group_member', v_member_id,
          coalesce(v_display_name, 'A member') || ' joined the group');

  return v_invite.group_id;
end;
$$;

-- 4. Receiver-only settlement confirmation
create or replace function public.confirm_group_settlement(
  p_settlement_id uuid,
  p_action text
)
returns public.group_settlements
language plpgsql security definer set search_path = public
as $$
declare
  v_row public.group_settlements%rowtype;
  v_is_receiver boolean;
begin
  if p_action not in ('confirmed', 'rejected') then
    raise exception 'Invalid action';
  end if;

  select * into v_row from public.group_settlements where id = p_settlement_id;
  if v_row.id is null then
    raise exception 'Settlement not found';
  end if;

  select exists (
    select 1 from public.group_members gm
    where gm.id = v_row.to_member_id and gm.user_id = auth.uid()
  ) into v_is_receiver;

  if not v_is_receiver then
    raise exception 'Only the receiver can confirm or reject this settlement';
  end if;

  update public.group_settlements
  set status = p_action::settlement_status,
      confirmed_by = auth.uid(),
      confirmed_at = now()
  where id = p_settlement_id
  returning * into v_row;

  insert into public.group_activity_log (group_id, actor_user_id, action, entity_type, entity_id, summary)
  values (v_row.group_id, auth.uid(), 'settlement.' || p_action, 'settlement', v_row.id,
          'Settlement ' || p_action);

  return v_row;
end;
$$;

-- 5. Enable Realtime for Split tables
alter publication supabase_realtime add table
  public.group_members,
  public.group_expenses,
  public.group_expense_payers,
  public.group_expense_shares,
  public.group_settlements,
  public.group_comments,
  public.group_activity_log;
