-- Defense in depth: RLS already refuses these writes, but the API roles should not hold privileges the app never uses.

-- anon only reads. Writes for visitors (sign-up, password recovery) go through Auth and the server's secret key.
revoke insert, update, delete on all tables in schema public from anon;
alter default privileges for role postgres in schema public
  revoke insert, update, delete on tables from anon;

-- Nobody reaches these through the API: is_admin() and the audit trigger read and write them as security definer.
revoke all on public.admins, public.audit_log from anon, authenticated;

-- authenticated only reads these: clients are written by register_client and set_client_status, orders by
-- send_order.
revoke insert, update, delete on public.clients, public.orders, public.order_items from authenticated;

-- The admin updates the single settings row; nobody adds or removes it.
revoke insert, delete on public.site_settings from authenticated;

-- Only service_role runs it, and it names its table in full; a fixed search_path still keeps it out of reach of a
-- schema someone could put first.
alter function public.register_client(uuid, text, text, text, text, text, text, text, text)
  set search_path = '';
