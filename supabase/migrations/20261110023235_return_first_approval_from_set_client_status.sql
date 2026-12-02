-- Returns true when this call is the client's first approval, so the caller sends the approval email once.
-- Deciding it here, under a row lock, keeps two concurrent calls from both seeing "first".
-- The return type changes, so the function is dropped and created again (its grants go with it).
drop function public.set_client_status(uuid, text);

create function public.set_client_status(p_client_id uuid, p_status text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_approved_at timestamptz;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can change a client status' using errcode = '42501';
  end if;

  select approved_at into v_approved_at
  from public.clients
  where id = p_client_id
  for update;

  if not found then
    raise exception 'Client not found' using errcode = 'P0002';
  end if;

  update public.clients
  set status = p_status,
      approved_at = case when p_status = 'approved' then coalesce(approved_at, now()) else approved_at end
  where id = p_client_id;

  return p_status = 'approved' and v_approved_at is null;
end;
$$;

revoke execute on function public.set_client_status(uuid, text) from public, anon;
grant execute on function public.set_client_status(uuid, text) to authenticated;
