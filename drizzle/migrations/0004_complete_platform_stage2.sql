-- 1. Integrity
create unique index if not exists transactions_offer_unique on public.transactions (offer_id) where offer_id is not null;
create unique index if not exists transactions_bid_unique on public.transactions (bid_id) where bid_id is not null;
create unique index if not exists bids_one_active_per_bidder on public.bids (listing_id, bidder_id) where status = 'active';
create unique index if not exists disputes_one_open on public.disputes (transaction_id) where status in ('open','investigating');

-- 2. Notifications: want-list matches get their own preference
create or replace function public.notify(_user uuid, _type text, _title text, _body text, _link text)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare pref text; wanted boolean;
begin
  pref := case _type
    when 'offer' then 'offers'
    when 'auction' then 'auctions'
    when 'message' then 'messages'
    when 'listing' then 'listings'
    when 'match' then 'matches'
    else 'transactions' end;
  select coalesce((notify_prefs ->> pref)::boolean, true) into wanted from profile_private where user_id = _user;
  if coalesce(wanted, true) then
    insert into notifications (user_id, type, title, body, link) values (_user, _type, _title, coalesce(_body, ''), _link);
  end if;
end $function$;

-- 3. Listings: upkeep markers, AI estimate is server-written only
alter table public.listings add column if not exists expiry_notice_at timestamptz, add column if not exists ended_notice_at timestamptz;

