-- ============================================================================
-- DayLedger 0010_performance_indexes.sql
-- Composite & partial indexes for common queries and RLS policy lookups.
-- Strictly non-destructive (IF NOT EXISTS only).
-- ============================================================================

create index if not exists idx_habit_logs_user_date
  on public.habit_logs(user_id, log_date desc);

create index if not exists idx_attendance_logs_user_date
  on public.attendance_logs(user_id, class_date desc);

create index if not exists idx_transactions_user_date_active
  on public.transactions(user_id, txn_date desc)
  where deleted_at is null;

create index if not exists idx_budgets_user_month_active
  on public.budgets(user_id, month desc)
  where deleted_at is null;

create index if not exists idx_group_members_user_group
  on public.group_members(user_id, group_id);

create index if not exists idx_group_expenses_group_date
  on public.group_expenses(group_id, expense_date desc);

create index if not exists idx_group_settlements_group_status
  on public.group_settlements(group_id, status);

create index if not exists idx_notes_user_updated_active
  on public.notes(user_id, updated_at desc)
  where deleted_at is null;
