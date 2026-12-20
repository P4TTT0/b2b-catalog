begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

-- An approved client. Ids, tax id and codes the seed does not use.
insert into auth.users (id) values ('00000000-0000-0000-0000-000000000e10');
insert into public.clients (id, business_name, store_name, contact_name, phone, tax_id, address, city, postal_code, status)
values ('00000000-0000-0000-0000-000000000e10', 'Business', 'Store', 'Contact', '11 5555 0000', '20000000610', 'Calle 1', 'CABA', '1425', 'approved');

-- Every product costs 100 and is on sale for 60. EXP-1 ended yesterday, EXP-2 ends today, EXP-3 never ends, EXP-4 ends
-- tomorrow, all in Argentine days.
insert into public.categories (slug, name) values ('exp-test', 'Sale expiry test');
insert into public.products (code, name, category_id, min_quantity, step)
select code, code, c.id, 1, 1
from unnest(array['EXP-1', 'EXP-2', 'EXP-3', 'EXP-4']) as code
cross join public.categories c where c.slug = 'exp-test';
insert into public.product_prices (product_id, price, sale_price, sale_until)
select p.id, 100, 60,
  case p.code
    when 'EXP-1' then (now() at time zone 'America/Argentina/Buenos_Aires')::date - 1
    when 'EXP-2' then (now() at time zone 'America/Argentina/Buenos_Aires')::date
    when 'EXP-4' then (now() at time zone 'America/Argentina/Buenos_Aires')::date + 1
  end
from public.products p where p.code like 'EXP-%';

select is(
  (select jsonb_object_agg(p.code, public.discount_percent(p)) from public.products p where p.code like 'EXP-%'),
  '{"EXP-1": null, "EXP-2": 40, "EXP-3": 40, "EXP-4": 40}'::jsonb,
  'an expired offer has no percentage; one that ends today, never or later still has it'
);
select is(
  (select public.relevance(p) from public.products p where p.code = 'EXP-1'),
  2,
  'an expired offer no longer ranks as on sale'
);
select is(
  (select public.relevance(p) from public.products p where p.code = 'EXP-2'),
  0,
  'an offer that ends today still ranks as on sale'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000e10","role":"authenticated"}', true);

select is(
  (select jsonb_object_agg(p.code, public.price_to_pay(p)) from public.products p where p.code like 'EXP-%'),
  '{"EXP-1": 100, "EXP-2": 60, "EXP-3": 60, "EXP-4": 60}'::jsonb,
  'price_to_pay ignores an expired offer'
);
select is(
  (select jsonb_object_agg(p.code, pp.active_sale_price) from public.products p join public.product_prices pp on pp.product_id = p.id where p.code like 'EXP-%'),
  '{"EXP-1": null, "EXP-2": 60, "EXP-3": 60, "EXP-4": 60}'::jsonb,
  'the active sale price is null once the offer ended, and counts the last day'
);

do $$
begin
  perform public.add_to_cart('EXP-1', null, 1);
  perform public.add_to_cart('EXP-2', null, 1);
  perform public.add_to_cart('EXP-3', null, 1);
  perform public.add_to_cart('EXP-4', null, 1);
end;
$$;
select lives_ok($$ select set_config('test.order_id', public.send_order()::text, true) $$, 'the client sends the cart');
select results_eq(
  $$ select product_code, unit_price from public.order_items where order_id = current_setting('test.order_id')::uuid order by product_code $$,
  $$ values ('EXP-1', 100.00::numeric(12, 2)), ('EXP-2', 60.00::numeric(12, 2)), ('EXP-3', 60.00::numeric(12, 2)), ('EXP-4', 60.00::numeric(12, 2)) $$,
  'an expired offer is charged at the list price, and the rest at the sale price'
);

-- The row policy filters a client's update out, as it does for sale_price: no error, nothing changes.
update public.product_prices set sale_until = null where product_id = (select id from public.products where code = 'EXP-4');
reset role;
select is(
  (select pp.sale_until from public.product_prices pp join public.products p on p.id = pp.product_id where p.code = 'EXP-4'),
  (now() at time zone 'America/Argentina/Buenos_Aires')::date + 1,
  'a client cannot change the end of an offer'
);

-- Whatever drops the sale price (the admin, the Ventas 32 sync) drops its end too.
update public.product_prices set sale_price = null where product_id = (select id from public.products where code = 'EXP-4');
select is(
  (select pp.sale_until from public.product_prices pp join public.products p on p.id = pp.product_id where p.code = 'EXP-4'),
  null,
  'an offer that is removed leaves no end date behind'
);

select is(
  (select count(*)::int from pg_proc where proname = 'save_product' and pronamespace = 'public'::regnamespace),
  1,
  'only one version of save_product exists, so a call with the old arguments is not ambiguous'
);

select * from finish();
rollback;
