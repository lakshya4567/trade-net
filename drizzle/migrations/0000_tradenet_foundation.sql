
create type public.app_role as enum ('admin','moderator','user');
create type public.account_type as enum ('individual','business','organisation');
create type public.listing_kind as enum ('standard','auction');
create type public.listing_status as enum ('draft','active','paused','reserved','traded','expired','removed');
create type public.item_condition as enum ('new','like_new','good','fair','for_parts');
create type public.offer_status as enum ('pending','countered','accepted','rejected','withdrawn');
create type public.transaction_status as enum ('awaiting_confirmation','completed','cancelled','disputed');

-- ============ PEOPLE ============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'TradeNet member',
  account_type public.account_type not null default 'individual',
  avatar_path text,
  city text,
  state text,
  bio text,
  is_verified boolean not null default false,
  rating_avg numeric(3,2) not null default 0,
  rating_count integer not null default 0,
  completed_trades integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.profiles to anon, authenticated;
grant update (display_name, account_type, avatar_path, city, state, bio) on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Profiles are public" on public.profiles for select to anon, authenticated using (true);
create policy "Users update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create table public.profile_private (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  phone text,
  show_location boolean not null default true,
  allow_messages boolean not null default true,
  notify_prefs jsonb not null default '{"offers":true,"auctions":true,"messages":true,"listings":true,"transactions":true}'::jsonb,
  updated_at timestamptz not null default now()
);
grant select, update on public.profile_private to authenticated;
grant all on public.profile_private to service_role;
alter table public.profile_private enable row level security;
create policy "Own private profile read" on public.profile_private for select to authenticated using (user_id = (select auth.uid()));
create policy "Own private profile update" on public.profile_private for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read own roles" on public.user_roles for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  name text not null,
  business_type text,
  registration_number text,
  website text,
  description text,
  is_verified boolean not null default false,
  created_at timestamptz not null default now()
);
grant select on public.businesses to anon, authenticated;
grant insert (owner_id, name, business_type, registration_number, website, description) on public.businesses to authenticated;
grant update (name, business_type, registration_number, website, description) on public.businesses to authenticated;
grant all on public.businesses to service_role;
alter table public.businesses enable row level security;
create policy "Businesses are public" on public.businesses for select to anon, authenticated using (true);
create policy "Owner creates business" on public.businesses for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "Owner updates business" on public.businesses for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- ============ SETTINGS & AUDIT ============
create table public.platform_settings (
  key text primary key,
  value jsonb not null,
  description text not null default '',
  updated_by uuid,
  updated_at timestamptz not null default now()
);
grant select on public.platform_settings to anon, authenticated;
grant all on public.platform_settings to service_role;
alter table public.platform_settings enable row level security;
create policy "Settings are public" on public.platform_settings for select to anon, authenticated using (true);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
grant select on public.audit_logs to authenticated;
grant all on public.audit_logs to service_role;
alter table public.audit_logs enable row level security;
create policy "Admins read audit logs" on public.audit_logs for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- ============ MARKETPLACE ============
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories(id) on delete cascade,
  name text not null,
  slug text not null unique,
  sort_order integer not null default 0,
  listing_fee numeric(12,2) not null default 0,
  is_active boolean not null default true
);
create index categories_parent_idx on public.categories (parent_id);
grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;
grant all on public.categories to service_role;
alter table public.categories enable row level security;
create policy "Categories are public" on public.categories for select to anon, authenticated using (true);
create policy "Admins add categories" on public.categories for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins edit categories" on public.categories for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete categories" on public.categories for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete cascade,
  is_demo boolean not null default false,
  kind public.listing_kind not null default 'standard',
  title text not null check (char_length(title) between 3 and 120),
  description text not null default '' check (char_length(description) <= 5000),
  category_id uuid references public.categories(id) on delete set null,
  subcategory_id uuid references public.categories(id) on delete set null,
  brand text,
  model text,
  condition public.item_condition not null default 'good',
  specifications jsonb not null default '[]'::jsonb,
  quantity integer not null default 1 check (quantity >= 1),
  suggested_value numeric(14,2) not null default 0 check (suggested_value >= 0),
  ai_estimate_low numeric(14,2),
  ai_estimate_high numeric(14,2),
  city text,
  state text,
  accepts_exchange boolean not null default true,
  accepts_exchange_cash boolean not null default true,
  accepts_cash boolean not null default true,
  accepts_credits boolean not null default false,
  preferred_items text,
  cash_adjustment text not null default 'either' check (cash_adjustment in ('either','will_add','wants_cash','none')),
  status public.listing_status not null default 'active',
  expires_at timestamptz not null default (now() + interval '30 days'),
  auction_start_value numeric(14,2),
  auction_ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (is_demo or owner_id is not null)
);
create index listings_owner_idx on public.listings (owner_id, created_at desc);
create index listings_browse_idx on public.listings (status, expires_at, created_at desc);
create index listings_category_idx on public.listings (category_id);
create index listings_subcategory_idx on public.listings (subcategory_id);
grant select on public.listings to anon, authenticated;
grant insert, update on public.listings to authenticated;
grant all on public.listings to service_role;
alter table public.listings enable row level security;
create policy "Public sees live listings" on public.listings for select to anon
  using (status in ('active','reserved','traded'));
create policy "Members see live and own listings" on public.listings for select to authenticated
  using (status in ('active','reserved','traded') or owner_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Owners create listings" on public.listings for insert to authenticated
  with check (owner_id = (select auth.uid()) and is_demo = false and status in ('draft','active','paused'));
create policy "Owners edit listings" on public.listings for update to authenticated
  using (owner_id = (select auth.uid()) and status in ('draft','active','paused','expired'))
  with check (owner_id = (select auth.uid()) and is_demo = false and status in ('draft','active','paused','removed'));

create or replace function public.listings_validate() returns trigger
language plpgsql security definer set search_path = public as $$
declare max_days int; max_auction int;
begin
  select (value #>> '{}')::int into max_days from platform_settings where key = 'max_listing_days';
  select (value #>> '{}')::int into max_auction from platform_settings where key = 'max_auction_days';
  max_days := coalesce(max_days, 60); max_auction := coalesce(max_auction, 14);
  if new.kind = 'standard' and not (new.accepts_exchange or new.accepts_exchange_cash or new.accepts_cash or new.accepts_credits) then
    raise exception 'Choose at least one trading method';
  end if;
  if tg_op = 'UPDATE' then
    if new.kind <> old.kind or new.owner_id is distinct from old.owner_id then
      raise exception 'Listing type and owner cannot be changed';
    end if;
    if old.kind = 'auction' and new.auction_ends_at is distinct from old.auction_ends_at and new.auction_ends_at > old.auction_ends_at then
      raise exception 'An auction cannot be extended';
    end if;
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
end $$;
create trigger listings_validate_trg before insert or update on public.listings
  for each row execute function public.listings_validate();

create table public.listing_images (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  path text,
  url text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  check (path is not null or url is not null)
);
create index listing_images_listing_idx on public.listing_images (listing_id, sort_order);
grant select on public.listing_images to anon, authenticated;
grant insert, delete on public.listing_images to authenticated;
grant all on public.listing_images to service_role;
alter table public.listing_images enable row level security;
create policy "Images follow listing visibility" on public.listing_images for select to anon, authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id));
create policy "Owners add images" on public.listing_images for insert to authenticated
  with check (url is null and path like ((select auth.uid())::text || '/%')
    and exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = (select auth.uid())));
