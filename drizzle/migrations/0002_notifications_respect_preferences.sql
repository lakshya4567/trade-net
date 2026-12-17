create or replace function public.notify(_user uuid, _type text, _title text, _body text, _link text)
returns void language plpgsql security definer set search_path = public as $$
declare pref text; wanted boolean;
begin
  pref := case _type
    when 'offer' then 'offers'
    when 'auction' then 'auctions'
    when 'message' then 'messages'
    when 'listing' then 'listings'
    else 'transactions' end;
  select coalesce((notify_prefs ->> pref)::boolean, true) into wanted from profile_private where user_id = _user;
  if coalesce(wanted, true) then
    insert into notifications (user_id, type, title, body, link) values (_user, _type, _title, coalesce(_body, ''), _link);
  end if;
end $$;
revoke execute on function public.notify(uuid, text, text, text, text) from public, anon, authenticated;