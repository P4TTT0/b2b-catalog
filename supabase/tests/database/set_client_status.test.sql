begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

-- Users: a pending client, b client who is not an admin and tries to approve, f admin.
insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b'),
  ('00000000-0000-0000-0000-00000000000f');
insert into public.clients (id, business_name, store_name, contact_name, phone, tax_id, address, city, postal_code)
values
  ('00000000-0000-0000-0000-00000000000a', 'Business A', 'Store A', 'Contact', '11 5555 0000', '20000000001', 'Calle 1', 'CABA', '1425'),
  ('00000000-0000-0000-0000-00000000000b', 'Business B', 'Store B', 'Contact', '11 5555 0000', '20000000002', 'Calle 1', 'CABA', '1425');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-00000000000f');

select ok(
  not has_function_privilege('anon', 'public.set_client_status(uuid,text)', 'execute'),
  'anon cannot execute set_client_status'
);
select ok(
  not has_function_privilege('public', 'public.set_client_status(uuid,text)', 'execute'),
  'public cannot execute set_client_status'
);

set local role anon;
select throws_ok(
  $$ select public.set_client_status('00000000-0000-0000-0000-00000000000a', 'approved') $$,
  '42501', null, 'anon cannot change a status'
);

-- A client cannot approve themselves.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select throws_ok(
  $$ select public.set_client_status('00000000-0000-0000-0000-00000000000b', 'approved') $$,
  '42501', 'Only an admin can change a client status', 'a client cannot change a status'
);
-- Clients are written only through functions: a direct update is refused (and changes nothing, checked below).
select throws_ok(
  $$ update public.clients set status = 'approved' where id = '00000000-0000-0000-0000-00000000000b' $$,
  '42501', null,
  'a client cannot update clients directly'
);

reset role;
select is(
  (select status || '|' || coalesce(approved_at::text, 'null') from public.clients where id = '00000000-0000-0000-0000-00000000000b'),
  'pending|null', 'the rejected client is unchanged'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000f","role":"authenticated"}', true);

select is(
  public.set_client_status('00000000-0000-0000-0000-00000000000a', 'approved'),
  true, 'the admin approves a client and it is the first approval'
);
reset role;
select is(
  (select status || '|' || (approved_at is not null)::text from public.clients where id = '00000000-0000-0000-0000-00000000000a'),
  'approved|true', 'the client is approved and has an approval date'
);
select is(
  (select updated_by from public.clients where id = '00000000-0000-0000-0000-00000000000a'),
  '00000000-0000-0000-0000-00000000000f'::uuid, 'updated_by is the admin'
);

-- now() is fixed inside a transaction, so move the date back to tell it apart from a new one.
update public.clients set approved_at = '2020-01-01 00:00:00+00' where id = '00000000-0000-0000-0000-00000000000a';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000f","role":"authenticated"}', true);
select is(
  public.set_client_status('00000000-0000-0000-0000-00000000000a', 'blocked'),
  false, 'blocking is never a first approval'
);
reset role;
select is(
  (select status || '|' || approved_at::text from public.clients where id = '00000000-0000-0000-0000-00000000000a'),
  'blocked|2020-01-01 00:00:00+00', 'blocking keeps the approval date'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000f","role":"authenticated"}', true);
select is(
  public.set_client_status('00000000-0000-0000-0000-00000000000a', 'approved'),
  false, 'unblocking a client that was approved before is not a first approval'
);
select is(
  public.set_client_status('00000000-0000-0000-0000-00000000000a', 'approved'),
  false, 'approving an approved client again is not a first approval'
);
reset role;
select is(
  (select status || '|' || approved_at::text from public.clients where id = '00000000-0000-0000-0000-00000000000a'),
  'approved|2020-01-01 00:00:00+00', 'approving again keeps the first approval date'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000f","role":"authenticated"}', true);
select throws_ok(
  $$ select public.set_client_status('00000000-0000-0000-0000-00000000000a', 'archived') $$,
  '23514', null, 'an invalid status is rejected'
);
select throws_ok(
  $$ select public.set_client_status('00000000-0000-0000-0000-0000000000ff', 'approved') $$,
  'P0002', 'Client not found', 'an unknown client raises'
);

reset role;
select is(
  (select status from public.clients where id = '00000000-0000-0000-0000-00000000000a'),
  'approved', 'the rejected calls changed nothing'
);
select is(
  (select count(*) from public.clients where approved_at is not null
     and id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b')),
  1::bigint, 'only the approved client has an approval date'
);

-- First approval, even when it comes through unblocking a client that was never approved.
update public.clients set status = 'pending', approved_at = null where id = '00000000-0000-0000-0000-00000000000b';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000f","role":"authenticated"}', true);
select is(
  public.set_client_status('00000000-0000-0000-0000-00000000000b', 'blocked'),
  false, 'blocking a pending client is not a first approval'
);
reset role;
select is(
  (select approved_at from public.clients where id = '00000000-0000-0000-0000-00000000000b'),
  null, 'blocking a pending client sets no approval date'
);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000f","role":"authenticated"}', true);
select is(
  public.set_client_status('00000000-0000-0000-0000-00000000000b', 'approved'),
  true, 'unblocking a never-approved client is its first approval'
);
reset role;
select is(
  (select approved_at is not null from public.clients where id = '00000000-0000-0000-0000-00000000000b'),
  true, 'unblocking a never-approved client sets the approval date'
);

select * from finish();
rollback;
