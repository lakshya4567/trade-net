create or replace function public.categories_audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into audit_logs (actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'category_' || lower(tg_op), 'category', coalesce(new.id, old.id)::text,
    jsonb_build_object('name', coalesce(new.name, old.name),
      'listing_fee_from', case when tg_op <> 'INSERT' then old.listing_fee end,
      'listing_fee_to', case when tg_op <> 'DELETE' then new.listing_fee end,
      'is_active', case when tg_op <> 'DELETE' then new.is_active end));
  return coalesce(new, old);
end $$;
revoke execute on function public.categories_audit() from public, anon, authenticated;
create trigger categories_audit_trg after insert or update or delete on public.categories
  for each row execute function public.categories_audit();