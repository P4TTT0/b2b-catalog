begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into public.products (code, name, category_id)
select p.code, p.name, c.id
from (values ('DN-1', 'ALFA BETA GAMA'), ('DN-2', 'Sin nombre visible')) as p (code, name)
cross join (select id from public.categories limit 1) c;
update public.products set display_name = 'Zeta alfa' where code = 'DN-1';

select is(
  (select public.shown_name(p) from public.products p where p.code = 'DN-1'),
  'Zeta alfa',
  'the shown name is the display name when there is one'
);
select is(
  (select public.shown_name(p) from public.products p where p.code = 'DN-2'),
  'Sin nombre visible',
  'the shown name is the original name without a display name'
);

select throws_ok(
  $$ update public.products set display_name = '  ' where code = 'DN-2' $$,
  '23514', null, 'a blank display name is rejected'
);

select is(
  (select public.search_text(p) from public.products p where p.code = 'DN-1'),
  'zeta alfa alfa beta gama dn-1',
  'the search text holds the display name, the original name and the code'
);

-- The search arrives as PostgREST does it: in the request headers.
create function pg_temp.rank_for(search text, code text)
returns integer
language sql
as $$
  select set_config('request.headers', json_build_object('x-catalog-search', search)::text, true);
  select public.match_rank(p) from public.products p where p.code = rank_for.code;
$$;

select is(pg_temp.rank_for('zeta', 'DN-1'), 1, 'the shown name ranks: it starts with the search');
select is(pg_temp.rank_for('alfa', 'DN-1'), 2, 'the shown name ranks: a word of it starts with the search');
select is(pg_temp.rank_for('beta', 'DN-1'), 3, 'a match only in the original name ranks last');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(
  (select public.shown_name(p) from public.products p where p.code = 'DN-1'),
  'Zeta alfa',
  'anon reads the shown name'
);

select * from finish();
rollback;