create policy "Owners remove images" on public.listing_images for delete to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = (select auth.uid())));

create table public.saved_listings (
  user_id uuid not null default auth.uid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);
create index saved_listings_listing_idx on public.saved_listings (listing_id);
grant select, insert, delete on public.saved_listings to authenticated;
grant all on public.saved_listings to service_role;
alter table public.saved_listings enable row level security;
create policy "Own saved read" on public.saved_listings for select to authenticated using (user_id = (select auth.uid()));
create policy "Own saved add" on public.saved_listings for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Own saved remove" on public.saved_listings for delete to authenticated using (user_id = (select auth.uid()));

create table public.want_list_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  title text not null check (char_length(title) between 2 and 120),
  category_id uuid references public.categories(id) on delete set null,
  notes text,
  max_value numeric(14,2),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index want_list_user_idx on public.want_list_items (user_id, created_at desc);
create index want_list_category_idx on public.want_list_items (category_id);
grant select, insert, update, delete on public.want_list_items to authenticated;
grant all on public.want_list_items to service_role;
alter table public.want_list_items enable row level security;
create policy "Members read want lists" on public.want_list_items for select to authenticated using (true);
create policy "Own wants add" on public.want_list_items for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Own wants edit" on public.want_list_items for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own wants remove" on public.want_list_items for delete to authenticated using (user_id = (select auth.uid()));

-- ============ OFFERS ============
create table public.offers (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  buyer_id uuid not null,
  seller_id uuid not null,
  from_user uuid not null,
  to_user uuid not null,
  parent_offer_id uuid references public.offers(id) on delete set null,
  status public.offer_status not null default 'pending',
  cash_amount numeric(14,2) not null default 0,
  credits_amount integer not null default 0 check (credits_amount >= 0),
  message text check (char_length(message) <= 2000),
  created_at timestamptz not null default now(),
  responded_at timestamptz
);
create index offers_listing_idx on public.offers (listing_id);
create index offers_from_idx on public.offers (from_user, created_at desc);
create index offers_to_idx on public.offers (to_user, created_at desc);
create index offers_parent_idx on public.offers (parent_offer_id);
grant select on public.offers to authenticated;
grant all on public.offers to service_role;
alter table public.offers enable row level security;
create policy "Parties read offers" on public.offers for select to authenticated
  using (from_user = (select auth.uid()) or to_user = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create table public.offer_items (
  offer_id uuid not null references public.offers(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  side text not null check (side in ('offered','requested')),
  primary key (offer_id, listing_id)
);
create index offer_items_listing_idx on public.offer_items (listing_id);
grant select on public.offer_items to authenticated;
grant all on public.offer_items to service_role;
alter table public.offer_items enable row level security;
create policy "Parties read offer items" on public.offer_items for select to authenticated
  using (exists (select 1 from public.offers o where o.id = offer_id));

create table public.offer_events (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.offers(id) on delete cascade,
  actor_id uuid,
  event text not null,
  created_at timestamptz not null default now()
);
create index offer_events_offer_idx on public.offer_events (offer_id, created_at);
grant select on public.offer_events to authenticated;
grant all on public.offer_events to service_role;
alter table public.offer_events enable row level security;
create policy "Parties read offer history" on public.offer_events for select to authenticated
  using (exists (select 1 from public.offers o where o.id = offer_id));

-- ============ AUCTION BIDS ============
create table public.bids (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  bidder_id uuid not null references public.profiles(id) on delete cascade,
  cash_amount numeric(14,2) not null default 0 check (cash_amount >= 0),
  items_value numeric(14,2) not null default 0 check (items_value >= 0),
  total_value numeric(14,2) generated always as (cash_amount + items_value) stored,
  message text check (char_length(message) <= 1000),
  status text not null default 'active' check (status in ('active','superseded','won','not_selected')),
  created_at timestamptz not null default now()
);
create index bids_listing_idx on public.bids (listing_id, created_at desc);
create index bids_bidder_idx on public.bids (bidder_id, created_at desc);
grant select on public.bids to anon, authenticated;
grant all on public.bids to service_role;
alter table public.bids enable row level security;
create policy "Bids are public" on public.bids for select to anon, authenticated using (true);

create table public.bid_items (
  bid_id uuid not null references public.bids(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  primary key (bid_id, listing_id)
);
create index bid_items_listing_idx on public.bid_items (listing_id);
grant select on public.bid_items to anon, authenticated;
grant all on public.bid_items to service_role;
alter table public.bid_items enable row level security;
create policy "Bid items are public" on public.bid_items for select to anon, authenticated using (true);

-- ============ TRANSACTIONS ============
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid references public.offers(id) on delete set null,
  bid_id uuid references public.bids(id) on delete set null,
  listing_id uuid not null references public.listings(id) on delete cascade,
  party_a uuid not null,
  party_b uuid not null,
  agreed_cash numeric(14,2) not null default 0,
  agreed_credits integer not null default 0,
  fee_percent numeric(6,3) not null default 0,
  status public.transaction_status not null default 'awaiting_confirmation',
  payment_status text not null default 'not_configured',
  a_confirmed_at timestamptz,
  b_confirmed_at timestamptz,
  cancelled_by uuid,
  cancel_reason text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index transactions_a_idx on public.transactions (party_a, created_at desc);
create index transactions_b_idx on public.transactions (party_b, created_at desc);
create index transactions_listing_idx on public.transactions (listing_id);
create index transactions_offer_idx on public.transactions (offer_id);
create index transactions_bid_idx on public.transactions (bid_id);
grant select on public.transactions to authenticated;
grant all on public.transactions to service_role;
alter table public.transactions enable row level security;
create policy "Parties read transactions" on public.transactions for select to authenticated
  using (party_a = (select auth.uid()) or party_b = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create table public.transaction_items (
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  giver_id uuid not null,
  primary key (transaction_id, listing_id)
);
create index transaction_items_listing_idx on public.transaction_items (listing_id);
grant select on public.transaction_items to authenticated;
grant all on public.transaction_items to service_role;
alter table public.transaction_items enable row level security;
create policy "Parties read transaction items" on public.transaction_items for select to authenticated
  using (exists (select 1 from public.transactions t where t.id = transaction_id));

-- ============ TRADE CREDITS ============
create table public.credit_accounts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  balance integer not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);
grant select on public.credit_accounts to authenticated;
grant all on public.credit_accounts to service_role;
alter table public.credit_accounts enable row level security;
create policy "Own credit balance" on public.credit_accounts for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create table public.credit_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  delta integer not null,
  balance_after integer not null,
  reason text not null,
  ref_type text,
  ref_id uuid,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index credit_ledger_user_idx on public.credit_ledger (user_id, created_at desc);
grant select on public.credit_ledger to authenticated;
grant all on public.credit_ledger to service_role;
alter table public.credit_ledger enable row level security;
create policy "Own credit ledger" on public.credit_ledger for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

-- ============ MESSAGES & NOTIFICATIONS ============
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references public.listings(id) on delete set null,
  user_a uuid not null,
  user_b uuid not null,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index conversations_a_idx on public.conversations (user_a, last_message_at desc);
create index conversations_b_idx on public.conversations (user_b, last_message_at desc);
create index conversations_listing_idx on public.conversations (listing_id);
grant select on public.conversations to authenticated;
grant all on public.conversations to service_role;
alter table public.conversations enable row level security;
create policy "Members read conversations" on public.conversations for select to authenticated
  using (user_a = (select auth.uid()) or user_b = (select auth.uid()));

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null default auth.uid(),
  body text not null check (char_length(body) between 1 and 4000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);
grant select, insert on public.messages to authenticated;
grant all on public.messages to service_role;
alter table public.messages enable row level security;
create policy "Members read messages" on public.messages for select to authenticated
  using (exists (select 1 from public.conversations c where c.id = conversation_id));
create policy "Members send messages" on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and exists (select 1 from public.conversations c where c.id = conversation_id));

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  type text not null,
  title text not null,
  body text not null default '',
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "Own notifications read" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "Own notifications update" on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own notifications delete" on public.notifications for delete to authenticated using (user_id = (select auth.uid()));

-- ============ TRUST ============
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  reviewer_id uuid not null default auth.uid(),
  reviewee_id uuid not null references public.profiles(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 2000),
  created_at timestamptz not null default now(),
  unique (transaction_id, reviewer_id)
);
create index reviews_reviewee_idx on public.reviews (reviewee_id, created_at desc);
grant select on public.reviews to anon, authenticated;
grant insert on public.reviews to authenticated;
grant all on public.reviews to service_role;
alter table public.reviews enable row level security;
create policy "Reviews are public" on public.reviews for select to anon, authenticated using (true);
create policy "Trade partners review" on public.reviews for insert to authenticated
  with check (reviewer_id = (select auth.uid()) and exists (
    select 1 from public.transactions t where t.id = transaction_id and t.status = 'completed'
      and ((t.party_a = (select auth.uid()) and t.party_b = reviewee_id) or (t.party_b = (select auth.uid()) and t.party_a = reviewee_id))));

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid(),
  target_type text not null check (target_type in ('listing','user')),
  target_id uuid not null,
  reason text not null,
  details text check (char_length(details) <= 2000),
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  admin_note text,
  created_at timestamptz not null default now()
);
create index reports_reporter_idx on public.reports (reporter_id, created_at desc);
create index reports_status_idx on public.reports (status, created_at desc);
grant select on public.reports to authenticated;
grant insert (reporter_id, target_type, target_id, reason, details) on public.reports to authenticated;
grant all on public.reports to service_role;
alter table public.reports enable row level security;
create policy "Reporter and admins read reports" on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Members file reports" on public.reports for insert to authenticated with check (reporter_id = (select auth.uid()));

