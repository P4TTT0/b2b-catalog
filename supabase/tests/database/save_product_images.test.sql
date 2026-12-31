begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into public.categories (slug, name) values ('img-test', 'Image test');
insert into public.products (code, name, category_id)
select 'IMG-1', 'IMG-1', id from public.categories where slug = 'img-test';
insert into public.product_images (id, product_id, path, position)
select ('d0000000-0000-4000-8000-00000000000' || n)::uuid, id, 'IMG-1/' || n || '.jpg', n
from public.products, generate_series(1, 3) n where code = 'IMG-1';

create function pg_temp.save(ids int[], paths text[], removed int[]) returns setof text language sql as $$
  select public.save_product_images(
    (select id from public.products where code = 'IMG-1'),
    (select coalesce(array_agg(('d0000000-0000-4000-8000-00000000000' || i)::uuid order by o), '{}')
     from unnest(ids) with ordinality as x (i, o)),
    paths,
    (select coalesce(array_agg(('d0000000-0000-4000-8000-00000000000' || i)::uuid), '{}') from unnest(removed) i)
  );
$$;
create function pg_temp.photos() returns text language sql as $$
  select string_agg(position || ':' || path, ' ' order by position) from public.product_images
  where path like 'IMG-1/%';
$$;

-- An admin.
insert into auth.users (id, email) values ('d1000000-0000-4000-8000-000000000001', 'img-admin@example.com');
insert into public.admins (user_id) values ('d1000000-0000-4000-8000-000000000001');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"d1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select results_eq(
  $$ select pg_temp.save('{4,3,1}', array['IMG-1/4.jpg', null, null], '{2}') $$,
  $$ values ('IMG-1/2.jpg') $$,
  'one save adds, deletes and reorders, and returns the files to remove'
);
select is(pg_temp.photos(), '1:IMG-1/4.jpg 2:IMG-1/3.jpg 3:IMG-1/1.jpg', 'the photos follow the list');

select lives_ok(
  $$ select pg_temp.save('{4,3,1}', array['IMG-1/4.jpg', null, null], '{2}') $$,
  'saving the same list again is accepted'
);
select is(pg_temp.photos(), '1:IMG-1/4.jpg 2:IMG-1/3.jpg 3:IMG-1/1.jpg', 'and changes nothing');

select lives_ok($$ select pg_temp.save('{1}', array[null]::text[], '{}') $$, 'a list can miss photos');
select is(
  pg_temp.photos(), '1:IMG-1/1.jpg 2:IMG-1/4.jpg 3:IMG-1/3.jpg', 'the photos the list does not know go last'
);

select throws_ok(
  $$ select public.save_product_images(
       (select id from public.products where code = 'IMG-1'),
       array(select gen_random_uuid() from generate_series(1, 31)),
       array(select 'IMG-1/new-' || n || '.jpg' from generate_series(1, 31) n), '{}') $$,
  '23514', null, 'more than 30 photos are rejected'
);

set local role anon;
select throws_ok(
  $$ select public.save_product_images(gen_random_uuid(), '{}', '{}', '{}') $$,
  '42501', null, 'anon cannot save photos'
);

select * from finish();
rollback;
