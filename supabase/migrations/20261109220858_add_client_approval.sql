-- Set on the first transition to approved only: later changes never touch it.
alter table public.clients add column approved_at timestamptz;

-- The only way to change a client's status: clients has no update policy, so RLS lets nobody update it directly.
-- security definer so the update bypasses RLS, which is why it checks is_admin() itself.
-- An invalid status fails the clients_status_check constraint (23514).
create function public.set_client_status(p_client_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can change a client status' using errcode = '42501';
  end if;

  update public.clients
  set status = p_status,
      approved_at = case when p_status = 'approved' then coalesce(approved_at, now()) else approved_at end
  where id = p_client_id;

  if not found then
    raise exception 'Client not found' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.set_client_status(uuid, text) from public, anon;
grant execute on function public.set_client_status(uuid, text) to authenticated;
