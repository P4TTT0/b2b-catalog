begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into public.categories (slug, name) values ('var-test', 'Variant test');
insert into public.products (code, name, category_id)
select 'VAR-1', 'VAR-1', id from public.categories where slug = 'var-test';
insert into public.variants (product_id, name, position)
select id, v.name, 0 from public.products, (values ('Red'), ('Blue'), ('Green')) as v (name) where code = 'VAR-1';

-- The admin.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select lives_ok(
  $$ select public.set_variant_order(
       (select id from public.products where code = 'VAR-1'),
       array(select id from public.variants where name in ('Green', 'Red', 'Blue')
             order by array_position(array['Green', 'Red', 'Blue'], name))) $$,
  'the admin reorders the variants of a product'
);
select results_eq(
  $$ select name from public.variants
     where product_id = (select id from public.products where code = 'VAR-1') order by position $$,
  $$ values ('Green'), ('Red'), ('Blue') $$,
  'the variants follow the new order, numbered from 1'
);
select throws_ok(
  $$ select public.set_variant_order(
       (select id from public.products where code = 'VAR-1'),
       array(select id from public.variants where name = 'Red')) $$,
  '23514', null, 'a list that misses a variant is rejected'
);
select throws_ok(
  $$ insert into public.variants (product_id, name) select id, 'Red' from public.products where code = 'VAR-1' $$,
  '23505', null, 'a product cannot have two variants with the same name'
);

-- Anonymous.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok(
  $$ select public.set_variant_order(gen_random_uuid(), '{}') $$,
  '42501', null, 'anon cannot reorder variants'
);

select * from finish();
rollback;
