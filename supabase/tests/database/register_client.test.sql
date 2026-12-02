begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b');

-- Rows present before the calls; the seed adds clients, so the test compares counts, not absolutes.
create temp table clients_before as select count(*) as n from public.clients;
grant select on clients_before to service_role;

-- Only service_role holds the privilege: no grant to anon, authenticated or PUBLIC (grantee 0).
select ok(not has_function_privilege('anon', 'public.register_client(uuid, text, text, text, text, text, text, text, text)', 'execute'), 'anon has no execute privilege');
select ok(not has_function_privilege('authenticated', 'public.register_client(uuid, text, text, text, text, text, text, text, text)', 'execute'), 'authenticated has no execute privilege');
select is(
  (select count(*) from pg_proc p, aclexplode(p.proacl) a
   where p.oid = 'public.register_client(uuid, text, text, text, text, text, text, text, text)'::regprocedure and a.grantee = 0),
  0::bigint, 'PUBLIC has no execute privilege'
);
select ok(has_function_privilege('service_role', 'public.register_client(uuid, text, text, text, text, text, text, text, text)', 'execute'), 'service_role has the execute privilege');

-- Callers that hold a user session cannot execute it, so it cannot be probed through the API.
set local role anon;
select throws_ok(
  $$ select public.register_client('00000000-0000-0000-0000-00000000000a', 'Business', 'Store', 'Contact', '11 5555 0000', '20123456789', 'Calle 1', 'CABA', '1425') $$,
  '42501', null, 'anon cannot register a client'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select throws_ok(
  $$ select public.register_client('00000000-0000-0000-0000-00000000000a', 'Business', 'Store', 'Contact', '11 5555 0000', '20123456789', 'Calle 1', 'CABA', '1425') $$,
  '42501', null, 'an authenticated user cannot register a client'
);

-- The server calls it as service_role.
reset role;
set local role service_role;
select lives_ok(
  $$ select public.register_client('00000000-0000-0000-0000-00000000000a', 'Business', 'Store', 'Contact', '11 5555 0000', '20123456789', 'Calle 1', 'CABA', '1425') $$,
  'service_role registers a client'
);
select is(
  (select id || '|' || business_name || '|' || store_name || '|' || contact_name || '|' || phone || '|' || tax_id || '|' || address || '|' || city || '|' || postal_code || '|' || status
   from public.clients where id = '00000000-0000-0000-0000-00000000000a'),
  '00000000-0000-0000-0000-00000000000a|Business|Store|Contact|11 5555 0000|20123456789|Calle 1|CABA|1425|pending',
  'the client has the given data and id, and starts pending'
);

select throws_ok(
  $$ select public.register_client('00000000-0000-0000-0000-00000000000a', 'Other', 'Other', 'Other', '11 5555 0000', '20123456780', 'Calle 2', 'CABA', '1425') $$,
  '23505', 'duplicate key value violates unique constraint "clients_pkey"', 'a user cannot register twice'
);

select throws_ok(
  $$ select public.register_client('00000000-0000-0000-0000-00000000000b', 'Business', 'Store', 'Contact', '11 5555 0000', '20123456789', 'Calle 1', 'CABA', '1425') $$,
  '23505', 'duplicate key value violates unique constraint "clients_tax_id_key"', 'a duplicate tax_id is rejected'
);
select throws_ok(
  $$ select public.register_client('00000000-0000-0000-0000-00000000000b', 'Business', 'Store', 'Contact', '11 5555 0000', '123', 'Calle 1', 'CABA', '1425') $$,
  '23514', 'new row for relation "clients" violates check constraint "clients_tax_id_check"', 'an invalid tax_id is rejected'
);
select throws_ok(
  $$ select public.register_client('00000000-0000-0000-0000-00000000000b', 'Business', 'Store', 'Contact', '11 5555 0000', '20123456781', 'Calle 1', 'CABA', '14') $$,
  '23514', 'new row for relation "clients" violates check constraint "clients_postal_code_check"', 'an invalid postal_code is rejected'
);
select throws_ok(
  $$ select public.register_client('00000000-0000-0000-0000-00000000000b', 'Business', '   ', 'Contact', '11 5555 0000', '20123456781', 'Calle 1', 'CABA', '1425') $$,
  '23514', 'new row for relation "clients" violates check constraint "clients_store_name_not_blank"', 'a blank store_name is rejected'
);
select throws_ok(
  $$ select public.register_client('00000000-0000-0000-0000-00000000000b', null, 'Store', 'Contact', '11 5555 0000', '20123456781', 'Calle 1', 'CABA', '1425') $$,
  '23502', 'null value in column "business_name" of relation "clients" violates not-null constraint', 'a null business_name is rejected'
);
select throws_ok(
  $$ select public.register_client('00000000-0000-0000-0000-00000000000b', 'Business', 'Store', 'Contact', '11 5555 0000', null, 'Calle 1', 'CABA', '1425') $$,
  '23502', 'null value in column "tax_id" of relation "clients" violates not-null constraint', 'a null tax_id is rejected'
);
select is(
  (select count(*) from public.clients),
  (select n + 1 from clients_before), 'the rejected calls left no extra client'
);

-- A user with no client row is allowed to exist: admins and abandoned registrations.
select is(
  (select count(*) from public.clients where id = '00000000-0000-0000-0000-00000000000b'),
  0::bigint, 'a user without a registration has no client row'
);

select * from finish();
rollback;
