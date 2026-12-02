begin;
create extension if not exists pgtap with schema extensions;
select plan(38);

-- An image of the inactive product, inserted before switching role. Its id is kept for the checks.
insert into public.product_images (product_id, path, position)
select id, code || '/1.jpg', 1 from public.products where code = '00977';
select set_config('test.inactive_id', id::text, true) from public.products where code = '00977';

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select is_empty('select 1 from public.product_prices', 'anon cannot read prices');
select throws_ok('select 1 from public.audit_log', '42501', null, 'anon cannot read the audit log');
select is_empty($$ select 1 from public.products where code = '00977' $$, 'anon does not see an inactive product');
select is_empty(
  $$ select 1 from public.variants where product_id = current_setting('test.inactive_id')::uuid $$,
  'anon does not see variants of an inactive product'
);
select is_empty(
  $$ select 1 from public.product_images where product_id = current_setting('test.inactive_id')::uuid $$,
  'anon does not see images of an inactive product'
);
select isnt_empty($$ select 1 from public.products where code = 'CU-0412' $$, 'anon sees an active product');
select isnt_empty(
  $$ select 1 from public.variants $$,
  'anon sees variants of active products'
);
select isnt_empty($$ select 1 from public.product_images $$, 'anon sees images of active products');

-- Writes: an insert is rejected by RLS; an update or delete matches no visible row.
select throws_ok(
  $$ insert into public.categories (slug, name) values ('x', 'X') $$, '42501', null,
  'anon cannot insert categories'
);
select throws_ok(
  $$ insert into public.products (code, name, category_id)
     select 'X-1', 'X', id from public.categories limit 1 $$, '42501', null,
  'anon cannot insert products'
);
select throws_ok(
  $$ insert into public.variants (product_id, name) select id, 'X' from public.products limit 1 $$,
  '42501', null, 'anon cannot insert variants'
);
select throws_ok(
  $$ insert into public.product_images (product_id, path, position)
     select id, 'x/9.jpg', 3 from public.products limit 1 $$, '42501', null,
  'anon cannot insert images'
);
select throws_ok(
  $$ insert into public.product_prices (product_id, price) select id, 1 from public.products limit 1 $$,
  '42501', null, 'anon cannot insert prices'
);
select throws_ok(
  $$ insert into public.audit_log (table_name, row_id, action) values ('x', 'x', 'insert') $$,
  '42501', null, 'anon cannot insert audit log rows'
);

select throws_ok(
  $$ with u as (update public.categories set name = 'X' returning 1), d as (delete from public.categories returning 1)
     select 1 from u union all select 1 from d $$,
  '42501', null, 'anon cannot update or delete categories'
);
select throws_ok(
  $$ with u as (update public.products set name = 'X' returning 1), d as (delete from public.products returning 1)
     select 1 from u union all select 1 from d $$,
  '42501', null, 'anon cannot update or delete products'
);
select throws_ok(
  $$ with u as (update public.variants set name = 'X' returning 1), d as (delete from public.variants returning 1)
     select 1 from u union all select 1 from d $$,
  '42501', null, 'anon cannot update or delete variants'
);
select throws_ok(
  $$ with u as (update public.product_images set position = 4 returning 1), d as (delete from public.product_images returning 1)
     select 1 from u union all select 1 from d $$,
  '42501', null, 'anon cannot update or delete images'
);
select throws_ok(
  $$ with u as (update public.product_prices set price = 1 returning 1), d as (delete from public.product_prices returning 1)
     select 1 from u union all select 1 from d $$,
  '42501', null, 'anon cannot update or delete prices'
);
select throws_ok(
  $$ with u as (update public.audit_log set action = 'update' returning 1), d as (delete from public.audit_log returning 1)
     select 1 from u union all select 1 from d $$,
  '42501', null, 'anon cannot update or delete audit log rows'
);

-- A logged-in user without a clients row has the same access as anon: prices are for approved clients.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

select is_empty('select 1 from public.product_prices', 'authenticated cannot read prices');
select throws_ok('select 1 from public.audit_log', '42501', null, 'authenticated cannot read the audit log');
select is_empty(
  $$ select 1 from public.products where code = '00977' $$,
  'authenticated does not see an inactive product'
);
select is_empty(
  $$ select 1 from public.variants where product_id = current_setting('test.inactive_id')::uuid $$,
  'authenticated does not see variants of an inactive product'
);
select is_empty(
  $$ select 1 from public.product_images where product_id = current_setting('test.inactive_id')::uuid $$,
  'authenticated does not see images of an inactive product'
);
select isnt_empty($$ select 1 from public.products where code = 'CU-0412' $$, 'authenticated sees an active product');

select throws_ok(
  $$ insert into public.categories (slug, name) values ('x', 'X') $$, '42501', null,
  'authenticated cannot insert categories'
);
select throws_ok(
  $$ insert into public.products (code, name, category_id)
     select 'X-1', 'X', id from public.categories limit 1 $$, '42501', null,
  'authenticated cannot insert products'
);
select throws_ok(
  $$ insert into public.variants (product_id, name) select id, 'X' from public.products limit 1 $$,
  '42501', null, 'authenticated cannot insert variants'
);
select throws_ok(
  $$ insert into public.product_images (product_id, path, position)
     select id, 'x/9.jpg', 3 from public.products limit 1 $$, '42501', null,
  'authenticated cannot insert images'
);
select throws_ok(
  $$ insert into public.product_prices (product_id, price) select id, 1 from public.products limit 1 $$,
  '42501', null, 'authenticated cannot insert prices'
);
select throws_ok(
  $$ insert into public.audit_log (table_name, row_id, action) values ('x', 'x', 'insert') $$,
  '42501', null, 'authenticated cannot insert audit log rows'
);

select is_empty(
  $$ with u as (update public.categories set name = 'X' returning 1), d as (delete from public.categories returning 1)
     select 1 from u union all select 1 from d $$,
  'authenticated cannot update or delete categories'
);
select throws_ok(
  $$ with u as (update public.products set name = 'X' returning 1), d as (delete from public.products returning 1)
     select 1 from u union all select 1 from d $$,
  '42501', null, 'authenticated cannot update or delete products'
);
select is_empty(
  $$ with u as (update public.variants set name = 'X' returning 1), d as (delete from public.variants returning 1)
     select 1 from u union all select 1 from d $$,
  'authenticated cannot update or delete variants'
);
select is_empty(
  $$ with u as (update public.product_images set position = 4 returning 1), d as (delete from public.product_images returning 1)
     select 1 from u union all select 1 from d $$,
  'authenticated cannot update or delete images'
);
select throws_ok(
  $$ with u as (update public.product_prices set price = 1 returning 1), d as (delete from public.product_prices returning 1)
     select 1 from u union all select 1 from d $$,
  '42501', null, 'authenticated cannot update or delete prices'
);
select throws_ok(
  $$ with u as (update public.audit_log set action = 'update' returning 1), d as (delete from public.audit_log returning 1)
     select 1 from u union all select 1 from d $$,
  '42501', null, 'authenticated cannot update or delete audit log rows'
);

select * from finish();
rollback;
