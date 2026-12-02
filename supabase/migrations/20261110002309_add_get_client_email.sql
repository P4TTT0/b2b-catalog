-- The email lives in auth.users, which the API roles cannot read: the admin panel gets it through this function.
-- security definer so the read bypasses that, which is why it checks is_admin() itself.
create function public.get_client_email(p_client_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can read a client email' using errcode = '42501';
  end if;

  select u.email into v_email
  from auth.users u
  join public.clients c on c.id = u.id
  where u.id = p_client_id;

  if not found then
    raise exception 'Client not found' using errcode = 'P0002';
  end if;

  return v_email;
end;
$$;

revoke execute on function public.get_client_email(uuid) from public, anon;
grant execute on function public.get_client_email(uuid) to authenticated;
