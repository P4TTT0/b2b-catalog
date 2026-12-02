begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into public.categories (slug, name) values ('rev-test', 'Review test');
insert into public.products (code, name, category_id)
select 'REV-1', 'REV-1', id from public.categories where slug = 'rev-test';
insert into public.product_reviews (product_id, previous_name)
select id, 'Old name' from public.products where code = 'REV-1';

select throws_ok(
  $$ insert into public.product_reviews (product_id, previous_name)
     select id, '  ' from public.products where code = 'REV-1' $$,
  '23514', null, 'a blank previous name is rejected'
);

-- The admin.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is(
  (select previous_name from public.product_reviews where product_id = (select id from public.products where code = 'REV-1')),
  'Old name',
  'the admin reads the mark'
);
select throws_ok(
  $$ update public.product_reviews set previous_name = 'Other' $$,
  '42501', null, 'the admin cannot rewrite it'
);
select throws_ok(
  $$ insert into public.product_reviews (product_id, previous_name)
     select id, 'New' from public.products where code = 'REV-1' $$,
  '42501', null, 'the admin cannot create it'
);
select lives_ok($$ delete from public.product_reviews $$, 'the admin clears the mark');
select is((select count(*)::int from public.product_reviews), 0, 'and it is gone');

-- An approved client.
reset role;
insert into public.product_reviews (product_id, previous_name)
select id, 'Old name' from public.products where code = 'REV-1';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
select is((select count(*)::int from public.product_reviews), 0, 'a client reads no marks');
select lives_ok($$ delete from public.product_reviews $$, 'a client deleting finds nothing to delete');
reset role;
select is((select count(*)::int from public.product_reviews), 1, 'and the mark is still there');

-- Anonymous.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$ select * from public.product_reviews $$, '42501', null, 'anon cannot read the marks');

select * from finish();
rollback;
