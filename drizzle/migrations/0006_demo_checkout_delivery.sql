alter table public.transactions
  add column if not exists checkout_paid_at timestamptz,
  add column if not exists delivery_address jsonb,
  add column if not exists estimated_delivery_at timestamptz;

create or replace function public.checkout_demo_trade(
  _tx uuid,
  _address jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  t public.transactions;
  buyer_balance int;
  seller_balance int;
  eta timestamptz := now() + interval '5 days';
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  if jsonb_typeof(_address) <> 'object'
     or length(trim(coalesce(_address->>'full_name',''))) < 2
     or length(trim(coalesce(_address->>'phone',''))) < 7
     or length(trim(coalesce(_address->>'address_line',''))) < 5
     or length(trim(coalesce(_address->>'city',''))) < 2
     or length(trim(coalesce(_address->>'state',''))) < 2
     or length(trim(coalesce(_address->>'postal_code',''))) < 4
  then raise exception 'Please complete all delivery address fields'; end if;

  select * into t from public.transactions where id = _tx for update;
  if not found or uid <> t.party_a then raise exception 'Only the buyer can continue checkout'; end if;
  if t.status <> 'awaiting_confirmation' then raise exception 'This trade is not available for checkout'; end if;
  if t.checkout_paid_at is not null then
    return jsonb_build_object('paid_at', t.checkout_paid_at, 'estimated_delivery_at', t.estimated_delivery_at, 'already_paid', true);
  end if;

  if t.agreed_credits > 0 then
    insert into public.credit_accounts(user_id, balance) values (t.party_a, 0) on conflict (user_id) do nothing;
    insert into public.credit_accounts(user_id, balance) values (t.party_b, 0) on conflict (user_id) do nothing;
    update public.credit_accounts set balance = balance - t.agreed_credits, updated_at = now()
      where user_id = t.party_a and balance >= t.agreed_credits returning balance into buyer_balance;
    if not found then raise exception 'Not enough Trade Credits for this checkout'; end if;
    update public.credit_accounts set balance = balance + t.agreed_credits, updated_at = now()
      where user_id = t.party_b returning balance into seller_balance;
    insert into public.credit_ledger(user_id, delta, balance_after, reason, ref_type, ref_id, created_by)
      values (t.party_a, -t.agreed_credits, buyer_balance, 'Paid seller at demo checkout', 'transaction', _tx, uid),
             (t.party_b, t.agreed_credits, seller_balance, 'Received from buyer demo checkout', 'transaction', _tx, uid);
  end if;

  update public.transactions
    set checkout_paid_at = now(),
        delivery_address = _address,
        estimated_delivery_at = eta
    where id = _tx;
  return jsonb_build_object('paid_at', now(), 'estimated_delivery_at', eta, 'already_paid', false);
end $$;

revoke execute on function public.checkout_demo_trade(uuid, jsonb) from public, anon;
grant execute on function public.checkout_demo_trade(uuid, jsonb) to authenticated;

create or replace function public.complete_transaction(_tx uuid, _actor uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t public.transactions; bal int;
begin
  select * into t from transactions where id = _tx for update;
  if not found then raise exception 'Trade not found'; end if;
  if t.checkout_paid_at is null and t.agreed_credits > 0 then
    update credit_accounts set balance = balance - t.agreed_credits, updated_at = now()
      where user_id = t.party_a and balance >= t.agreed_credits returning balance into bal;
    if not found then raise exception 'Not enough Trade Credits to complete this trade'; end if;
    insert into credit_ledger (user_id, delta, balance_after, reason, ref_type, ref_id, created_by)
      values (t.party_a, -t.agreed_credits, bal, 'Used in a trade', 'transaction', _tx, _actor);
    update credit_accounts set balance = balance + t.agreed_credits, updated_at = now() where user_id = t.party_b returning balance into bal;
    insert into credit_ledger (user_id, delta, balance_after, reason, ref_type, ref_id, created_by)
      values (t.party_b, t.agreed_credits, bal, 'Received in a trade', 'transaction', _tx, _actor);
  end if;
  update transactions set status = 'completed', completed_at = now() where id = _tx;
  update listings set status = 'traded' where id in (select listing_id from transaction_items where transaction_id = _tx);
  update profiles set completed_trades = completed_trades + 1 where id in (t.party_a, t.party_b);
  perform notify(t.party_a, 'transaction', 'Trade completed', 'Both sides confirmed. You can now leave a review.', '/trade/' || _tx::text);
  perform notify(t.party_b, 'transaction', 'Trade completed', 'Both sides confirmed. You can now leave a review.', '/trade/' || _tx::text);
end $$;
revoke execute on function public.complete_transaction(uuid, uuid) from public, anon, authenticated;
