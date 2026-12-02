begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

-- Users: a client, f admin (no clients row), c signed up but never completed registration.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'recover-client@example.com'),
  ('00000000-0000-0000-0000-00000000000f', 'recover-admin@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'recover-blocked@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'recover-unregistered@example.com');
insert into public.clients (id, business_name, store_name, contact_name, phone, tax_id, address, city, postal_code)
values ('00000000-0000-0000-0000-00000000000a', 'Business A', 'Store A', 'Contact', '11 5555 0000', '20000000001', 'Calle 1', 'CABA', '1425');
insert into public.clients (id, business_name, store_name, contact_name, phone, tax_id, address, city, postal_code, status)
values ('00000000-0000-0000-0000-00000000000b', 'Business B', 'Store B', 'Contact', '11 5555 0000', '20000000002', 'Calle 1', 'CABA', '1425', 'blocked');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-00000000000f');

-- Only service_role holds the privilege: no grant to anon, authenticated or PUBLIC (grantee 0).
select ok(not has_function_privilege('anon', 'public.can_recover_password(text)', 'execute'), 'anon has no execute privilege');
select ok(not has_function_privilege('authenticated', 'public.can_recover_password(text)', 'execute'), 'authenticated has no execute privilege');
select is(
  (select count(*) from pg_proc p, aclexplode(p.proacl) a
   where p.oid = 'public.can_recover_password(text)'::regprocedure and a.grantee = 0),
  0::bigint, 'PUBLIC has no execute privilege'
);
select ok(has_function_privilege('service_role', 'public.can_recover_password(text)', 'execute'), 'service_role has the execute privilege');

set local role anon;
select throws_ok(
  $$ select public.can_recover_password('recover-client@example.com') $$,
  '42501', null, 'anon cannot ask'
);
set local role authenticated;
select throws_ok(
  $$ select public.can_recover_password('recover-client@example.com') $$,
  '42501', null, 'authenticated cannot ask'
);

set local role service_role;
select is(public.can_recover_password('recover-client@example.com'), true, 'a client can recover');
select is(public.can_recover_password('recover-admin@example.com'), true, 'an admin can recover');
select is(public.can_recover_password('recover-unregistered@example.com'), false, 'a user who never completed registration cannot');
select is(public.can_recover_password('recover-blocked@example.com'), false, 'a blocked client cannot');
select is(public.can_recover_password('nobody@example.com'), false, 'an unknown email cannot');
select is(public.can_recover_password('Recover-Client@Example.com'), true, 'the match ignores case');

select * from finish();
rollback;
