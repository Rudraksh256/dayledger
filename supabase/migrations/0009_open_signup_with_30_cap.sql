-- ============================================================================
-- DayLedger 0009_open_signup_with_30_cap.sql
-- Allows any Google / email user to sign in directly WITHOUT manually adding
-- them to allowed_emails first, while KEEPING the atomic 30-user hard cap.
-- ============================================================================

create or replace function public.enforce_invite_only_and_user_cap()
returns trigger
language plpgsql security definer set search_path = public, auth
as $$
declare
  v_user_count integer;
begin
  -- Serialize concurrent signups so a 31st user can NEVER slip in
  perform pg_advisory_xact_lock(hashtext('dayledger_user_cap'));

  select count(*) into v_user_count from auth.users;
  if v_user_count >= 30 then
    raise exception 'User limit reached: maximum 30 registered users allowed.';
  end if;

  return new;
end;
$$;
