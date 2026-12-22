begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

-- Seed users: a0...01 is the admin, c0...04 an approved client.
insert into public.categories (slug, name) values ('sp-test', 'Save product test');
insert into public.products (code, name, category_id, min_quantity, step)
select 'SP-1', 'SP-1', id, 10, 10 from public.categories where slug = 'sp-test';
insert into public.product_prices (product_id, price, sale_price)
select id, 100, null from public.products where code = 'SP-1';
insert into public.variants (product_id, name, position)
select id, 'Blue', 1 from public.products where code = 'SP-1';

-- The admin.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is(
  public.save_product('SP-1', 'Shown', 'Text', 20, 10, null, null, true, true, 80),
  true,
  'the admin saves the fields, the sold-out state and the sale price'
);
select is(
  (select row(p.display_name, p.description, p.min_quantity, p.is_sold_out, pp.sale_price, v.is_sold_out)::text
   from public.products p
   join public.product_prices pp on pp.product_id = p.id
   join public.variants v on v.product_id = p.id
   where p.code = 'SP-1'),
  '(Shown,Text,20,t,80.00,t)',
  'everything was written, and the variants followed the sold-out state'
);

select is(
  public.save_product('SP-1', 'Shown', 'Text', 20, 10, null, null, null, false, null),
  true,
  'a null state and no sale price change leave them alone'
);
select is(
  (select row(p.is_sold_out, pp.sale_price)::text
   from public.products p join public.product_prices pp on pp.product_id = p.id where p.code = 'SP-1'),
  '(t,80.00)',
  'the state and the sale price were kept'
);

select is(public.save_product('NOPE', 'x', '', 10, 10, null, null, null, false, null), false, 'an unknown code saves nothing');

-- A failing later write undoes the earlier ones.
select throws_ok(
  $$ select public.save_product('SP-1', 'Changed', 'Changed', 20, 10, null, null, false, true, 100) $$,
  '23514', null, 'a sale price that is not under the list price fails'
);
select throws_ok(
  $$ select public.save_product('SP-1', 'Changed', 'Changed', 15, 10, null, null, false, true, 50) $$,
  '23514', null, 'a minimum that is not a multiple of the step fails'
);
select is(
  (select row(p.display_name, p.description, p.is_sold_out, pp.sale_price, v.is_sold_out)::text
   from public.products p
   join public.product_prices pp on pp.product_id = p.id
   join public.variants v on v.product_id = p.id
   where p.code = 'SP-1'),
  '(Shown,Text,t,80.00,t)',
  'after the failures the fields, the sold-out state and the sale price are as they were'
);

-- The end of the offer: written only when asked, like the sale price. The code deployed before it never sends it.
select is(
  public.save_product('SP-1', 'Shown', 'Text', 20, 10, null, null, null, false, null, true, '2099-01-31'),
  true,
  'the admin saves the end of the offer'
);
select is(
  (select row(pp.sale_price, pp.sale_until)::text from public.product_prices pp join public.products p on p.id = pp.product_id where p.code = 'SP-1'),
  '(80.00,2099-01-31)',
  'the end was written and the sale price kept'
);
select is(
  public.save_product('SP-1', 'Shown', 'Text', 20, 10, null, null, null, true, 70),
  true,
  'a call with only the old arguments still works'
);
select is(
  (select row(pp.sale_price, pp.sale_until)::text from public.product_prices pp join public.products p on p.id = pp.product_id where p.code = 'SP-1'),
  '(70.00,2099-01-31)',
  'it changed the sale price and left the end alone'
);
select public.save_product('SP-1', 'Shown', 'Text', 20, 10, null, null, null, true, null);
select is(
  (select pp.sale_until from public.product_prices pp join public.products p on p.id = pp.product_id where p.code = 'SP-1'),
  null,
  'clearing the sale price clears the end too'
);

-- A new price on an offer that already ended starts a new offer; a future end is kept.
select public.save_product('SP-1', 'Shown', 'Text', 20, 10, null, null, null, true, 60);
select public.save_product('SP-1', 'Shown', 'Text', 20, 10, null, null, null, false, null, true, '2000-01-01');
select public.save_product('SP-1', 'Shown', 'Text', 20, 10, null, null, null, true, 55);
select is(
  (select row(pp.sale_price, pp.sale_until)::text from public.product_prices pp join public.products p on p.id = pp.product_id where p.code = 'SP-1'),
  '(55.00,)',
  'a new price without a new end clears an end that is already past'
);
select public.save_product('SP-1', 'Shown', 'Text', 20, 10, null, null, null, true, 50, true, '2099-02-01');
select public.save_product('SP-1', 'Shown', 'Text', 20, 10, null, null, null, true, 45);
select is(
  (select row(pp.sale_price, pp.sale_until)::text from public.product_prices pp join public.products p on p.id = pp.product_id where p.code = 'SP-1'),
  '(45.00,2099-02-01)',
  'a new price keeps a future end'
);
select public.save_product('SP-1', 'Shown', 'Text', 20, 10, null, null, null, true, 40, true, '2000-01-01');
select is(
  (select pp.sale_until from public.product_prices pp join public.products p on p.id = pp.product_id where p.code = 'SP-1'),
  '2000-01-01'::date,
  'a past end sent together with the price is what the admin typed, so it is kept'
);

-- The Ventas 32 columns stay unwritable: the function writes only the admin's columns, and the grants still apply.
select throws_ok($$ update public.products set name = 'Other' where code = 'SP-1' $$,
  '42501', null, 'the admin still cannot change the Ventas 32 name');

-- An approved client.
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
select is(
  public.save_product('SP-1', 'Hacked', '', 10, 10, null, null, false, false, null),
  false,
  'a client saves nothing'
);

-- Anonymous.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok(
  $$ select public.save_product('SP-1', 'Hacked', '', 10, 10, null, null, false, false, null) $$,
  '42501', null, 'anon cannot call it'
);

select * from finish();
rollback;
