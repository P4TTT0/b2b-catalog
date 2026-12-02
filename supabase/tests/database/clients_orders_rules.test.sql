begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a');
insert into public.clients (id, business_name, store_name, contact_name, phone, tax_id, address, city, postal_code)
values ('00000000-0000-0000-0000-00000000000a', 'Business', 'Store', 'Contact', '11 5555 0000', '20123456789', 'Calle 1', 'CABA', '1425');

-- Clients: tax_id is 11 digits and status is one of three values.
select throws_ok(
  $$ update public.clients set tax_id = '2012345678' where id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'a tax_id with 10 digits is rejected'
);
select throws_ok(
  $$ update public.clients set tax_id = '20-12345678-9' where id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'a tax_id with separators is rejected'
);
select throws_ok(
  $$ update public.clients set status = 'rejected' where id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'an unknown status is rejected'
);
select is(
  (select status from public.clients where id = '00000000-0000-0000-0000-00000000000a'),
  'pending', 'a new client starts as pending'
);

-- Clients: postal_code is the old 4-digit code or the CPA, uppercase.
select lives_ok(
  $$ update public.clients set postal_code = 'C1425ABC' where id = '00000000-0000-0000-0000-00000000000a' $$,
  'a CPA is accepted'
);
select lives_ok(
  $$ update public.clients set postal_code = '1425' where id = '00000000-0000-0000-0000-00000000000a' $$,
  'a 4-digit postal code is accepted'
);
select throws_ok(
  $$ update public.clients set postal_code = '142' where id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'a postal code with 3 digits is rejected'
);
select throws_ok(
  $$ update public.clients set postal_code = 'c1425abc' where id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'a lowercase CPA is rejected'
);
select throws_ok(
  $$ update public.clients set postal_code = 'C1425AB' where id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'a CPA with 2 letters is rejected'
);

-- Clients: text fields cannot be blank or whitespace only.
select throws_ok(
  $$ update public.clients set business_name = '   ' where id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'a whitespace-only business_name is rejected'
);
select throws_ok(
  $$ update public.clients set store_name = '   ' where id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'a whitespace-only store_name is rejected'
);
select throws_ok(
  $$ update public.clients set contact_name = '   ' where id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'a whitespace-only contact_name is rejected'
);
select throws_ok(
  $$ update public.clients set phone = '   ' where id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'a whitespace-only phone is rejected'
);
select throws_ok(
  $$ update public.clients set address = '   ' where id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'a whitespace-only address is rejected'
);
select throws_ok(
  $$ update public.clients set city = '   ' where id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'a whitespace-only city is rejected'
);

-- Clients: one account per business.
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000b');
select throws_ok(
  $$ insert into public.clients (id, business_name, store_name, contact_name, phone, tax_id, address, city, postal_code)
     values ('00000000-0000-0000-0000-00000000000b', 'Other', 'Other', 'Contact', 'x', '20123456789', 'x', 'x', '1425') $$,
  '23505', null, 'a second client with the same tax_id is rejected'
);

-- Own product and variant, so the tests do not depend on seed data.
insert into public.categories (slug, name) values ('orders-test', 'Orders test');
insert into public.products (code, name, category_id)
select 'ORD-1', 'Order product', id from public.categories where slug = 'orders-test';
insert into public.variants (product_id, name)
select id, 'Red' from public.products where code = 'ORD-1';
insert into public.orders (id, client_id)
values ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a');
insert into public.order_items (order_id, product_id, variant_id, product_code, product_name, variant_name, quantity, unit_price)
select '10000000-0000-0000-0000-00000000000a', p.id, v.id, p.code, p.name, v.name, 20, 100
from public.products p join public.variants v on v.product_id = p.id where p.code = 'ORD-1';

-- Orders: a client with orders cannot be deleted.
select throws_ok(
  $$ delete from public.clients where id = '00000000-0000-0000-0000-00000000000a' $$,
  '23503', null, 'a client with orders cannot be deleted'
);

-- Lines: quantity and unit_price are greater than 0.
select throws_ok(
  $$ update public.order_items set quantity = 0 where order_id = '10000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'a quantity of 0 is rejected'
);
select throws_ok(
  $$ update public.order_items set unit_price = 0 where order_id = '10000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'a unit_price of 0 is rejected'
);
select throws_ok(
  $$ update public.order_items set unit_price = -1 where order_id = '10000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'a negative unit_price is rejected'
);

-- Deleting a variant, then its product, keeps the line as it was ordered.
delete from public.variants where name = 'Red' and product_id = (select id from public.products where code = 'ORD-1');
select results_eq(
  $$ select variant_id, variant_name from public.order_items where order_id = '10000000-0000-0000-0000-00000000000a' $$,
  $$ values (null::uuid, 'Red'::text) $$,
  'deleting a variant leaves the line with a null reference and its copied name'
);
delete from public.products where code = 'ORD-1';
select results_eq(
  $$ select product_id, product_code, product_name from public.order_items
     where order_id = '10000000-0000-0000-0000-00000000000a' $$,
  $$ values (null::uuid, 'ORD-1'::text, 'Order product'::text) $$,
  'deleting a product leaves the line with a null reference and its copied data'
);

select * from finish();
rollback;
