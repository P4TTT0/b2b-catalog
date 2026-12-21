begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

-- Users: a and b approved clients, f admin. Ids and tax ids the seed does not use.
insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b'),
  ('00000000-0000-0000-0000-00000000000f');
insert into public.clients (id, business_name, store_name, contact_name, phone, tax_id, address, city, postal_code, status)
select id, 'Business', 'Store', 'Contact', '11 5555 0000', '2000000000' || row_number() over (order by id), 'Calle 1', 'CABA', '1425', 'approved'
from auth.users where right(id::text, 1) in ('a', 'b');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-00000000000f');

-- Order a has two lines (24 x 1000 + 12 x 500.50 = 30006), order b odd quantities with cents (7 x 0.33 + 3 x 19.99 = 62.28, as the app's cartTotals adds them), order c (client a) none.
insert into public.orders (id, client_id) values
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a'),
  ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b'),
  ('10000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a');
insert into public.order_items (order_id, product_code, product_name, quantity, unit_price) values
  ('10000000-0000-0000-0000-00000000000a', 'NT-1', 'Item 1', 24, 1000),
  ('10000000-0000-0000-0000-00000000000a', 'NT-2', 'Item 2', 12, 500.50),
  ('10000000-0000-0000-0000-00000000000b', 'NT-3', 'Item 3', 7, 0.33),
  ('10000000-0000-0000-0000-00000000000b', 'NT-4', 'Item 4', 3, 19.99);

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
-- A literal record, not a read of orders, so only the revoke can refuse it.
select throws_ok(
  $$ select public.net_total(jsonb_populate_record(null::public.orders, jsonb_build_object('id', '10000000-0000-0000-0000-00000000000a'))) $$,
  '42501', null, 'anon cannot call net_total'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is(
  (select public.net_total(o) from public.orders o where o.id = '10000000-0000-0000-0000-00000000000a'),
  30006.00,
  'it sums quantity times unit price over the lines of the order'
);
select is(
  (select public.net_total(o) from public.orders o where o.id = '10000000-0000-0000-0000-00000000000c'),
  0::numeric,
  'an order without lines totals zero'
);
select is(
  (select public.net_total(jsonb_populate_record(null::public.orders, jsonb_build_object('id', '10000000-0000-0000-0000-00000000000b')))),
  0::numeric,
  'a client gets zero for an order of another client: RLS hides its lines'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000f","role":"authenticated"}', true);
select is(
  (select public.net_total(o) from public.orders o where o.id = '10000000-0000-0000-0000-00000000000b'),
  62.28,
  'cents times odd quantities add up exactly, like the app does'
);
select is(
  (select array_agg(o.id order by public.net_total(o) desc)
   from public.orders o where o.id::text like '10000000-%'),
  array['10000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-00000000000c']::uuid[],
  'the admin sorts every order by its net total'
);

select * from finish();
rollback;
