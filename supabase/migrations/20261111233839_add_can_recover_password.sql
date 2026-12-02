-- Password recovery sends an email only to users who finished registering (a clients row, not blocked) or run the site
-- (an admins row). The email lives in auth.users, which the API roles cannot read, so the server asks through this function.
-- security definer for that read; service_role only, so it cannot be used to probe which emails exist.
-- Auth stores emails in lowercase, so both sides are lowercased.
create function public.can_recover_password(p_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    where lower(u.email) = lower(p_email)
      and (
        exists (select 1 from public.clients c where c.id = u.id and c.status <> 'blocked')
        or exists (select 1 from public.admins a where a.user_id = u.id)
      )
  );
$$;

revoke execute on function public.can_recover_password(text) from public, anon, authenticated;
grant execute on function public.can_recover_password(text) to service_role;
