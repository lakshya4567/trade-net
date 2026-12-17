
-- businesses
drop policy "Businesses are public" on public.businesses;
revoke select on public.businesses from anon, authenticated;
grant select (id, owner_id, name, business_type, website, description, is_verified, created_at) on public.businesses to anon, authenticated;
create policy "Public sees business accounts" on public.businesses for select to anon
  using (exists (select 1 from public.profiles p where p.id = owner_id and p.account_type <> 'individual'));
create policy "Members see business accounts and own" on public.businesses for select to authenticated
  using (owner_id = (select auth.uid())
    or exists (select 1 from public.profiles p where p.id = owner_id and p.account_type <> 'individual'));

create or replace function public.my_business_registration_number()
returns text language sql stable security definer set search_path = public as $$
  select registration_number from public.businesses where owner_id = auth.uid()
$$;
revoke execute on function public.my_business_registration_number() from public, anon;
grant execute on function public.my_business_registration_number() to authenticated;

-- bids
drop policy "Bids are public" on public.bids;
create policy "Bids follow auction visibility" on public.bids for select to anon, authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id and l.kind = 'auction'));

-- platform settings
alter table public.platform_settings add column is_public boolean not null default true;
drop policy "Settings are public" on public.platform_settings;
create policy "Public reads public settings" on public.platform_settings for select to anon using (is_public);
create policy "Members read public settings, admins all" on public.platform_settings for select to authenticated
  using (is_public or (select public.has_role((select auth.uid()), 'admin')));

-- reviews
create or replace function public.review_is_public(_tx uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.transactions t where t.id = _tx and t.status = 'completed')
$$;
revoke execute on function public.review_is_public(uuid) from public;
grant execute on function public.review_is_public(uuid) to anon, authenticated, service_role;
drop policy "Reviews are public" on public.reviews;
create policy "Public reads reviews of completed trades" on public.reviews for select to anon
  using (public.review_is_public(transaction_id));
create policy "Members read reviews of completed trades and own" on public.reviews for select to authenticated
  using (reviewer_id = (select auth.uid()) or reviewee_id = (select auth.uid())
    or public.review_is_public(transaction_id)
    or (select public.has_role((select auth.uid()), 'admin')));

-- categories
drop policy "Categories are public" on public.categories;
create policy "Public reads active categories" on public.categories for select to anon using (is_active);
create policy "Members read active categories, admins all" on public.categories for select to authenticated
  using (is_active or (select public.has_role((select auth.uid()), 'admin')));

-- want lists
drop policy "Members read want lists" on public.want_list_items;
create policy "Own wants read" on public.want_list_items for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

-- photos
create index if not exists listing_images_path_idx on public.listing_images (path);
create index if not exists profiles_avatar_path_idx on public.profiles (avatar_path);
drop policy "Listing and avatar images are viewable" on storage.objects;
create policy "Public views photos in use" on storage.objects for select to anon
  using (
    (bucket_id = 'listing-images' and exists (select 1 from public.listing_images li where li.path = name))
    or (bucket_id = 'avatars' and exists (select 1 from public.profiles p where p.avatar_path = name)));
create policy "Members view photos in use and own uploads" on storage.objects for select to authenticated
  using (
    (bucket_id in ('listing-images','avatars') and owner_id = (select auth.uid())::text)
    or (bucket_id = 'listing-images' and exists (select 1 from public.listing_images li where li.path = name))
    or (bucket_id = 'avatars' and exists (select 1 from public.profiles p where p.avatar_path = name)));
