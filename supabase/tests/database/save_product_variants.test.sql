begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into public.categories (slug, name) values ('svv-test', 'Save variants test');
insert into public.products (code, name, category_id)
select 'SVV-1', 'SVV-1', id from public.categories where slug = 'svv-test';
insert into public.variants (id, product_id, name, position)
select ('e0000000-0000-4000-8000-00000000000' || v.n)::uuid, id, v.name, v.n
from public.products, (values (1, 'Red'), (2, 'Blue'), (3, 'Green')) as v (n, name) where code = 'SVV-1';

create function pg_temp.save(ids int[], names text[], sold_out boolean[], removed int[]) returns void language sql as $$
  select public.save_product_variants(
    (select id from public.products where code = 'SVV-1'),
    (select coalesce(array_agg(('e0000000-0000-4000-8000-00000000000' || i)::uuid order by o), '{}')
     from unnest(ids) with ordinality as x (i, o)),
    names, sold_out,
    (select coalesce(array_agg(('e0000000-0000-4000-8000-00000000000' || i)::uuid), '{}') from unnest(removed) i)
  );
$$;
create function pg_temp.variants() returns text language sql as $$
  select string_agg(position || ':' || name || case when is_sold_out then '*' else '' end, ' ' order by position)
  from public.variants where product_id = (select id from public.products where code = 'SVV-1');
$$;

insert into auth.users (id, email) values ('d1000000-0000-4000-8000-000000000002', 'svv-admin@example.com');
insert into public.admins (user_id) values ('d1000000-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"d1000000-0000-4000-8000-000000000002","role":"authenticated"}', true);

select pg_temp.save('{4,3,1}', '{Blue,Lime,Red}', '{f,t,f}', '{2}');
select is(
  pg_temp.variants(), '1:Blue 2:Lime* 3:Red',
  'one save deletes, adds with the freed name, renames, marks sold out and reorders'
);
select pg_temp.save('{4,3,1}', '{Blue,Lime,Red}', '{f,t,f}', '{2}');
select is(pg_temp.variants(), '1:Blue 2:Lime* 3:Red', 'saving the same list again changes nothing');

select pg_temp.save('{4,3,1}', '{Red,Lime,Blue}', '{f,t,f}', '{}');
select is(pg_temp.variants(), '1:Red 2:Lime* 3:Blue', 'two variants can swap names');

select pg_temp.save('{1}', '{Blue}', '{f}', '{}');
select is(pg_temp.variants(), '1:Blue 2:Red 3:Lime*', 'the variants the list does not know go last');

select throws_ok(
  $$ select pg_temp.save('{1,4,3}', '{Same,Same,Lime}', '{f,f,f}', '{}') $$,
  '23505', null, 'a repeated name is rejected'
);
select throws_ok(
  $$ select pg_temp.save('{1}', '{" "}', '{f}', '{}') $$, '23514', null, 'a blank name is rejected'
);
select is(pg_temp.variants(), '1:Blue 2:Red 3:Lime*', 'and a rejected save changes nothing');

set local role anon;
select throws_ok(
  $$ select public.save_product_variants(gen_random_uuid(), '{}', '{}', '{}', '{}') $$,
  '42501', null, 'anon cannot save variants'
);

select * from finish();
rollback;
