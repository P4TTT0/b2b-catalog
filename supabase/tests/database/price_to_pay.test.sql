begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

-- Users: a approved client, c pending, f admin. Ids and tax ids the seed does not use.
insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000c'),
  ('00000000-0000-0000-0000-00000000000f');
insert into public.clients (id, business_name, store_name, contact_name, phone, tax_id, address, city, postal_code, status)
select id, 'Business', 'Store', 'Contact', '11 5555 0000', '2000000000' || row_number() over (order by id), 'Calle 1', 'CABA', '1425',
  case right(id::text, 1) when 'c' then 'pending' else 'approved' end
from auth.users where id::text in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-00000000000f');

-- PTP-1 on sale, PTP-2 at its regular price, PTP-3 without a price row, PTP-OFF inactive with a price.
insert into public.categories (slug, name) values ('ptp-test', 'Price to pay test');
insert into public.products (code, name, category_id, is_listed)
select p.code, p.code, c.id, p.is_listed
from (values ('PTP-1', true), ('PTP-2', true), ('PTP-3', true), ('PTP-OFF', false)) as p (code, is_listed)
cross join public.categories c where c.slug = 'ptp-test';
select set_config('test.inactive_id', id::text, true) from public.products where code = 'PTP-OFF';
insert into public.product_prices (product_id, price, sale_price)
select pr.id, v.price, v.sale_price
from (values ('PTP-1', 1000.00, 800.00), ('PTP-2', 900.00, null::numeric), ('PTP-OFF', 500.00, null)) as v (code, price, sale_price)
join public.products pr on pr.code = v.code;

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok(
  $$ select public.price_to_pay(p) from public.products p where p.code = 'PTP-1' $$,
  '42501', null, 'anon cannot call price_to_pay'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select is(
  (select count(public.price_to_pay(p)) from public.products p where p.category_id = (select id from public.categories where slug = 'ptp-test')),
  0::bigint,
  'a pending client gets no price, so no order'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is(
  (select public.price_to_pay(p) from public.products p where p.code = 'PTP-1'),
  800.00,
  'an approved client pays the sale price'
);
select is(
  (select public.price_to_pay(p) from public.products p where p.code = 'PTP-2'),
  900.00,
  'a product without a sale price is paid at its price'
);
select is(
  (select public.price_to_pay(p) from public.products p where p.code = 'PTP-3'),
  null,
  'a product without a price row has no price to pay'
);
select is(
  (select array_agg(p.code order by public.price_to_pay(p) nulls last, p.code)
   from public.products p where p.category_id = (select id from public.categories where slug = 'ptp-test')),
  array['PTP-1', 'PTP-2', 'PTP-3'],
  'ordering by price_to_pay uses the sale price and puts unpriced products last'
);

-- RLS hides an inactive product's price even from an approved client, so a row built from its id (the function
-- trusts only the id) gets null.
select is(
  (select public.price_to_pay(jsonb_populate_record(null::public.products, jsonb_build_object('id', current_setting('test.inactive_id'))))),
  null,
  'an approved client gets no price to pay for an inactive product'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000f","role":"authenticated"}', true);
select is(
  (select public.price_to_pay(p) from public.products p where p.code = 'PTP-1'),
  800.00,
  'the admin reads the price to pay'
);

select * from finish();
rollback;
