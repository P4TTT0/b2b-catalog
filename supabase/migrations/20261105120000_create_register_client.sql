-- The only write path to clients. The server calls it with the secret key after the user confirmed
-- their email, so nothing the user controls is stored before the email is proven.
-- Not callable by anon or authenticated: signUp is public, so a user who could call it through the
-- API could probe which CUITs exist (23505 versus success) and squat a real business's CUIT.
-- A plain function is enough: service_role bypasses RLS, so it needs no security definer.
-- status takes its 'pending' default.
create function public.register_client(
  p_user_id uuid,
  business_name text,
  store_name text,
  contact_name text,
  phone text,
  tax_id text,
  address text,
  city text,
  postal_code text
)
returns void
language sql
as $$
  insert into public.clients (
    id, business_name, store_name, contact_name, phone, tax_id, address, city, postal_code
  )
  values (
    p_user_id, business_name, store_name, contact_name, phone, tax_id, address, city, postal_code
  );
$$;

revoke execute on function public.register_client(uuid, text, text, text, text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.register_client(uuid, text, text, text, text, text, text, text, text)
  to service_role;
