begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

-- Users: a client, b another client who tries to read it, f admin (an admin has no clients row).
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.com'),
  ('00000000-0000-0000-0000-00000000000f', 'test-admin@example.com');
insert into public.clients (id, business_name, store_name, contact_name, phone, tax_id, address, city, postal_code)
values
  ('00000000-0000-0000-0000-00000000000a', 'Business A', 'Store A', 'Contact', '11 5555 0000', '20000000001', 'Calle 1', 'CABA', '1425'),
  ('00000000-0000-0000-0000-00000000000b', 'Business B', 'Store B', 'Contact', '11 5555 0000', '20000000002', 'Calle 1', 'CABA', '1425');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-00000000000f');

select ok(
  not has_function_privilege('anon', 'public.get_client_email(uuid)', 'execute'),
  'anon cannot execute get_client_email'
);
select ok(
  not has_function_privilege('public', 'public.get_client_email(uuid)', 'execute'),
  'public cannot execute get_client_email'
);
select ok(
  has_function_privilege('authenticated', 'public.get_client_email(uuid)', 'execute'),
  'authenticated can execute get_client_email'
);

set local role anon;
select throws_ok(
  $$ select public.get_client_email('00000000-0000-0000-0000-00000000000a') $$,
  '42501', null, 'a visitor cannot read an email'
);

-- A client cannot read any email, not even their own through this function.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select throws_ok(
  $$ select public.get_client_email('00000000-0000-0000-0000-00000000000a') $$,
  '42501', 'Only an admin can read a client email', 'a client cannot read an email'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000f","role":"authenticated"}', true);
select is(
  public.get_client_email('00000000-0000-0000-0000-00000000000a'),
  'a@example.com', 'the admin reads a client email'
);
select throws_ok(
  $$ select public.get_client_email('00000000-0000-0000-0000-0000000000ff') $$,
  'P0002', 'Client not found', 'an unknown client raises'
);
-- The admin's own user is not a client.
select throws_ok(
  $$ select public.get_client_email('00000000-0000-0000-0000-00000000000f') $$,
  'P0002', 'Client not found', 'a user who is not a client raises'
);

select * from finish();
rollback;
