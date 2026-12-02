begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

-- Content checks run as the table owner, because anon cannot see inactive products.
select is(
  (select jsonb_object_agg(p.code, public.discount_percent(p)) from public.products p where public.discount_percent(p) is not null),
  '{"CU-0412": 18, "RS-0206": 15, "TE-1200": 13, "CI-1830": 20, "OF-0804": 19, "OF-AGOT": 25}'::jsonb,
  'only active products with a sale price have a percentage, rounded down (19.6% gives 19)'
);

select is(
  (select public.discount_percent(p) from public.products p where p.code = 'OF-0804'),
  19,
  'an active product on sale gets its percentage rounded down'
);

select ok(
  (select public.discount_percent(p) is null from public.products p
    where p.is_active and not exists (select 1 from public.product_prices pp where pp.product_id = p.id and pp.sale_price is not null)
    limit 1),
  'an active product not on sale has no percentage'
);

update public.product_prices set sale_price = price * 0.995
  where product_id = (select id from public.products where code = 'CU-0412');
select is(
  (select public.discount_percent(p) from public.products p where p.code = 'CU-0412'),
  null,
  'a discount under 1% has no percentage, so the product does not show "-0%"'
);

update public.products set is_listed = false where code = 'OF-0804';
select is(
  (select public.discount_percent(p) from public.products p where p.code = 'OF-0804'),
  null,
  'an inactive product has no percentage'
);

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select is_empty('select 1 from public.product_prices', 'anon still cannot read prices');
select isnt_empty('select 1 from public.products p where public.discount_percent(p) is not null', 'anon can read the percentages');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000aa","role":"authenticated"}', true);
select isnt_empty('select 1 from public.products p where public.discount_percent(p) is not null', 'authenticated users can read the percentages');

select * from finish();
rollback;
