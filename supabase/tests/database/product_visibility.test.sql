begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into public.categories (slug, name) values ('vis-a', 'Visibility A'), ('vis-b', 'Visibility B');
insert into public.categories (slug, name, parent_id)
select 'vis-a1', 'Visibility A1', id from public.categories where slug = 'vis-a';

insert into public.products (code, name, category_id)
select 'VIS-1', 'Visibility one', id from public.categories where slug = 'vis-a1';
insert into public.products (code, name, category_id)
select 'VIS-2', 'Visibility two', id from public.categories where slug = 'vis-b';
insert into public.products (code, name, category_id, is_listed)
select 'VIS-OFF', 'Visibility not listed', id, false from public.categories where slug = 'vis-b';
insert into public.products (code, name, rubro_code, rubro_name, subrubro_code, subrubro_name)
values ('VIS-NONE', 'Visibility no category', 'VR', 'Visibility rubro', '1', 'Visibility subrubro');

select is((select is_active from public.products where code = 'VIS-1'), true,
  'a listed product in a subcategory is active');
select is((select is_active from public.products where code = 'VIS-NONE'), false,
  'a listed product without a category is not active, whatever its rubro and subrubro');

update public.products set category_id = (select id from public.categories where slug = 'vis-b')
where code = 'VIS-NONE';
select is((select is_active from public.products where code = 'VIS-NONE'), true,
  'it becomes active once it has a category');

select is((select is_active from public.products where code = 'VIS-OFF'), false,
  'a product that is not listed in Ventas 32 is not active, whatever its category');

update public.products set is_listed = false where code = 'VIS-1';
select is((select is_active from public.products where code = 'VIS-1'), false,
  'unlisting a product deactivates it');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(
  (select array_agg(code order by code) from public.products where code like 'VIS-%'),
  array['VIS-2', 'VIS-NONE'],
  'the public sees only the active products'
);
reset role;

select throws_ok($$ delete from public.categories where slug = 'vis-b' $$,
  '23503', null, 'a category with products cannot be deleted');
select throws_ok($$ delete from public.categories where slug = 'vis-a' $$,
  '23503', null, 'a category with subcategories cannot be deleted');

select * from finish();
rollback;
