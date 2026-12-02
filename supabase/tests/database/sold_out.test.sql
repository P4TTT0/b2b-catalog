begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

-- Seed: OF-AGOT has variants that are all sold out, 00850 has variants with some available, MO-1600 is sold out.
select is(
  (select jsonb_object_agg(p.code, public.sold_out(p)) from public.products p where p.code in ('OF-AGOT', '00850', 'MO-1600', 'CU-0412')),
  '{"OF-AGOT": true, "00850": false, "MO-1600": true, "CU-0412": false}'::jsonb,
  'sold out follows the variants when there are any, and the own flag when there are none'
);

-- The admin.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is(public.set_sold_out('CU-0412', true), true, 'the admin marks a product sold out');
select is(public.set_sold_out('00850', true), true, 'and one that has variants');
select is(
  (select bool_and(public.sold_out(p)) from public.products p where p.code in ('CU-0412', '00850')),
  true,
  'both are sold out'
);
select is(
  (select bool_and(v.is_sold_out) from public.variants v join public.products p on p.id = v.product_id where p.code = '00850'),
  true,
  'and so are the variants of the one that has them'
);
select is(public.set_sold_out('NOPE', false), false, 'an unknown code changes nothing');
select is(public.set_sold_out('00850', false), true, 'the admin marks it available again');
select is(
  (select bool_or(v.is_sold_out) from public.variants v join public.products p on p.id = v.product_id where p.code = '00850'),
  false,
  'marking available again frees the variants too'
);

-- An approved client.
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
select is(public.set_sold_out('MO-1600', false), false, 'a client changes no product');

-- Anonymous.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$ select public.set_sold_out('MO-1600', false) $$, '42501', null,
  'anon cannot call it');

reset role;
select is(
  (select is_sold_out from public.products where code = 'MO-1600'),
  true,
  'the client changed nothing'
);

-- Deleting the last variant keeps the state the variants had.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
delete from public.variants where product_id = (select id from public.products where code = 'OF-AGOT');
select is(
  (select public.sold_out(p) from public.products p where p.code = 'OF-AGOT'),
  true,
  'a sold out product stays sold out when its last variant is deleted'
);
delete from public.variants where product_id = (select id from public.products where code = '00850');
select is(
  (select public.sold_out(p) from public.products p where p.code = '00850'),
  false,
  'an available product stays available when its last variant is deleted'
);
reset role;

select * from finish();
rollback;
