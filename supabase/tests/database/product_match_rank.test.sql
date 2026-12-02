begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

-- The search arrives as PostgREST does it: in the request headers.
create function pg_temp.rank_for(search text, code text)
returns integer
language sql
as $$
  select set_config('request.headers', json_build_object('x-catalog-search', search)::text, true);
  select public.match_rank(p) from public.products p where p.code = rank_for.code;
$$;

select is(pg_temp.rank_for('cu-0412', 'CU-0412'), 0, 'the exact code ranks first');

select is(
  array[pg_temp.rank_for('la', 'LC-0024'), pg_temp.rank_for('la', 'TE-1200')],
  array[1, 3],
  'a name that starts with the search ranks before the search inside a word ("Lápices" before "escoLAres")'
);

select is(pg_temp.rank_for('lapices', 'LC-0024'), 1, 'accents aside, like the search itself');

select is(
  pg_temp.rank_for('colores', 'LC-0024'),
  2,
  'a word of the name that starts with the search ranks after a name that does'
);

select is(pg_temp.rank_for('ores', 'LC-0024'), 3, 'the search inside a word ranks last');

select set_config('request.headers', '{}', true);
select is(
  (select public.match_rank(p) from public.products p where p.code = 'LC-0024'),
  0,
  'without a search every product ranks the same'
);

select is(
  array[pg_temp.rank_for('%', 'LC-0024'), pg_temp.rank_for('l(a', 'LC-0024')],
  array[0, 1],
  'a header with wildcards or regex symbols is stripped to letters, digits, dashes and spaces'
);

-- Products the seed does not have; the test rolls them back.
insert into public.products (code, name, rubro_code, rubro_name, subrubro_code, subrubro_name)
values
  ('RK-0001', 'AGENDA RY 15X21 DIARIA', '01', 'Libreria', '01', 'Agendas'),
  ('RK-0002', 'BROCHES IMPORTA 24/6 X 1000', '01', 'Libreria', '02', 'Broches'),
  ('RK-0003', 'CUADERNO TAPA DURA 3-4 HOJAS', '01', 'Libreria', '03', 'Cuadernos');

select is(
  array[pg_temp.rank_for('agenda 15x21', 'RK-0001'), pg_temp.rank_for('ry agenda', 'RK-0001'), pg_temp.rank_for('genda 15x21', 'RK-0001')],
  array[1, 2, 3],
  'words that are not contiguous rank 1 when the name starts with the first, 2 at word starts, 3 inside a word'
);

select is(pg_temp.rank_for('24 6', 'RK-0002'), 2, 'a "24/6" name ranks for the words "24" and "6"');
select is(pg_temp.rank_for('3-4', 'RK-0003'), 2, 'a dashed number keeps its rank');
select is(pg_temp.rank_for('cuaderno 3-4', 'RK-0003'), 1, 'a dashed number after the first word keeps the name rank');
select is(pg_temp.rank_for('  agenda   15x21 ', 'RK-0001'), 1, 'extra spaces are ignored');

select is(
  array[pg_temp.rank_for('0123', '00123'), pg_temp.rank_for('123', '00123'), pg_temp.rank_for('00123', '00123')],
  array[0, 0, 0],
  'the code matches ignoring leading zeros'
);

select is(pg_temp.rank_for('123 goma', '00123'), 3, 'the code is exact only as the single word; with more words it is just part of the match');

select set_config('request.headers', '', true);
select is(
  (select public.match_rank(p) from public.products p where p.code = 'LC-0024'),
  0,
  'an empty request.headers is no search, not an error'
);

select is(pg_temp.rank_for('0', 'RK-0001'), 3, 'a lone zero is not a code');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(pg_temp.rank_for('la', 'LC-0024'), 1, 'anon can rank its search');

select * from finish();
rollback;