create table public.disputes (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  opened_by uuid not null default auth.uid(),
  reason text not null,
  details text check (char_length(details) <= 4000),
  status text not null default 'open' check (status in ('open','investigating','resolved','closed')),
  resolution text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index disputes_transaction_idx on public.disputes (transaction_id);
create index disputes_opened_idx on public.disputes (opened_by, created_at desc);
grant select on public.disputes to authenticated;
grant insert (transaction_id, opened_by, reason, details) on public.disputes to authenticated;
grant all on public.disputes to service_role;
alter table public.disputes enable row level security;
create policy "Parties and admins read disputes" on public.disputes for select to authenticated
  using (exists (select 1 from public.transactions t where t.id = transaction_id));
create policy "Parties open disputes" on public.disputes for insert to authenticated
  with check (opened_by = (select auth.uid()) and exists (
    select 1 from public.transactions t where t.id = transaction_id
      and (t.party_a = (select auth.uid()) or t.party_b = (select auth.uid()))
      and t.status in ('awaiting_confirmation','completed')));

create table public.verification_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  kind text not null check (kind in ('phone','identity','business')),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  note text check (char_length(note) <= 2000),
  admin_note text,
  reviewed_by uuid,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create index verification_user_idx on public.verification_records (user_id, created_at desc);
create index verification_status_idx on public.verification_records (status, created_at desc);
grant select on public.verification_records to authenticated;
grant insert (user_id, kind, note) on public.verification_records to authenticated;
grant all on public.verification_records to service_role;
alter table public.verification_records enable row level security;
create policy "Owner and admins read verification" on public.verification_records for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Members request verification" on public.verification_records for insert to authenticated with check (user_id = (select auth.uid()));

create table public.shipments (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  from_user uuid not null,
  to_user uuid not null,
  provider text,
  status text not null default 'not_booked',
  tracking_number text,
  provider_response jsonb,
  created_at timestamptz not null default now()
);
create index shipments_transaction_idx on public.shipments (transaction_id);
grant select on public.shipments to authenticated;
grant all on public.shipments to service_role;
alter table public.shipments enable row level security;
create policy "Parties read shipments" on public.shipments for select to authenticated
  using (exists (select 1 from public.transactions t where t.id = transaction_id));

-- ============ INTERNAL HELPERS ============
create or replace function public.notify(_user uuid, _type text, _title text, _body text, _link text)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, type, title, body, link) values (_user, _type, _title, coalesce(_body,''), _link)
$$;
revoke execute on function public.notify(uuid, text, text, text, text) from public, anon, authenticated;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare nm text; at public.account_type;
begin
  nm := coalesce(nullif(new.raw_user_meta_data->>'display_name',''), nullif(new.raw_user_meta_data->>'full_name',''),
                 nullif(new.raw_user_meta_data->>'name',''), split_part(coalesce(new.email,'member'), '@', 1));
  begin
    at := (new.raw_user_meta_data->>'account_type')::public.account_type;
  exception when others then at := 'individual';
  end;
  insert into public.profiles (id, display_name, account_type) values (new.id, left(nm, 80), coalesce(at, 'individual')) on conflict (id) do nothing;
  insert into public.profile_private (user_id) values (new.id) on conflict (user_id) do nothing;
  insert into public.credit_accounts (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.messages_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare c public.conversations; other uuid; lnk text;
begin
  select * into c from conversations where id = new.conversation_id;
  update conversations set last_message_at = new.created_at where id = c.id;
  other := case when c.user_a = new.sender_id then c.user_b else c.user_a end;
  lnk := '/dashboard/messages?c=' || c.id::text;
  if not exists (select 1 from notifications where user_id = other and link = lnk and read_at is null) then
    perform notify(other, 'message', 'New message', left(new.body, 140), lnk);
  end if;
  return new;
end $$;
revoke execute on function public.messages_after_insert() from public, anon, authenticated;
create trigger messages_after_insert_trg after insert on public.messages
  for each row execute function public.messages_after_insert();

create or replace function public.reviews_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update profiles p set
    rating_count = (select count(*) from reviews r where r.reviewee_id = new.reviewee_id),
    rating_avg = (select coalesce(round(avg(r.rating)::numeric, 2), 0) from reviews r where r.reviewee_id = new.reviewee_id)
  where p.id = new.reviewee_id;
  perform notify(new.reviewee_id, 'review', 'You received a review', new.rating::text || ' out of 5', '/u/' || new.reviewee_id::text);
  return new;
end $$;
revoke execute on function public.reviews_after_insert() from public, anon, authenticated;
create trigger reviews_after_insert_trg after insert on public.reviews
  for each row execute function public.reviews_after_insert();

create or replace function public.disputes_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare t public.transactions;
begin
  select * into t from transactions where id = new.transaction_id;
  update transactions set status = 'disputed' where id = t.id;
  perform notify(case when t.party_a = new.opened_by then t.party_b else t.party_a end, 'dispute',
    'A dispute was opened', 'The other party opened a dispute on one of your trades. TradeNet will review it.', '/trade/' || t.id::text);
  return new;
end $$;
revoke execute on function public.disputes_after_insert() from public, anon, authenticated;
create trigger disputes_after_insert_trg after insert on public.disputes
  for each row execute function public.disputes_after_insert();

-- ============ OFFER WORKFLOW ============
create or replace function public.create_offer(_listing uuid, _offered uuid[], _requested uuid[], _cash numeric, _credits integer, _message text, _parent uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); l public.listings; p public.offers; buyer uuid; seller uuid; recipient uuid; oid uuid;
  has_items boolean; n int;
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  _offered := coalesce(_offered, '{}'); _requested := coalesce(_requested, '{}');
  _cash := coalesce(_cash, 0); _credits := coalesce(_credits, 0);
  if _credits < 0 then raise exception 'Trade Credits cannot be negative'; end if;
  select * into l from listings where id = _listing;
  if not found or l.is_demo or l.status <> 'active' or l.expires_at <= now() then
    raise exception 'This listing is not open to offers';
  end if;
  if l.kind = 'auction' then raise exception 'This is an auction. Place a bid instead'; end if;
  seller := l.owner_id;
  if _parent is null then
    if seller = uid then raise exception 'You cannot make an offer on your own listing'; end if;
    buyer := uid; recipient := seller;
  else
    select * into p from offers where id = _parent for update;
    if not found or p.listing_id <> _listing or p.to_user <> uid or p.status <> 'pending' then
      raise exception 'This offer can no longer be countered';
    end if;
    buyer := p.buyer_id; recipient := p.from_user;
  end if;
  if _listing = any(_offered) or _listing = any(_requested) then raise exception 'The listing itself is already part of the offer'; end if;
  has_items := cardinality(_offered) > 0;
  if not has_items and _cash = 0 and _credits = 0 then raise exception 'Add an item, cash or Trade Credits to your offer'; end if;
  if not has_items and _cash < 0 then raise exception 'Cash can only be requested when items are offered'; end if;
  if has_items then
    select count(*) into n from listings where id = any(_offered) and owner_id = buyer and status = 'active' and kind = 'standard' and expires_at > now();
    if n <> cardinality(_offered) then raise exception 'Offered items must be active listings owned by the person making the exchange'; end if;
  end if;
  if cardinality(_requested) > 0 then
    select count(*) into n from listings where id = any(_requested) and owner_id = seller and status = 'active' and kind = 'standard' and expires_at > now();
    if n <> cardinality(_requested) then raise exception 'Requested items must be active listings from the same owner'; end if;
  end if;
  if _parent is null then
    if has_items and _cash <> 0 and not l.accepts_exchange_cash then raise exception 'This owner does not accept exchange plus cash'; end if;
    if has_items and _cash = 0 and _credits = 0 and not l.accepts_exchange then raise exception 'This owner does not accept direct exchanges'; end if;
    if not has_items and _cash > 0 and not l.accepts_cash then raise exception 'This owner does not accept cash offers'; end if;
    if _credits > 0 and not l.accepts_credits then raise exception 'This owner does not accept Trade Credits'; end if;
  end if;
  if _credits > 0 and coalesce((select balance from credit_accounts where user_id = buyer), 0) < _credits then
    raise exception 'Not enough Trade Credits for this offer';
  end if;
  insert into offers (listing_id, buyer_id, seller_id, from_user, to_user, parent_offer_id, cash_amount, credits_amount, message)
    values (_listing, buyer, seller, uid, recipient, _parent, _cash, _credits, nullif(trim(coalesce(_message,'')), ''))
    returning id into oid;
  insert into offer_items (offer_id, listing_id, side) select oid, x, 'offered' from unnest(_offered) x group by x;
  insert into offer_items (offer_id, listing_id, side) select oid, x, 'requested' from unnest(_requested) x group by x on conflict do nothing;
  if _parent is null then
    insert into offer_events (offer_id, actor_id, event) values (oid, uid, 'created');
    perform notify(recipient, 'offer', 'New offer on ' || l.title, 'Someone made you an offer. Review the terms and respond.', '/dashboard/offers');
  else
    update offers set status = 'countered', responded_at = now() where id = _parent;
    insert into offer_events (offer_id, actor_id, event) values (_parent, uid, 'countered');
    insert into offer_events (offer_id, actor_id, event) values (oid, uid, 'created_as_counter');
    perform notify(recipient, 'offer', 'Counteroffer on ' || l.title, 'You received a counteroffer. Review the new terms.', '/dashboard/offers');
  end if;
  return oid;
end $$;
revoke execute on function public.create_offer(uuid, uuid[], uuid[], numeric, integer, text, uuid) from public, anon;
grant execute on function public.create_offer(uuid, uuid[], uuid[], numeric, integer, text, uuid) to authenticated;

create or replace function public.respond_offer(_offer uuid, _action text)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o public.offers; ids uuid[]; tx uuid; n int; fee numeric; ttl text;
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  select * into o from offers where id = _offer for update;
  if not found then raise exception 'Offer not found'; end if;
  if o.status <> 'pending' then raise exception 'This offer is no longer open'; end if;
  select title into ttl from listings where id = o.listing_id;
  if _action = 'withdraw' then
    if o.from_user <> uid then raise exception 'Only the sender can withdraw this offer'; end if;
    update offers set status = 'withdrawn', responded_at = now() where id = _offer;
    insert into offer_events (offer_id, actor_id, event) values (_offer, uid, 'withdrawn');
    perform notify(o.to_user, 'offer', 'Offer withdrawn', 'An offer on ' || ttl || ' was withdrawn.', '/dashboard/offers');
    return null;
  elsif _action = 'reject' then
    if o.to_user <> uid then raise exception 'Only the recipient can reject this offer'; end if;
    update offers set status = 'rejected', responded_at = now() where id = _offer;
    insert into offer_events (offer_id, actor_id, event) values (_offer, uid, 'rejected');
    perform notify(o.from_user, 'offer', 'Offer rejected', 'Your offer on ' || ttl || ' was rejected.', '/dashboard/offers');
    return null;
  elsif _action = 'accept' then
    if o.to_user <> uid then raise exception 'Only the recipient can accept this offer'; end if;
    select coalesce(array_agg(listing_id), '{}') into ids from offer_items where offer_id = _offer;
    ids := array_append(ids, o.listing_id);
    perform 1 from listings where id = any(ids) for update;
    select count(*) into n from listings where id = any(ids) and status = 'active' and expires_at > now();
    if n <> cardinality(ids) then raise exception 'One or more items in this offer are no longer available'; end if;
    if o.credits_amount > 0 and coalesce((select balance from credit_accounts where user_id = o.buyer_id), 0) < o.credits_amount then
      raise exception 'The buyer no longer has enough Trade Credits';
    end if;
    select (value #>> '{}')::numeric into fee from platform_settings where key = 'transaction_fee_percent';
    insert into transactions (offer_id, listing_id, party_a, party_b, agreed_cash, agreed_credits, fee_percent)
      values (_offer, o.listing_id, o.buyer_id, o.seller_id, o.cash_amount, o.credits_amount, coalesce(fee, 0)) returning id into tx;
    insert into transaction_items (transaction_id, listing_id, giver_id) select tx, l.id, l.owner_id from listings l where l.id = any(ids);
    update listings set status = 'reserved' where id = any(ids);
    update offers set status = 'accepted', responded_at = now() where id = _offer;
    insert into offer_events (offer_id, actor_id, event) values (_offer, uid, 'accepted');
    perform notify(o.from_user, 'transaction', 'Offer accepted', 'Your offer on ' || ttl || ' was accepted. Confirm the trade once the exchange is done.', '/trade/' || tx::text);
    return tx;
  else
    raise exception 'Unknown action';
  end if;
end $$;
revoke execute on function public.respond_offer(uuid, text) from public, anon;
grant execute on function public.respond_offer(uuid, text) to authenticated;

create or replace function public.release_transaction_listings(_tx uuid) returns void
language sql security definer set search_path = public as $$
  update public.listings set status = 'active'
  where status = 'reserved' and id in (select listing_id from public.transaction_items where transaction_id = _tx)
$$;
revoke execute on function public.release_transaction_listings(uuid) from public, anon, authenticated;

create or replace function public.complete_transaction(_tx uuid, _actor uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t public.transactions; bal int;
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
  perform notify(t.party_a, 'transaction', 'Trade completed', 'Both sides confirmed. You can now leave a review.', '/trade/' || _tx::text);
  perform notify(t.party_b, 'transaction', 'Trade completed', 'Both sides confirmed. You can now leave a review.', '/trade/' || _tx::text);
end $$;
revoke execute on function public.complete_transaction(uuid, uuid) from public, anon, authenticated;

create or replace function public.confirm_transaction(_tx uuid)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); t public.transactions;
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  select * into t from transactions where id = _tx for update;
  if not found or uid not in (t.party_a, t.party_b) then raise exception 'Trade not found'; end if;
  if t.status <> 'awaiting_confirmation' then raise exception 'This trade can no longer be confirmed'; end if;
  if uid = t.party_a then
    if t.a_confirmed_at is not null then raise exception 'You have already confirmed'; end if;
    update transactions set a_confirmed_at = now() where id = _tx;
    t.a_confirmed_at := now();
  else
    if t.b_confirmed_at is not null then raise exception 'You have already confirmed'; end if;
    update transactions set b_confirmed_at = now() where id = _tx;
    t.b_confirmed_at := now();
  end if;
  if t.a_confirmed_at is not null and t.b_confirmed_at is not null then
    perform complete_transaction(_tx, uid);
    return 'completed';
  end if;
  perform notify(case when uid = t.party_a then t.party_b else t.party_a end, 'transaction', 'Your trade partner confirmed',
    'Confirm on your side once you have received what was agreed.', '/trade/' || _tx::text);
  return 'awaiting_confirmation';
end $$;
revoke execute on function public.confirm_transaction(uuid) from public, anon;
grant execute on function public.confirm_transaction(uuid) to authenticated;

create or replace function public.cancel_transaction(_tx uuid, _reason text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); t public.transactions;
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  select * into t from transactions where id = _tx for update;
  if not found or uid not in (t.party_a, t.party_b) then raise exception 'Trade not found'; end if;
  if t.status <> 'awaiting_confirmation' then raise exception 'This trade can no longer be cancelled'; end if;
  update transactions set status = 'cancelled', cancelled_by = uid, cancel_reason = left(coalesce(_reason,''), 1000) where id = _tx;
  perform release_transaction_listings(_tx);
  perform notify(case when uid = t.party_a then t.party_b else t.party_a end, 'transaction', 'Trade cancelled',
    'Your trade partner cancelled the trade.', '/trade/' || _tx::text);
end $$;
revoke execute on function public.cancel_transaction(uuid, text) from public, anon;
grant execute on function public.cancel_transaction(uuid, text) to authenticated;

-- ============ AUCTION WORKFLOW ============
create or replace function public.place_bid(_listing uuid, _cash numeric, _items uuid[], _items_value numeric, _message text)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); l public.listings; prev public.bids; total numeric; bid uuid; n int;
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  _items := coalesce(_items, '{}'); _cash := coalesce(_cash, 0);
  _items_value := case when cardinality(_items) > 0 then coalesce(_items_value, 0) else 0 end;
  if _cash < 0 or _items_value < 0 then raise exception 'Amounts cannot be negative'; end if;
  select * into l from listings where id = _listing for update;
  if not found or l.is_demo or l.kind <> 'auction' or l.status <> 'active' or l.auction_ends_at <= now() then
    raise exception 'This auction is not open for bids';
  end if;
  if l.owner_id = uid then raise exception 'You cannot bid on your own auction'; end if;
  if cardinality(_items) > 0 then
    select count(*) into n from listings where id = any(_items) and owner_id = uid and status = 'active' and kind = 'standard' and expires_at > now();
    if n <> cardinality(_items) then raise exception 'Bid items must be your own active listings'; end if;
  end if;
  total := _cash + _items_value;
  if total <= 0 then raise exception 'Add cash or items to your bid'; end if;
  if total < coalesce(l.auction_start_value, 0) then raise exception 'Your bid is below the starting value'; end if;
  select * into prev from bids where listing_id = _listing and bidder_id = uid and status = 'active';
  if found then
    if total <= prev.total_value then raise exception 'A bid cannot be withdrawn or reduced. You can only improve it'; end if;
    update bids set status = 'superseded' where id = prev.id;
  end if;
  insert into bids (listing_id, bidder_id, cash_amount, items_value, message)
    values (_listing, uid, _cash, _items_value, nullif(trim(coalesce(_message,'')), '')) returning id into bid;
  insert into bid_items (bid_id, listing_id) select bid, x from unnest(_items) x group by x;
  perform notify(l.owner_id, 'auction', 'New bid on ' || l.title, 'A new bid was placed on your auction.', '/listing/' || _listing::text);
  return bid;
end $$;
revoke execute on function public.place_bid(uuid, numeric, uuid[], numeric, text) from public, anon;
grant execute on function public.place_bid(uuid, numeric, uuid[], numeric, text) to authenticated;

create or replace function public.end_auction(_listing uuid, _winning_bid uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); l public.listings; b public.bids; ids uuid[]; tx uuid; n int; fee numeric; r record;
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  select * into l from listings where id = _listing for update;
  if not found or l.owner_id <> uid or l.kind <> 'auction' then raise exception 'Auction not found'; end if;
  if l.status <> 'active' then raise exception 'This auction has already ended'; end if;
  if _winning_bid is null then
    for r in select bidder_id from bids where listing_id = _listing and status = 'active' loop
      perform notify(r.bidder_id, 'auction', 'Auction ended', 'The seller ended ' || l.title || ' without choosing an offer.', '/listing/' || _listing::text);
    end loop;
    update bids set status = 'not_selected' where listing_id = _listing and status = 'active';
    update listings set status = 'expired', auction_ends_at = least(auction_ends_at, now()) where id = _listing;
    return null;
  end if;
  select * into b from bids where id = _winning_bid and listing_id = _listing and status = 'active';
  if not found then raise exception 'That bid is not available'; end if;
  select coalesce(array_agg(listing_id), '{}') into ids from bid_items where bid_id = b.id;
  if cardinality(ids) > 0 then
    perform 1 from listings where id = any(ids) for update;
    select count(*) into n from listings where id = any(ids) and status = 'active' and expires_at > now();
    if n <> cardinality(ids) then raise exception 'Items in that bid are no longer available'; end if;
  end if;
  select (value #>> '{}')::numeric into fee from platform_settings where key = 'transaction_fee_percent';
  insert into transactions (bid_id, listing_id, party_a, party_b, agreed_cash, fee_percent)
    values (b.id, _listing, b.bidder_id, uid, b.cash_amount, coalesce(fee, 0)) returning id into tx;
  ids := array_append(ids, _listing);
  insert into transaction_items (transaction_id, listing_id, giver_id) select tx, x.id, x.owner_id from listings x where x.id = any(ids);
  update listings set status = 'reserved', auction_ends_at = least(auction_ends_at, now()) where id = _listing;
  update listings set status = 'reserved' where id = any(ids) and id <> _listing;
  update bids set status = 'won' where id = b.id;
  for r in select bidder_id from bids where listing_id = _listing and status = 'active' loop
    perform notify(r.bidder_id, 'auction', 'Auction ended', 'Another offer was chosen for ' || l.title || '.', '/listing/' || _listing::text);
  end loop;
  update bids set status = 'not_selected' where listing_id = _listing and status = 'active';
  perform notify(b.bidder_id, 'auction', 'Your bid was chosen', 'The seller chose your bid on ' || l.title || '. Complete the trade to avoid a default penalty.', '/trade/' || tx::text);
  return tx;
end $$;
revoke execute on function public.end_auction(uuid, uuid) from public, anon;
grant execute on function public.end_auction(uuid, uuid) to authenticated;

-- ============ MESSAGING ============
create or replace function public.start_conversation(_other uuid, _listing uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); cid uuid;
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  if _other is null or _other = uid then raise exception 'Choose another member to message'; end if;
  if not exists (select 1 from profiles where id = _other) then raise exception 'Member not found'; end if;
  select id into cid from conversations
    where listing_id is not distinct from _listing
      and ((user_a = uid and user_b = _other) or (user_a = _other and user_b = uid)) limit 1;
  if cid is not null then return cid; end if;
  if not coalesce((select allow_messages from profile_private where user_id = _other), true) then
    raise exception 'This member is not accepting new messages';
  end if;
  insert into conversations (listing_id, user_a, user_b) values (_listing, uid, _other) returning id into cid;
  return cid;
end $$;
revoke execute on function public.start_conversation(uuid, uuid) from public, anon;
grant execute on function public.start_conversation(uuid, uuid) to authenticated;

create or replace function public.mark_conversation_read(_conversation uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if not exists (select 1 from conversations where id = _conversation and uid in (user_a, user_b)) then return; end if;
  update messages set read_at = now() where conversation_id = _conversation and sender_id <> uid and read_at is null;
  update notifications set read_at = now() where user_id = uid and read_at is null and link = '/dashboard/messages?c=' || _conversation::text;
end $$;
revoke execute on function public.mark_conversation_read(uuid) from public, anon;
grant execute on function public.mark_conversation_read(uuid) to authenticated;

-- ============ MATCHING ============
create or replace function public.my_matches()
returns setof public.listings language sql stable security invoker set search_path = public as $$
  select l.* from public.listings l
  where l.status = 'active' and l.expires_at > now() and l.is_demo = false and l.owner_id <> auth.uid()
    and exists (
      select 1 from public.want_list_items w
      where w.user_id = auth.uid() and w.is_active
        and ((w.category_id is not null and w.category_id in (l.category_id, l.subcategory_id))
          or l.title ilike '%' || w.title || '%' or coalesce(l.brand,'') ilike '%' || w.title || '%')
        and (w.max_value is null or l.suggested_value <= w.max_value))
  order by l.created_at desc limit 60
$$;
revoke execute on function public.my_matches() from public, anon;
grant execute on function public.my_matches() to authenticated;

-- ============ ADMIN ACTIONS (authorised + audited) ============
create or replace function public.require_admin() returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not has_role(uid, 'admin') then raise exception 'Not authorised'; end if;
  return uid;
end $$;
revoke execute on function public.require_admin() from public, anon, authenticated;

create or replace function public.admin_set_listing_status(_listing uuid, _status public.listing_status, _note text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := require_admin(); l public.listings;
begin
  if _status not in ('active','paused','removed') then raise exception 'Unsupported status'; end if;
  select * into l from listings where id = _listing;
  if not found then raise exception 'Listing not found'; end if;
  if l.status in ('reserved','traded') then raise exception 'This listing is part of a trade'; end if;
  update listings set status = _status where id = _listing;
  insert into audit_logs (actor_id, action, target_type, target_id, details)
    values (uid, 'listing_status', 'listing', _listing::text, jsonb_build_object('from', l.status, 'to', _status, 'note', _note));
  if l.owner_id is not null then
    perform notify(l.owner_id, 'listing', 'Listing updated by TradeNet', l.title || ' is now ' || _status::text || '.', '/dashboard/listings');
  end if;
end $$;

create or replace function public.admin_set_verified(_user uuid, _verified boolean)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := require_admin();
begin
  update profiles set is_verified = _verified where id = _user;
  insert into audit_logs (actor_id, action, target_type, target_id, details)
    values (uid, 'user_verified', 'user', _user::text, jsonb_build_object('verified', _verified));
  perform notify(_user, 'verification', 'Verification updated',
    case when _verified then 'Your account is now marked as verified.' else 'Your verified status was removed.' end, '/dashboard/verification');
end $$;

create or replace function public.admin_update_setting(_key text, _value jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := require_admin(); old jsonb;
begin
  select value into old from platform_settings where key = _key;
  if not found then raise exception 'Unknown setting'; end if;
  update platform_settings set value = _value, updated_by = uid, updated_at = now() where key = _key;
  insert into audit_logs (actor_id, action, target_type, target_id, details)
    values (uid, 'setting_changed', 'setting', _key, jsonb_build_object('from', old, 'to', _value));
end $$;

create or replace function public.admin_adjust_credits(_user uuid, _delta integer, _reason text)
returns integer language plpgsql security definer set search_path = public as $$
declare uid uuid := require_admin(); bal int;
begin
  if _delta = 0 then raise exception 'Enter an amount'; end if;
  if coalesce(trim(_reason), '') = '' then raise exception 'A reason is required'; end if;
  update credit_accounts set balance = balance + _delta, updated_at = now()
    where user_id = _user and balance + _delta >= 0 returning balance into bal;
  if not found then raise exception 'Member not found or balance would go below zero'; end if;
  insert into credit_ledger (user_id, delta, balance_after, reason, ref_type, created_by)
    values (_user, _delta, bal, _reason, 'admin_adjustment', uid);
  insert into audit_logs (actor_id, action, target_type, target_id, details)
    values (uid, 'credits_adjusted', 'user', _user::text, jsonb_build_object('delta', _delta, 'balance_after', bal, 'reason', _reason));
  perform notify(_user, 'credits', 'Trade Credits updated', 'Your balance changed by ' || _delta::text || '. ' || _reason, '/dashboard/credits');
  return bal;
end $$;

create or replace function public.admin_resolve_report(_report uuid, _status text, _note text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := require_admin();
begin
  update reports set status = _status, admin_note = _note where id = _report;
  if not found then raise exception 'Report not found'; end if;
  insert into audit_logs (actor_id, action, target_type, target_id, details)
    values (uid, 'report_updated', 'report', _report::text, jsonb_build_object('status', _status, 'note', _note));
end $$;

create or replace function public.admin_update_dispute(_dispute uuid, _status text, _resolution text, _outcome text default null)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := require_admin(); d public.disputes; t public.transactions;
begin
  select * into d from disputes where id = _dispute;
  if not found then raise exception 'Dispute not found'; end if;
  update disputes set status = _status, resolution = _resolution, updated_at = now() where id = _dispute;
  select * into t from transactions where id = d.transaction_id for update;
  if _outcome = 'cancelled' and t.status = 'disputed' then
    update transactions set status = 'cancelled', cancelled_by = uid, cancel_reason = 'Cancelled after dispute review' where id = t.id;
    perform release_transaction_listings(t.id);
  elsif _outcome = 'completed' and t.status = 'disputed' then
    if t.completed_at is not null then update transactions set status = 'completed' where id = t.id;
    else perform complete_transaction(t.id, uid); end if;
  elsif _outcome = 'reopen' and t.status = 'disputed' then
    update transactions set status = case when t.completed_at is not null then 'completed'::transaction_status else 'awaiting_confirmation'::transaction_status end where id = t.id;
  end if;
  insert into audit_logs (actor_id, action, target_type, target_id, details)
    values (uid, 'dispute_updated', 'dispute', _dispute::text, jsonb_build_object('status', _status, 'outcome', _outcome, 'resolution', _resolution));
  perform notify(t.party_a, 'dispute', 'Dispute update', 'TradeNet updated the dispute on your trade.', '/trade/' || t.id::text);
  perform notify(t.party_b, 'dispute', 'Dispute update', 'TradeNet updated the dispute on your trade.', '/trade/' || t.id::text);
end $$;

create or replace function public.admin_review_verification(_record uuid, _status text, _note text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := require_admin(); v public.verification_records;
begin
  if _status not in ('approved','rejected') then raise exception 'Unsupported decision'; end if;
  select * into v from verification_records where id = _record;
  if not found then raise exception 'Request not found'; end if;
  update verification_records set status = _status, admin_note = _note, reviewed_by = uid, reviewed_at = now() where id = _record;
  if _status = 'approved' and v.kind = 'identity' then update profiles set is_verified = true where id = v.user_id; end if;
  if _status = 'approved' and v.kind = 'business' then update businesses set is_verified = true where owner_id = v.user_id; end if;
  insert into audit_logs (actor_id, action, target_type, target_id, details)
    values (uid, 'verification_reviewed', 'verification', _record::text, jsonb_build_object('kind', v.kind, 'status', _status, 'note', _note));
  perform notify(v.user_id, 'verification', 'Verification ' || _status, 'Your ' || v.kind || ' verification request was ' || _status || '.', '/dashboard/verification');
end $$;

revoke execute on function public.admin_set_listing_status(uuid, public.listing_status, text) from public, anon;
revoke execute on function public.admin_set_verified(uuid, boolean) from public, anon;
revoke execute on function public.admin_update_setting(text, jsonb) from public, anon;
revoke execute on function public.admin_adjust_credits(uuid, integer, text) from public, anon;
revoke execute on function public.admin_resolve_report(uuid, text, text) from public, anon;
revoke execute on function public.admin_update_dispute(uuid, text, text, text) from public, anon;
revoke execute on function public.admin_review_verification(uuid, text, text) from public, anon;
grant execute on function public.admin_set_listing_status(uuid, public.listing_status, text) to authenticated;
grant execute on function public.admin_set_verified(uuid, boolean) to authenticated;
grant execute on function public.admin_update_setting(text, jsonb) to authenticated;
grant execute on function public.admin_adjust_credits(uuid, integer, text) to authenticated;
grant execute on function public.admin_resolve_report(uuid, text, text) to authenticated;
grant execute on function public.admin_update_dispute(uuid, text, text, text) to authenticated;
grant execute on function public.admin_review_verification(uuid, text, text) to authenticated;

do $$
begin
  if exists (select 1 from pg_policies where roles && array['public', 'anon']::name[] and concat(qual, ' ', with_check) ~ '(^|[^A-Za-z0-9_.]|public\.)has_role\(') then
    raise exception 'a policy that calls has_role still applies to anon';
  end if;
end $$;

-- ============ STORAGE ACCESS ============
create policy "Listing and avatar images are viewable" on storage.objects for select to anon, authenticated
  using (bucket_id in ('listing-images','avatars'));
create policy "Members upload own images" on storage.objects for insert to authenticated
  with check (bucket_id in ('listing-images','avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Members replace own images" on storage.objects for update to authenticated
  using (bucket_id in ('listing-images','avatars') and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id in ('listing-images','avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Members delete own images" on storage.objects for delete to authenticated
  using (bucket_id in ('listing-images','avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ============ STARTER DATA ============
insert into public.platform_settings (key, value, description) values
  ('charging_enabled', 'false', 'Whether TradeNet actually charges fees. Stays off until a payment provider and final policies are in place.'),
  ('transaction_fee_percent', '0', 'Planned transaction fee as a percentage of the agreed value.'),
  ('fee_split_percent', '50', 'Share of the transaction fee paid by each party (50 means an equal split).'),
  ('default_penalty_min_percent', '5', 'Minimum penalty for a winning bidder who defaults, as a percentage of the agreed value of the winning bid.'),
  ('max_listing_days', '60', 'Longest time a listing can run before it must be renewed.'),
  ('max_auction_days', '14', 'Longest time an auction can run.'),
  ('auction_durations', '[1,3,5,7,14]', 'Auction lengths sellers can choose from, in days.'),
  ('payments_enabled', 'false', 'Online payments. Off until a payment provider is connected.'),
  ('logistics_enabled', 'false', 'Delivery booking through logistics partners. Off until a provider is connected.'),
  ('loans_enabled', 'false', 'Asset-backed loans (Girvi) connector. Off until lender partners and legal requirements are in place.');

insert into public.categories (id, name, slug, sort_order) values
  ('10000000-0000-0000-0000-000000000001', 'Electronics', 'electronics', 1),
  ('10000000-0000-0000-0000-000000000002', 'Furniture', 'furniture', 2),
  ('10000000-0000-0000-0000-000000000003', 'Vehicles', 'vehicles', 3),
  ('10000000-0000-0000-0000-000000000004', 'Clothing', 'clothing', 4),
  ('10000000-0000-0000-0000-000000000005', 'Books', 'books', 5),
  ('10000000-0000-0000-0000-000000000006', 'Stationery', 'stationery', 6),
  ('10000000-0000-0000-0000-000000000007', 'Machinery', 'machinery', 7),
  ('10000000-0000-0000-0000-000000000008', 'Equipment', 'equipment', 8),
  ('10000000-0000-0000-0000-000000000009', 'Household goods', 'household-goods', 9),
  ('10000000-0000-0000-0000-000000000010', 'Collectibles', 'collectibles', 10),
  ('10000000-0000-0000-0000-000000000011', 'Other', 'other', 11);

insert into public.categories (parent_id, name, slug, sort_order) values
  ('10000000-0000-0000-0000-000000000001', 'Phones & tablets', 'phones-tablets', 1),
  ('10000000-0000-0000-0000-000000000001', 'Laptops & computers', 'laptops-computers', 2),
  ('10000000-0000-0000-0000-000000000001', 'Cameras', 'cameras', 3),
  ('10000000-0000-0000-0000-000000000001', 'Audio', 'audio', 4),
  ('10000000-0000-0000-0000-000000000001', 'TVs & displays', 'tvs-displays', 5),
  ('10000000-0000-0000-0000-000000000002', 'Seating', 'seating', 1),
  ('10000000-0000-0000-0000-000000000002', 'Tables & desks', 'tables-desks', 2),
  ('10000000-0000-0000-0000-000000000002', 'Storage', 'storage', 3),
  ('10000000-0000-0000-0000-000000000002', 'Beds', 'beds', 4),
  ('10000000-0000-0000-0000-000000000003', 'Cars', 'cars', 1),
  ('10000000-0000-0000-0000-000000000003', 'Motorcycles & scooters', 'motorcycles-scooters', 2),
  ('10000000-0000-0000-0000-000000000003', 'Bicycles', 'bicycles', 3),
  ('10000000-0000-0000-0000-000000000003', 'Commercial vehicles', 'commercial-vehicles', 4),
  ('10000000-0000-0000-0000-000000000004', 'Men', 'clothing-men', 1),
  ('10000000-0000-0000-0000-000000000004', 'Women', 'clothing-women', 2),
  ('10000000-0000-0000-0000-000000000004', 'Kids', 'clothing-kids', 3),
  ('10000000-0000-0000-0000-000000000004', 'Footwear', 'footwear', 4),
  ('10000000-0000-0000-0000-000000000005', 'Fiction', 'fiction', 1),
  ('10000000-0000-0000-0000-000000000005', 'Non-fiction', 'non-fiction', 2),
  ('10000000-0000-0000-0000-000000000005', 'Textbooks', 'textbooks', 3),
  ('10000000-0000-0000-0000-000000000006', 'Office supplies', 'office-supplies', 1),
  ('10000000-0000-0000-0000-000000000006', 'Art supplies', 'art-supplies', 2),
  ('10000000-0000-0000-0000-000000000007', 'Industrial machines', 'industrial-machines', 1),
  ('10000000-0000-0000-0000-000000000007', 'Agricultural machines', 'agricultural-machines', 2),
  ('10000000-0000-0000-0000-000000000007', 'Textile machines', 'textile-machines', 3),
  ('10000000-0000-0000-0000-000000000008', 'Tools', 'tools', 1),
  ('10000000-0000-0000-0000-000000000008', 'Sports & fitness', 'sports-fitness', 2),
  ('10000000-0000-0000-0000-000000000008', 'Musical instruments', 'musical-instruments', 3),
  ('10000000-0000-0000-0000-000000000008', 'Office equipment', 'office-equipment', 4),
  ('10000000-0000-0000-0000-000000000009', 'Kitchen appliances', 'kitchen-appliances', 1),
  ('10000000-0000-0000-0000-000000000009', 'Home appliances', 'home-appliances', 2),
  ('10000000-0000-0000-0000-000000000009', 'Decor', 'decor', 3),
  ('10000000-0000-0000-0000-000000000010', 'Watches', 'watches', 1),
  ('10000000-0000-0000-0000-000000000010', 'Coins & stamps', 'coins-stamps', 2),
  ('10000000-0000-0000-0000-000000000010', 'Art & antiques', 'art-antiques', 3);

insert into public.listings (id, is_demo, title, description, category_id, brand, model, condition, quantity, suggested_value, city, state,
  accepts_exchange, accepts_exchange_cash, accepts_cash, accepts_credits, preferred_items, cash_adjustment, expires_at) values
  ('20000000-0000-0000-0000-000000000001', true, 'Mirrorless camera with 35mm lens', 'Demonstration listing. A full-frame mirrorless body with a fast 35mm prime, two batteries and the original box.', '10000000-0000-0000-0000-000000000001', 'Sony', 'A7 III', 'like_new', 1, 92000, 'Bengaluru', 'Karnataka', true, true, true, false, 'A recent laptop or a drone', 'either', now() + interval '60 days'),
  ('20000000-0000-0000-0000-000000000002', true, 'Mid-century leather armchair', 'Demonstration listing. Solid teak frame with tan leather cushions, lightly used in a study.', '10000000-0000-0000-0000-000000000002', null, null, 'good', 1, 28000, 'Pune', 'Maharashtra', true, true, true, false, 'A writing desk or bookshelf', 'will_add', now() + interval '60 days'),
  ('20000000-0000-0000-0000-000000000003', true, 'Carbon road bicycle, 54cm', 'Demonstration listing. Carbon frame, 11-speed groupset, serviced last month.', '10000000-0000-0000-0000-000000000003', 'Giant', 'TCR Advanced', 'good', 1, 115000, 'Delhi', 'Delhi', true, true, true, false, 'A mountain bike or camera gear', 'either', now() + interval '60 days'),
  ('20000000-0000-0000-0000-000000000004', true, 'Industrial sewing machines (lot of 8)', 'Demonstration listing. Single-needle lockstitch machines from a garment unit, all in working order. Bulk lot.', '10000000-0000-0000-0000-000000000007', 'Juki', 'DDL-8700', 'good', 8, 240000, 'Tiruppur', 'Tamil Nadu', false, true, true, false, 'Overlock machines', 'wants_cash', now() + interval '60 days'),
  ('20000000-0000-0000-0000-000000000005', true, 'Automatic dive watch', 'Demonstration listing. Steel automatic with box and papers, serviced in 2025.', '10000000-0000-0000-0000-000000000010', 'Seiko', 'Prospex', 'like_new', 1, 54000, 'Mumbai', 'Maharashtra', true, true, false, false, 'Another automatic watch', 'either', now() + interval '60 days'),
  ('20000000-0000-0000-0000-000000000006', true, 'First-edition classics, set of 12', 'Demonstration listing. Twelve hardback classics with dust jackets, kept in a dry shelf.', '10000000-0000-0000-0000-000000000005', null, null, 'good', 12, 18000, 'Kolkata', 'West Bengal', true, false, true, false, 'Other collectible books', 'none', now() + interval '60 days');
