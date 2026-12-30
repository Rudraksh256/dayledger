-- ============================================================================
-- DayLedger 0011_expense_participant_privacy.sql
-- Restricts each group expense (plus its payers & shares) so ONLY the
-- creator, payers, and split participants can view it — even within the same group.
-- ============================================================================

create or replace function public.is_expense_participant(p_expense_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.group_expenses ge
    where ge.id = p_expense_id
      and ge.created_by = auth.uid()
  )
  or exists (
    select 1
    from public.group_expense_payers gep
    join public.group_members gm on gm.id = gep.member_id
    where gep.expense_id = p_expense_id
      and gm.user_id = auth.uid()
  )
  or exists (
    select 1
    from public.group_expense_shares ges
    join public.group_members gm on gm.id = ges.member_id
    where ges.expense_id = p_expense_id
      and gm.user_id = auth.uid()
  );
$$;

-- group_expenses: SELECT only for participants; INSERT/UPDATE/DELETE remain group-member / participant gated
drop policy if exists "group_expenses_member" on public.group_expenses;
create policy "group_expenses_select_participant" on public.group_expenses
  for select using (
    public.is_group_member(group_id)
    and public.is_expense_participant(id)
  );
create policy "group_expenses_insert_member" on public.group_expenses
  for insert with check (
    public.is_group_member(group_id)
    and created_by = auth.uid()
  );
create policy "group_expenses_update_participant" on public.group_expenses
  for update using (
    public.is_group_member(group_id)
    and public.is_expense_participant(id)
  );
create policy "group_expenses_delete_participant" on public.group_expenses
  for delete using (
    public.is_group_member(group_id)
    and public.is_expense_participant(id)
  );

-- group_expense_payers: SELECT only for participants of that expense
drop policy if exists "group_expense_payers_member" on public.group_expense_payers;
create policy "group_expense_payers_select_participant" on public.group_expense_payers
  for select using (
    public.is_group_member(group_id)
    and public.is_expense_participant(expense_id)
  );
create policy "group_expense_payers_write_member" on public.group_expense_payers
  for insert with check (public.is_group_member(group_id));
create policy "group_expense_payers_update_participant" on public.group_expense_payers
  for update using (
    public.is_group_member(group_id)
    and public.is_expense_participant(expense_id)
  );
create policy "group_expense_payers_delete_participant" on public.group_expense_payers
  for delete using (
    public.is_group_member(group_id)
    and public.is_expense_participant(expense_id)
  );

-- group_expense_shares: SELECT only for participants of that expense
drop policy if exists "group_expense_shares_member" on public.group_expense_shares;
create policy "group_expense_shares_select_participant" on public.group_expense_shares
  for select using (
    public.is_group_member(group_id)
    and public.is_expense_participant(expense_id)
  );
create policy "group_expense_shares_write_member" on public.group_expense_shares
  for insert with check (public.is_group_member(group_id));
create policy "group_expense_shares_update_participant" on public.group_expense_shares
  for update using (
    public.is_group_member(group_id)
    and public.is_expense_participant(expense_id)
  );
create policy "group_expense_shares_delete_participant" on public.group_expense_shares
  for delete using (
    public.is_group_member(group_id)
    and public.is_expense_participant(expense_id)
  );
