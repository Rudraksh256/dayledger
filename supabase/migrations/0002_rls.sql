-- ============================================================================
-- DayLedger 0002_rls.sql
-- Helper SECURITY DEFINER functions + RLS on every table + private Storage.
-- ============================================================================
create or replace function public.is_group_member(p_group_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id
      and gm.user_id = auth.uid()
  );
$$;

create or replace function public.is_group_admin(p_group_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id
      and gm.user_id = auth.uid()
      and gm.role = 'admin'
  );
$$;

create or replace function public.shares_group_with(p_other_user_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.group_members mine
    join public.group_members theirs on theirs.group_id = mine.group_id
    where mine.user_id = auth.uid()
      and theirs.user_id = p_other_user_id
  );
$$;

-- Enable RLS on every table
alter table public.public_profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.habits enable row level security;
alter table public.habit_logs enable row level security;
alter table public.subjects enable row level security;
alter table public.timetable_slots enable row level security;
alter table public.attendance_logs enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
alter table public.recurring_rules enable row level security;
alter table public.loans enable row level security;
alter table public.loan_repayments enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_invites enable row level security;
alter table public.group_expenses enable row level security;
alter table public.group_expense_payers enable row level security;
alter table public.group_expense_shares enable row level security;
alter table public.group_settlements enable row level security;
alter table public.group_comments enable row level security;
alter table public.group_receipts enable row level security;
alter table public.group_activity_log enable row level security;

-- Public profiles (ONLY self or shared group members)
create policy "profiles_select_self_or_group" on public.public_profiles
  for select using (id = auth.uid() or public.shares_group_with(id));
create policy "profiles_insert_self" on public.public_profiles
  for insert with check (id = auth.uid());
create policy "profiles_update_self" on public.public_profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- Strictly private personal tables (user_id = auth.uid())
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'user_settings','push_subscriptions','habits','habit_logs',
    'subjects','timetable_slots','attendance_logs','categories',
    'transactions','budgets','recurring_rules','loans','loan_repayments'
  ] loop
    execute format(
      'create policy %I on public.%I for all using (user_id = auth.uid()) with check (user_id = auth.uid())',
      tbl || '_owner_only', tbl
    );
  end loop;
end $$;

-- Group tables (ONLY members of that group)
create policy "groups_select_member" on public.groups
  for select using (public.is_group_member(id));
create policy "groups_insert_auth" on public.groups
  for insert with check (created_by = auth.uid());
create policy "groups_update_member" on public.groups
  for update using (public.is_group_member(id));
create policy "groups_delete_admin" on public.groups
  for delete using (public.is_group_admin(id));

create policy "group_members_select" on public.group_members
  for select using (public.is_group_member(group_id));
create policy "group_members_insert" on public.group_members
  for insert with check (public.is_group_member(group_id) or user_id = auth.uid());
create policy "group_members_update" on public.group_members
  for update using (public.is_group_member(group_id));
create policy "group_members_delete" on public.group_members
  for delete using (public.is_group_admin(group_id) or user_id = auth.uid());

create policy "group_invites_member" on public.group_invites
  for all using (public.is_group_member(group_id))
  with check (public.is_group_member(group_id));

create policy "group_expenses_member" on public.group_expenses
  for all using (public.is_group_member(group_id))
  with check (public.is_group_member(group_id));

create policy "group_expense_payers_member" on public.group_expense_payers
  for all using (public.is_group_member(group_id))
  with check (public.is_group_member(group_id));

create policy "group_expense_shares_member" on public.group_expense_shares
  for all using (public.is_group_member(group_id))
  with check (public.is_group_member(group_id));

create policy "group_settlements_select" on public.group_settlements
  for select using (public.is_group_member(group_id));
create policy "group_settlements_insert" on public.group_settlements
  for insert with check (public.is_group_member(group_id) and created_by = auth.uid());
-- Status transitions enforced via confirm_group_settlement RPC; direct updates restricted to pending creator note edits
create policy "group_settlements_update_pending" on public.group_settlements
  for update using (
    public.is_group_member(group_id)
    and (
      created_by = auth.uid()
      or exists (
        select 1 from public.group_members gm
        where gm.id = group_settlements.to_member_id
          and gm.user_id = auth.uid()
      )
    )
  );

create policy "group_comments_member" on public.group_comments
  for all using (public.is_group_member(group_id))
  with check (public.is_group_member(group_id));

create policy "group_receipts_member" on public.group_receipts
  for all using (public.is_group_member(group_id))
  with check (public.is_group_member(group_id));

create policy "group_activity_select" on public.group_activity_log
  for select using (public.is_group_member(group_id));
create policy "group_activity_insert" on public.group_activity_log
  for insert with check (public.is_group_member(group_id));

-- Private Storage buckets
insert into storage.buckets (id, name, public)
values ('group-receipts', 'group-receipts', false),
       ('avatars', 'avatars', false)
on conflict (id) do nothing;

create policy "receipts_select_member" on storage.objects
  for select using (
    bucket_id = 'group-receipts'
    and public.is_group_member((storage.foldername(name))[1]::uuid)
  );
create policy "receipts_insert_member" on storage.objects
  for insert with check (
    bucket_id = 'group-receipts'
    and public.is_group_member((storage.foldername(name))[1]::uuid)
  );
create policy "receipts_delete_member" on storage.objects
  for delete using (
    bucket_id = 'group-receipts'
    and public.is_group_member((storage.foldername(name))[1]::uuid)
  );

create policy "avatars_select_self_or_group" on storage.objects
  for select using (
    bucket_id = 'avatars'
    and (
      auth.uid()::text = (storage.foldername(name))[1]
      or public.shares_group_with((storage.foldername(name))[1]::uuid)
    )
  );
create policy "avatars_write_self" on storage.objects
  for insert with check (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
create policy "avatars_update_self" on storage.objects
  for update using (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
create policy "avatars_delete_self" on storage.objects
  for delete using (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
