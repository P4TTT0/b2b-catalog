begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into public.categories (slug, name, position) values ('ord-top', 'Ord top', 0);
insert into public.categories (slug, name, parent_id, position)
select s.slug, s.name, c.id, 0
from (values ('ord-a', 'A'), ('ord-b', 'B'), ('ord-c', 'C')) as s (slug, name)
cross join (select id from public.categories where slug = 'ord-top') c;

-- The admin.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select lives_ok(
  $$ select public.set_category_order(
       (select id from public.categories where slug = 'ord-top'),
       array(select id from public.categories where slug in ('ord-c', 'ord-a', 'ord-b')
             order by array_position(array['ord-c', 'ord-a', 'ord-b'], slug))) $$,
  'the admin reorders the subcategories of a category'
);
select results_eq(
  $$ select slug from public.categories where slug in ('ord-a', 'ord-b', 'ord-c') order by position $$,
  $$ values ('ord-c'), ('ord-a'), ('ord-b') $$,
  'the subcategories follow the new order, numbered from 1'
);
select throws_ok(
  $$ select public.set_category_order(
       (select id from public.categories where slug = 'ord-top'),
       array(select id from public.categories where slug = 'ord-a')) $$,
  '23514', null, 'a list that misses a subcategory is rejected'
);
select throws_ok(
  $$ select public.set_category_order(
       null, array(select id from public.categories where slug in ('ord-a', 'ord-b', 'ord-c'))) $$,
  '23514', null, 'the subcategories are not a top level'
);
select lives_ok(
  $$ select public.set_category_order(
       null, array(select id from public.categories where parent_id is null order by position desc, id)) $$,
  'the admin reorders the top-level categories'
);
select is(
  (select position from public.categories where slug = 'ord-top'),
  (select count(*)::int from public.categories where parent_id is null),
  'the one that was first of the reversed list is last'
);

-- Anonymous.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok(
  $$ select public.set_category_order(null, '{}') $$,
  '42501', null, 'anon cannot reorder categories'
);

select * from finish();
rollback;
