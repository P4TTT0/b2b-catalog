begin;
create extension if not exists pgtap with schema extensions;
select plan(28);

-- Users: a and b approved clients, c pending, d blocked, e without a clients row, f admin.
insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b'),
  ('00000000-0000-0000-0000-00000000000c'),
  ('00000000-0000-0000-0000-00000000000d'),
  ('00000000-0000-0000-0000-00000000000e'),
  ('00000000-0000-0000-0000-00000000000f');
insert into public.clients (id, business_name, store_name, contact_name, phone, tax_id, address, city, postal_code, status)
select id, 'Business ' || right(id::text, 1), 'Store', 'Contact', '11 5555 0000', '2000000000' || row_number() over (order by id), 'Calle 1', 'CABA', '1425',
  case right(id::text, 1) when 'c' then 'pending' when 'd' then 'blocked' else 'approved' end
from auth.users where right(id::text, 1) in ('a', 'b', 'c', 'd');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-00000000000f');

-- An inactive product with a price, to check that approved clients do not see it.
insert into public.categories (slug, name) values ('access-test', 'Access test');
insert into public.products (code, name, category_id, is_listed)
select 'ACC-1', 'Inactive product', id, false from public.categories where slug = 'access-test';
insert into public.product_prices (product_id, price)
select id, 100 from public.products where code = 'ACC-1';
select set_config('test.inactive_id', id::text, true) from public.products where code = 'ACC-1';

insert into public.orders (id, client_id) values
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a'),
  ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b');
insert into public.order_items (order_id, product_code, product_name, quantity, unit_price) values
  ('10000000-0000-0000-0000-00000000000a', 'X-1', 'Item of a', 1, 10),
  ('10000000-0000-0000-0000-00000000000b', 'X-2', 'Item of b', 1, 10);

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select is_empty('select 1 from public.clients', 'anon cannot read clients');
select throws_ok('select 1 from public.admins', '42501', null, 'anon cannot read admins');
select is_empty('select 1 from public.orders', 'anon cannot read orders');
select is_empty('select 1 from public.order_items', 'anon cannot read order lines');
select is_empty('select 1 from public.product_prices', 'anon cannot read prices');

-- Client a sees only their own data.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select results_eq(
  'select id from public.clients',
  $$ values ('00000000-0000-0000-0000-00000000000a'::uuid) $$,
  'a client sees only their own clients row'
);
select results_eq(
  'select id from public.orders',
  $$ values ('10000000-0000-0000-0000-00000000000a'::uuid) $$,
  'a client sees only their own orders'
);
select results_eq(
  'select product_name from public.order_items',
  $$ values ('Item of a'::text) $$,
  'a client sees only the lines of their own orders'
);
select throws_ok('select 1 from public.admins', '42501', null, 'a non-admin cannot read admins');
select isnt_empty('select 1 from public.product_prices', 'an approved client sees prices');
select is_empty(
  $$ select 1 from public.product_prices where product_id = current_setting('test.inactive_id')::uuid $$,
  'an approved client does not see the price of an inactive product'
);

-- Prices stay closed for everyone who is not approved.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select is_empty('select 1 from public.product_prices', 'a pending client cannot read prices');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
select is_empty('select 1 from public.product_prices', 'a blocked client cannot read prices');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}', true);
select is_empty('select 1 from public.product_prices', 'a user without a clients row cannot read prices');
select is_empty('select 1 from public.clients', 'a user without a clients row sees no clients');

-- The admin sees everything.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000f","role":"authenticated"}', true);
select is(
  (select count(*) from public.clients where id::text like '00000000-0000-0000-0000-00000000000_'), 4::bigint, 'the admin sees every client');
select is(
  (select count(*) from public.orders where id::text like '10000000-%'), 2::bigint, 'the admin sees every order');
select is(
  (select count(*) from public.order_items where product_code in ('X-1', 'X-2')), 2::bigint, 'the admin sees every line');
select isnt_empty(
  $$ select 1 from public.product_prices where product_id = current_setting('test.inactive_id')::uuid $$,
  'the admin sees the price of an inactive product'
);
select throws_ok('select 1 from public.admins', '42501', null, 'even the admin cannot read the admins table directly');

-- Writes: even an approved client cannot write through the API.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select throws_ok(
  $$ insert into public.clients (id, business_name, store_name, contact_name, phone, tax_id, address, city, postal_code)
     values ('00000000-0000-0000-0000-00000000000e', 'X', 'X', 'X', 'X', '20123456789', 'X', 'X', '1425') $$,
  '42501', null, 'authenticated cannot insert clients'
);
select throws_ok(
  $$ insert into public.admins (user_id) values ('00000000-0000-0000-0000-00000000000a') $$,
  '42501', null, 'authenticated cannot make themselves admin'
);
select throws_ok(
  $$ insert into public.orders (client_id) values ('00000000-0000-0000-0000-00000000000a') $$,
  '42501', null, 'authenticated cannot insert orders'
);
select throws_ok(
  $$ insert into public.order_items (order_id, product_code, product_name, quantity, unit_price)
     values ('10000000-0000-0000-0000-00000000000a', 'X', 'X', 1, 1) $$,
  '42501', null, 'authenticated cannot insert order lines'
);
select throws_ok(
  $$ with u as (update public.clients set status = 'approved' returning 1), d as (delete from public.clients returning 1)
     select 1 from u union all select 1 from d $$,
  '42501', null, 'authenticated cannot update or delete clients'
);
select throws_ok(
  $$ with u as (update public.admins set user_id = user_id returning 1), d as (delete from public.admins returning 1)
     select 1 from u union all select 1 from d $$,
  '42501', null, 'authenticated cannot update or delete admins'
);
select throws_ok(
  $$ with u as (update public.orders set client_id = client_id returning 1), d as (delete from public.orders returning 1)
     select 1 from u union all select 1 from d $$,
  '42501', null, 'authenticated cannot update or delete orders'
);
select throws_ok(
  $$ with u as (update public.order_items set quantity = 99 returning 1), d as (delete from public.order_items returning 1)
     select 1 from u union all select 1 from d $$,
  '42501', null, 'authenticated cannot update or delete order lines'
);

select * from finish();
rollback;
