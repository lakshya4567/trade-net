-- One free demo Trade Credits top-up per authenticated user per database day.
-- This is not a payment flow: no payment provider, QR code or payment link is involved.

create or replace function public.claim_demo_credits(_amount integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  new_balance integer;
begin
  if uid is null then
    raise exception 'Sign in to claim demo credits';
  end if;

  if _amount is null or _amount < 1 or _amount > 10000 then
    raise exception 'Choose an amount between 1 and 10,000 Trade Credits';
  end if;

  insert into public.credit_accounts (user_id, balance)
  values (uid, 0)
  on conflict (user_id) do nothing;

  -- Serialise concurrent claims for the same account so the daily limit
  -- cannot be bypassed by sending two requests at the same time.
  perform 1
  from public.credit_accounts
  where user_id = uid
  for update;

  if exists (
    select 1
    from public.credit_ledger
    where user_id = uid
      and ref_type = 'demo_topup'
      and created_at >= date_trunc('day', now())
  ) then
    raise exception 'You have already claimed your free demo top-up today. Try again tomorrow.';
  end if;

  update public.credit_accounts
  set balance = balance + _amount,
      updated_at = now()
  where user_id = uid
  returning balance into new_balance;

  insert into public.credit_ledger (
    user_id, delta, balance_after, reason, ref_type, ref_id, created_by
  ) values (
    uid,
    _amount,
    new_balance,
    'Free daily demo credit top-up',
    'demo_topup',
    to_char(current_date, 'YYYY-MM-DD'),
    uid
  );

  return new_balance;
end;
$$;

revoke all on function public.claim_demo_credits(integer) from public, anon;
grant execute on function public.claim_demo_credits(integer) to authenticated;