create or replace function public.listings_validate()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare max_days int; max_auction int;
begin
  select (value #>> '{}')::int into max_days from platform_settings where key = 'max_listing_days';
  select (value #>> '{}')::int into max_auction from platform_settings where key = 'max_auction_days';
  max_days := coalesce(max_days, 60); max_auction := coalesce(max_auction, 14);
  if new.kind = 'standard' and not (new.accepts_exchange or new.accepts_exchange_cash or new.accepts_cash or new.accepts_credits) then
    raise exception 'Choose at least one trading method';
  end if;
  if coalesce(auth.role(), '') in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.ai_estimate_low := null; new.ai_estimate_high := null;
    else
      new.ai_estimate_low := old.ai_estimate_low; new.ai_estimate_high := old.ai_estimate_high;
    end if;
  end if;
  if tg_op = 'UPDATE' then
    if new.kind <> old.kind or new.owner_id is distinct from old.owner_id then
      raise exception 'Listing type and owner cannot be changed';
    end if;
    if old.kind = 'auction' and new.auction_ends_at is distinct from old.auction_ends_at and new.auction_ends_at > old.auction_ends_at then
      raise exception 'An auction cannot be extended';
    end if;
    if new.expires_at is distinct from old.expires_at then new.expiry_notice_at := null; end if;
  end if;
  if new.kind = 'auction' then
    if new.auction_ends_at is null then raise exception 'An auction needs an end time'; end if;
    if tg_op = 'INSERT' and (new.auction_ends_at <= now() or new.auction_ends_at > now() + make_interval(days => max_auction) + interval '5 minutes') then
      raise exception 'Auctions can run for at most % days', max_auction;
    end if;
    new.expires_at := new.auction_ends_at;
  elsif tg_op = 'INSERT' or new.expires_at is distinct from old.expires_at then
    if new.expires_at > now() + make_interval(days => max_days) + interval '5 minutes' then
      raise exception 'Listings can run for at most % days', max_days;
    end if;
  end if;
  new.updated_at := now();
  return new;
end $function$;
revoke execute on function public.listings_validate() from public, anon, authenticated;

create or replace function public.run_listing_maintenance()
returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare r record; soon int := 0; expired int := 0; ended int := 0;
begin
  for r in select id, owner_id, title from listings
    where status = 'active' and kind = 'standard' and not is_demo and owner_id is not null
      and expires_at > now() and expires_at <= now() + interval '3 days' and expiry_notice_at is null limit 500 loop
    update listings set expiry_notice_at = now() where id = r.id;
    perform notify(r.owner_id, 'listing', 'Listing expires soon', r.title || ' expires within 3 days. Renew it to keep it live.', '/dashboard/listings');
    soon := soon + 1;
  end loop;
  for r in select id, owner_id, title from listings
    where status = 'active' and kind = 'standard' and not is_demo and owner_id is not null and expires_at <= now() limit 500 loop
    update listings set status = 'expired' where id = r.id;
    perform notify(r.owner_id, 'listing', 'Listing expired', r.title || ' has expired. You can renew it from your listings.', '/dashboard/listings');
    expired := expired + 1;
  end loop;
  for r in select id, owner_id, title from listings
    where status = 'active' and kind = 'auction' and not is_demo and owner_id is not null
      and auction_ends_at <= now() and ended_notice_at is null limit 500 loop
    update listings set ended_notice_at = now() where id = r.id;
    perform notify(r.owner_id, 'auction', 'Your auction time is over', 'Choose a winning offer for ' || r.title || ' or reject all offers.', '/listing/' || r.id::text);
    ended := ended + 1;
  end loop;
  return jsonb_build_object('expiring_soon', soon, 'expired', expired, 'auctions_ended', ended);
end $function$;
revoke execute on function public.run_listing_maintenance() from public, anon, authenticated;
grant execute on function public.run_listing_maintenance() to service_role;

-- 4. Want list and matching
alter table public.want_list_items
  add column if not exists preferred_method text check (preferred_method in ('exchange','exchange_cash','cash','credits')),
  add column if not exists city text check (char_length(city) <= 80),
  add column if not exists notify boolean not null default true;

create or replace function public.want_fit(w public.want_list_items, l public.listings)
returns integer language sql stable set search_path to 'public' as $function$
  select case
    when w.max_value is not null and l.suggested_value > w.max_value then 0
    when not (s.cat or s.txt) then 0
    else (case when s.txt then 3 else 0 end) + (case when s.cat then 2 else 0 end) + s.method + s.city end
  from (select
    (w.category_id is not null and w.category_id in (l.category_id, l.subcategory_id)) as cat,
    (not exists (select 1 from unnest(regexp_split_to_array(lower(trim(w.title)), '\s+')) word
       where length(word) > 1 and position(word in lower(l.title || ' ' || coalesce(l.brand,'') || ' ' || coalesce(l.model,''))) = 0)) as txt,
    (case when w.preferred_method is null or l.kind <> 'standard' then 0
          when (w.preferred_method = 'exchange' and l.accepts_exchange) or (w.preferred_method = 'exchange_cash' and l.accepts_exchange_cash)
            or (w.preferred_method = 'cash' and l.accepts_cash) or (w.preferred_method = 'credits' and l.accepts_credits) then 1 else 0 end) as method,
    (case when w.city is not null and l.city is not null and lower(trim(l.city)) = lower(trim(w.city)) then 1 else 0 end) as city) s
$function$;
revoke execute on function public.want_fit(public.want_list_items, public.listings) from public, anon;
grant execute on function public.want_fit(public.want_list_items, public.listings) to authenticated, service_role;

create or replace function public.my_match_scores()
returns table (listing_id uuid, want_id uuid, want_title text, score integer)
language sql stable set search_path to 'public' as $function$
  select l.id, w.id, w.title, public.want_fit(w, l)
  from public.listings l
  join public.want_list_items w on w.user_id = auth.uid() and w.is_active
  where l.status = 'active' and l.expires_at > now() and l.is_demo = false and l.owner_id <> auth.uid()
    and public.want_fit(w, l) > 0
  order by 4 desc, l.created_at desc limit 120
$function$;
revoke execute on function public.my_match_scores() from public, anon;
grant execute on function public.my_match_scores() to authenticated, service_role;

create or replace function public.listings_notify_matches()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare r record;
begin
  if new.is_demo or new.status <> 'active' or new.owner_id is null then return new; end if;
  if tg_op = 'UPDATE' and old.status <> 'draft' then return new; end if;
  for r in select distinct w.user_id from want_list_items w
    where w.is_active and w.notify and w.user_id <> new.owner_id and want_fit(w, new) > 0 limit 200 loop
    perform notify(r.user_id, 'match', 'New match for your want list', new.title || ' was just listed and fits something you are looking for.', '/listing/' || new.id::text);
  end loop;
  return new;
end $function$;
revoke execute on function public.listings_notify_matches() from public, anon, authenticated;
create trigger listings_notify_matches_trg after insert or update of status on public.listings
  for each row execute function public.listings_notify_matches();

-- 5. Trade chains
create table public.trade_chains (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id),
  title text not null check (char_length(title) between 3 and 120),
  note text check (char_length(note) <= 1000),
  status text not null default 'forming' check (status in ('forming','active','completed','cancelled','failed')),
  status_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.trade_chain_members (
  chain_id uuid not null references public.trade_chains(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  status text not null default 'invited' check (status in ('invited','accepted','declined')),
  responded_at timestamptz,
  primary key (chain_id, user_id)
);
create table public.trade_chain_legs (
  id uuid primary key default gen_random_uuid(),
  chain_id uuid not null references public.trade_chains(id) on delete cascade,
  position integer not null,
  listing_id uuid not null references public.listings(id),
  giver_id uuid not null references public.profiles(id),
  receiver_id uuid not null references public.profiles(id),
  transaction_id uuid references public.transactions(id),
  unique (chain_id, listing_id),
  check (giver_id <> receiver_id)
);
alter table public.transactions add column if not exists chain_id uuid references public.trade_chains(id);
create index trade_chains_creator_idx on public.trade_chains (creator_id);
create index trade_chain_members_user_idx on public.trade_chain_members (user_id, chain_id);
create index trade_chain_legs_listing_idx on public.trade_chain_legs (listing_id);
create index trade_chain_legs_giver_idx on public.trade_chain_legs (giver_id);
create index trade_chain_legs_receiver_idx on public.trade_chain_legs (receiver_id);
create index trade_chain_legs_tx_idx on public.trade_chain_legs (transaction_id);
create index transactions_chain_idx on public.transactions (chain_id);
grant select on public.trade_chains, public.trade_chain_members, public.trade_chain_legs to authenticated;
grant all on public.trade_chains, public.trade_chain_members, public.trade_chain_legs to service_role;
alter table public.trade_chains enable row level security;
alter table public.trade_chain_members enable row level security;
alter table public.trade_chain_legs enable row level security;

create or replace function public.my_chain_ids()
returns setof uuid language sql stable security definer set search_path to 'public' as $function$
  select chain_id from public.trade_chain_members where user_id = auth.uid()
$function$;
revoke execute on function public.my_chain_ids() from public, anon;
grant execute on function public.my_chain_ids() to authenticated, service_role;

create policy "Participants and admins read chains" on public.trade_chains for select to authenticated
  using (id in (select public.my_chain_ids()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Participants and admins read chain members" on public.trade_chain_members for select to authenticated
  using (chain_id in (select public.my_chain_ids()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Participants and admins read chain legs" on public.trade_chain_legs for select to authenticated
  using (chain_id in (select public.my_chain_ids()) or (select public.has_role((select auth.uid()), 'admin')));

create or replace function public.create_chain(_title text, _note text, _legs jsonb)
returns uuid language plpgsql security definer set search_path to 'public' as $function$
declare uid uuid := auth.uid(); cid uuid; leg jsonb; pos int := 0; l public.listings; rcv uuid; lid uuid; r record; ttl text := trim(coalesce(_title, ''));
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  if char_length(ttl) < 3 or char_length(ttl) > 120 then raise exception 'Give the chain a name of 3 to 120 characters'; end if;
  if _legs is null or jsonb_typeof(_legs) <> 'array' or jsonb_array_length(_legs) < 3 or jsonb_array_length(_legs) > 12 then
    raise exception 'A trade chain needs between 3 and 12 exchanges';
  end if;
  insert into trade_chains (creator_id, title, note) values (uid, ttl, nullif(left(trim(coalesce(_note, '')), 1000), '')) returning id into cid;
  for leg in select * from jsonb_array_elements(_legs) loop
    pos := pos + 1;
    begin
      rcv := (leg ->> 'receiver')::uuid; lid := (leg ->> 'listing')::uuid;
    exception when others then raise exception 'One of the exchanges is not valid';
    end;
    select * into l from listings where id = lid;
    if not found or l.is_demo or l.status <> 'active' or l.kind <> 'standard' or l.expires_at <= now() then
      raise exception 'Every item in a chain must be a live standard listing';
    end if;
    if rcv is null or not exists (select 1 from profiles where id = rcv) then raise exception 'Member not found'; end if;
    if l.owner_id = rcv then raise exception 'An item cannot go back to its own owner'; end if;
    if exists (select 1 from trade_chain_legs where chain_id = cid and listing_id = l.id) then raise exception 'Each item can appear only once in a chain'; end if;
    insert into trade_chain_legs (chain_id, position, listing_id, giver_id, receiver_id) values (cid, pos, l.id, l.owner_id, rcv);
  end loop;
  if exists (select giver_id from trade_chain_legs where chain_id = cid except select receiver_id from trade_chain_legs where chain_id = cid)
     or exists (select receiver_id from trade_chain_legs where chain_id = cid except select giver_id from trade_chain_legs where chain_id = cid) then
    raise exception 'Every participant must both give and receive an item';
  end if;
  if not exists (select 1 from trade_chain_legs where chain_id = cid and giver_id = uid) then raise exception 'You must be one of the participants'; end if;
  if (select count(distinct giver_id) from trade_chain_legs where chain_id = cid) < 3 then
    raise exception 'A trade chain links at least three members. For two members, make an offer instead';
  end if;
  insert into trade_chain_members (chain_id, user_id, status, responded_at)
    select cid, s.g, case when s.g = uid then 'accepted' else 'invited' end, case when s.g = uid then now() end
    from (select distinct giver_id g from trade_chain_legs where chain_id = cid) s;
  for r in select user_id from trade_chain_members where chain_id = cid and user_id <> uid loop
    perform notify(r.user_id, 'chain', 'You are invited to a trade chain', ttl || ': review the exchanges and accept or decline.', '/chain/' || cid::text);
  end loop;
  return cid;
end $function$;

create or replace function public.respond_chain(_chain uuid, _accept boolean)
returns text language plpgsql security definer set search_path to 'public' as $function$
declare uid uuid := auth.uid(); c public.trade_chains; m public.trade_chain_members; n int; total int; fee numeric; r record; tx uuid;
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  select * into c from trade_chains where id = _chain for update;
  if not found then raise exception 'Trade chain not found'; end if;
  select * into m from trade_chain_members where chain_id = _chain and user_id = uid;
  if not found then raise exception 'Trade chain not found'; end if;
  if c.status <> 'forming' then raise exception 'This trade chain is no longer waiting for answers'; end if;
  if m.status <> 'invited' then raise exception 'You have already answered'; end if;
  if not coalesce(_accept, false) then
    update trade_chain_members set status = 'declined', responded_at = now() where chain_id = _chain and user_id = uid;
    update trade_chains set status = 'cancelled', status_reason = 'A participant declined', updated_at = now() where id = _chain;
    for r in select user_id from trade_chain_members where chain_id = _chain and user_id <> uid loop
      perform notify(r.user_id, 'chain', 'Trade chain cancelled', c.title || ' was cancelled because a participant declined.', '/chain/' || _chain::text);
    end loop;
    return 'cancelled';
  end if;
  update trade_chain_members set status = 'accepted', responded_at = now() where chain_id = _chain and user_id = uid;
  if exists (select 1 from trade_chain_members where chain_id = _chain and status <> 'accepted') then
    perform notify(c.creator_id, 'chain', 'A participant accepted', 'Someone accepted ' || c.title || '.', '/chain/' || _chain::text);
    return 'forming';
  end if;
  perform 1 from listings where id in (select listing_id from trade_chain_legs where chain_id = _chain) for update;
  select count(*) into total from trade_chain_legs where chain_id = _chain;
  select count(*) into n from listings where id in (select listing_id from trade_chain_legs where chain_id = _chain) and status = 'active' and expires_at > now();
  if n <> total then
    update trade_chains set status = 'failed', status_reason = 'An item was no longer available when everyone had accepted', updated_at = now() where id = _chain;
    for r in select user_id from trade_chain_members where chain_id = _chain loop
      perform notify(r.user_id, 'chain', 'Trade chain could not start', 'An item in ' || c.title || ' is no longer available.', '/chain/' || _chain::text);
    end loop;
    return 'failed';
  end if;
  select (value #>> '{}')::numeric into fee from platform_settings where key = 'transaction_fee_percent';
  update trade_chains set status = 'active', updated_at = now() where id = _chain;
  for r in select id, listing_id, giver_id, receiver_id from trade_chain_legs where chain_id = _chain order by position loop
    insert into transactions (listing_id, party_a, party_b, agreed_cash, agreed_credits, fee_percent, chain_id)
      values (r.listing_id, r.receiver_id, r.giver_id, 0, 0, coalesce(fee, 0), _chain) returning id into tx;
    insert into transaction_items (transaction_id, listing_id, giver_id) values (tx, r.listing_id, r.giver_id);
    update trade_chain_legs set transaction_id = tx where id = r.id;
    update listings set status = 'reserved' where id = r.listing_id;
  end loop;
  for r in select user_id from trade_chain_members where chain_id = _chain loop
    perform notify(r.user_id, 'chain', 'Trade chain is underway', 'Everyone accepted ' || c.title || '. Confirm each exchange once it has happened.', '/chain/' || _chain::text);
  end loop;
  return 'active';
end $function$;

create or replace function public.cancel_chain(_chain uuid)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare uid uuid := auth.uid(); c public.trade_chains; r record;
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  select * into c from trade_chains where id = _chain for update;
  if not found or c.creator_id <> uid then raise exception 'Trade chain not found'; end if;
  if c.status <> 'forming' then raise exception 'Only a chain that has not started can be withdrawn. Cancel one of its exchanges instead'; end if;
  update trade_chains set status = 'cancelled', status_reason = 'Withdrawn by its creator', updated_at = now() where id = _chain;
  for r in select user_id from trade_chain_members where chain_id = _chain and user_id <> uid loop
    perform notify(r.user_id, 'chain', 'Trade chain withdrawn', c.title || ' was withdrawn by its creator.', '/chain/' || _chain::text);
  end loop;
end $function$;

create or replace function public.transactions_chain_sync()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare c public.trade_chains; r record;
begin
  if new.chain_id is null or new.status is not distinct from old.status then return new; end if;
  select * into c from trade_chains where id = new.chain_id for update;
  if not found or c.status <> 'active' then return new; end if;
  if new.status = 'cancelled' then
    update trade_chains set status = 'failed', status_reason = 'One of the exchanges was cancelled', updated_at = now() where id = c.id;
    for r in select id from transactions where chain_id = c.id and status = 'awaiting_confirmation' and id <> new.id loop
      update transactions set status = 'cancelled', cancel_reason = 'Another exchange in the trade chain was cancelled' where id = r.id;
      perform release_transaction_listings(r.id);
    end loop;
    for r in select user_id from trade_chain_members where chain_id = c.id loop
      perform notify(r.user_id, 'chain', 'Trade chain failed', 'An exchange in ' || c.title || ' was cancelled, so the remaining exchanges were cancelled too.', '/chain/' || c.id::text);
    end loop;
  elsif new.status = 'completed' then
    if not exists (select 1 from transactions where chain_id = c.id and status <> 'completed') then
      update trade_chains set status = 'completed', updated_at = now() where id = c.id;
      for r in select user_id from trade_chain_members where chain_id = c.id loop
        perform notify(r.user_id, 'chain', 'Trade chain completed', 'Every exchange in ' || c.title || ' has been confirmed by both sides.', '/chain/' || c.id::text);
      end loop;
    end if;
  end if;
  return new;
end $function$;
create trigger transactions_chain_sync_trg after update of status on public.transactions
  for each row execute function public.transactions_chain_sync();

revoke execute on function public.create_chain(text, text, jsonb), public.respond_chain(uuid, boolean), public.cancel_chain(uuid) from public, anon;
grant execute on function public.create_chain(text, text, jsonb), public.respond_chain(uuid, boolean), public.cancel_chain(uuid) to authenticated, service_role;
revoke execute on function public.transactions_chain_sync() from public, anon, authenticated;

-- 6. Completing a trade closes other open offers on the same items
create or replace function public.complete_transaction(_tx uuid, _actor uuid)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare t public.transactions; bal int; r record;
begin
  select * into t from transactions where id = _tx for update;
  if t.agreed_credits > 0 then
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
  for r in select o.id, o.from_user from offers o
    where o.status = 'pending' and (o.listing_id in (select listing_id from transaction_items where transaction_id = _tx)
      or exists (select 1 from offer_items oi where oi.offer_id = o.id and oi.listing_id in (select listing_id from transaction_items where transaction_id = _tx))) loop
    update offers set status = 'rejected', responded_at = now() where id = r.id;
    insert into offer_events (offer_id, actor_id, event) values (r.id, null, 'closed_item_traded');
    perform notify(r.from_user, 'offer', 'Offer closed', 'An item in one of your offers has been traded, so the offer was closed.', '/dashboard/offers');
  end loop;
  perform notify(t.party_a, 'transaction', 'Trade completed', 'Both sides confirmed. You can now leave a review.', '/trade/' || _tx::text);
  perform notify(t.party_b, 'transaction', 'Trade completed', 'Both sides confirmed. You can now leave a review.', '/trade/' || _tx::text);
end $function$;

-- 7. Message photos and live updates
alter table public.messages add column if not exists attachment_path text;
drop policy "Members send messages" on public.messages;
create policy "Members send messages" on public.messages for insert to authenticated with check (
  sender_id = (select auth.uid())
  and conversation_id in (select c.id from public.conversations c where c.user_a = (select auth.uid()) or c.user_b = (select auth.uid()))
  and (attachment_path is null or attachment_path like conversation_id::text || '/' || (select auth.uid())::text || '/%')
);
create policy "Conversation members read attachments" on storage.objects for select to authenticated using (
  bucket_id = 'message-attachments' and exists (select 1 from public.conversations c
    where c.id::text = (storage.foldername(name))[1] and (c.user_a = (select auth.uid()) or c.user_b = (select auth.uid())))
);
create policy "Conversation members add attachments" on storage.objects for insert to authenticated with check (
  bucket_id = 'message-attachments' and (storage.foldername(name))[2] = (select auth.uid())::text
  and exists (select 1 from public.conversations c
    where c.id::text = (storage.foldername(name))[1] and (c.user_a = (select auth.uid()) or c.user_b = (select auth.uid())))
);
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.notifications;

-- 8. Auction defaults: report, penalty decision, appeal
create table public.default_cases (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null unique references public.transactions(id),
  bidder_id uuid not null references public.profiles(id),
  reported_by uuid not null references public.profiles(id),
  agreed_value numeric not null,
  min_percent numeric not null,
  penalty_percent numeric,
  penalty_amount numeric,
  status text not null default 'reported' check (status in ('reported','penalty_set','waived','appealed','appeal_upheld','appeal_rejected')),
  details text check (char_length(details) <= 2000),
  admin_note text,
  appeal_text text check (char_length(appeal_text) <= 2000),
  appeal_note text,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  appealed_at timestamptz,
  appeal_decided_at timestamptz
);
create index default_cases_bidder_idx on public.default_cases (bidder_id);
create index default_cases_reporter_idx on public.default_cases (reported_by);
grant select on public.default_cases to authenticated;
grant all on public.default_cases to service_role;
alter table public.default_cases enable row level security;
create policy "Parties and admins read default cases" on public.default_cases for select to authenticated
  using (bidder_id = (select auth.uid()) or reported_by = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create or replace function public.report_bid_default(_tx uuid, _details text)
returns uuid language plpgsql security definer set search_path to 'public' as $function$
declare uid uuid := auth.uid(); t public.transactions; v numeric; pct numeric; cid uuid;
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  select * into t from transactions where id = _tx;
  if not found or t.party_b <> uid or t.bid_id is null then raise exception 'Only the seller of an auction trade can report a default'; end if;
  if t.status not in ('awaiting_confirmation', 'cancelled') or t.a_confirmed_at is not null then
    raise exception 'A default can be reported only when the winning bidder has not confirmed the trade';
  end if;
  if exists (select 1 from default_cases where transaction_id = _tx) then raise exception 'A default has already been reported on this trade'; end if;
  select total_value into v from bids where id = t.bid_id;
  select (value #>> '{}')::numeric into pct from platform_settings where key = 'default_penalty_min_percent';
  insert into default_cases (transaction_id, bidder_id, reported_by, agreed_value, min_percent, details)
    values (_tx, t.party_a, uid, coalesce(v, 0), coalesce(pct, 5), nullif(left(trim(coalesce(_details, '')), 2000), '')) returning id into cid;
  perform notify(t.party_a, 'dispute', 'A default was reported', 'The seller reported that you did not complete a winning bid. TradeNet will review it and you can appeal any penalty.', '/trade/' || _tx::text);
  return cid;
end $function$;

create or replace function public.appeal_default(_case uuid, _text text)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare uid uuid := auth.uid(); d public.default_cases;
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  select * into d from default_cases where id = _case for update;
  if not found or d.bidder_id <> uid then raise exception 'Case not found'; end if;
  if d.status <> 'penalty_set' then raise exception 'There is no penalty decision to appeal'; end if;
  if char_length(trim(coalesce(_text, ''))) < 10 then raise exception 'Explain your appeal in at least a sentence'; end if;
  update default_cases set status = 'appealed', appeal_text = left(trim(_text), 2000), appealed_at = now() where id = _case;
end $function$;

create or replace function public.admin_decide_default(_case uuid, _decision text, _percent numeric, _note text)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare uid uuid := require_admin(); d public.default_cases;
begin
  select * into d from default_cases where id = _case for update;
  if not found then raise exception 'Case not found'; end if;
  if d.status = 'reported' and _decision = 'penalty' then
    if _percent is null or _percent < d.min_percent or _percent > 100 then raise exception 'The penalty cannot be below the minimum of % percent', d.min_percent; end if;
    update default_cases set status = 'penalty_set', penalty_percent = _percent, penalty_amount = round(d.agreed_value * _percent / 100, 2),
      admin_note = _note, decided_at = now() where id = _case;
  elsif d.status = 'reported' and _decision = 'waive' then
    update default_cases set status = 'waived', admin_note = _note, decided_at = now() where id = _case;
  elsif d.status = 'appealed' and _decision = 'uphold_appeal' then
    update default_cases set status = 'appeal_upheld', appeal_note = _note, appeal_decided_at = now() where id = _case;
  elsif d.status = 'appealed' and _decision = 'reject_appeal' then
    update default_cases set status = 'appeal_rejected', appeal_note = _note, appeal_decided_at = now() where id = _case;
  else
    raise exception 'That decision is not available for this case';
  end if;
  insert into audit_logs (actor_id, action, target_type, target_id, details)
    values (uid, 'default_case_decided', 'default_case', _case::text, jsonb_build_object('decision', _decision, 'percent', _percent, 'note', _note));
  perform notify(d.bidder_id, 'dispute', 'Decision on a reported default', 'TradeNet recorded a decision on a default reported against you.', '/trade/' || d.transaction_id::text);
  perform notify(d.reported_by, 'dispute', 'Decision on a reported default', 'TradeNet recorded a decision on the default you reported.', '/trade/' || d.transaction_id::text);
end $function$;
revoke execute on function public.report_bid_default(uuid, text), public.appeal_default(uuid, text), public.admin_decide_default(uuid, text, numeric, text) from public, anon;
grant execute on function public.report_bid_default(uuid, text), public.appeal_default(uuid, text), public.admin_decide_default(uuid, text, numeric, text) to authenticated, service_role;

-- 9. Payments (inactive until a provider is connected)
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  transaction_id uuid references public.transactions(id),
  listing_id uuid references public.listings(id),
  purpose text not null check (purpose in ('listing_fee','transaction_fee','trade_cash','penalty')),
  amount numeric not null check (amount > 0),
  currency text not null default 'INR',
  provider text,
  provider_reference text,
  status text not null default 'initiated' check (status in ('initiated','pending','succeeded','failed','cancelled')),
  refund_status text not null default 'none' check (refund_status in ('none','requested','refunded','refund_failed')),
  receipt_number text unique,
  failure_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  confirmed_at timestamptz,
  unique (provider, provider_reference)
);
create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null,
  payment_id uuid references public.payments(id),
  event_type text,
  payload jsonb not null default '{}'::jsonb,
  received_at timestamptz not null default now(),
  unique (provider, event_id)
);
create index payments_user_idx on public.payments (user_id, created_at desc);
create index payments_transaction_idx on public.payments (transaction_id);
create index payments_listing_idx on public.payments (listing_id);
create index payment_events_payment_idx on public.payment_events (payment_id);
grant select on public.payments, public.payment_events to authenticated;
grant all on public.payments, public.payment_events to service_role;
alter table public.payments enable row level security;
alter table public.payment_events enable row level security;
create policy "Payer and admins read payments" on public.payments for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins read payment events" on public.payment_events for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- 10. Asset-backed loans connector (stays switched off)
create table public.lenders (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  min_asset_value numeric not null default 0,
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.loan_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  listing_id uuid not null references public.listings(id),
  lender_id uuid not null references public.lenders(id),
  requested_amount numeric not null check (requested_amount > 0),
  status text not null default 'submitted' check (status in ('submitted','under_review','documents_needed','valued','approved','declined','withdrawn')),
  lender_valuation numeric,
  documents_required text[] not null default '{}',
  decision_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index loan_applications_user_idx on public.loan_applications (user_id, created_at desc);
create index loan_applications_listing_idx on public.loan_applications (listing_id);
create index loan_applications_lender_idx on public.loan_applications (lender_id);
grant select on public.lenders, public.loan_applications to authenticated;
grant all on public.lenders, public.loan_applications to service_role;
alter table public.lenders enable row level security;
alter table public.loan_applications enable row level security;
create policy "Members read active lenders, admins all" on public.lenders for select to authenticated
  using (is_active or (select public.has_role((select auth.uid()), 'admin')));
create policy "Applicant and admins read loan applications" on public.loan_applications for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create or replace function public.submit_loan_application(_listing uuid, _lender uuid, _amount numeric)
returns uuid language plpgsql security definer set search_path to 'public' as $function$
declare uid uuid := auth.uid(); l public.listings; ld public.lenders; aid uuid;
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  if not coalesce((select value = 'true'::jsonb from platform_settings where key = 'loans_enabled'), false) then
    raise exception 'Asset-backed loans are not available yet';
  end if;
  select * into l from listings where id = _listing;
  if not found or l.owner_id <> uid then raise exception 'You can only submit your own asset'; end if;
  select * into ld from lenders where id = _lender and is_active;
  if not found then raise exception 'Lender not found'; end if;
  if l.suggested_value < ld.min_asset_value then raise exception 'This asset is below the lender''s minimum value'; end if;
  if _amount is null or _amount <= 0 then raise exception 'Enter the amount you are asking for'; end if;
  insert into loan_applications (user_id, listing_id, lender_id, requested_amount) values (uid, _listing, _lender, _amount) returning id into aid;
  return aid;
end $function$;
revoke execute on function public.submit_loan_application(uuid, uuid, numeric) from public, anon;
grant execute on function public.submit_loan_application(uuid, uuid, numeric) to authenticated, service_role;