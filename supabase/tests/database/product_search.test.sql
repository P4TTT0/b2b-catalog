begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

select is(
  (select public.search_text(p) from public.products p where p.code = 'LC-0024'),
  'lapices de colores · x 24 lc-0024',
  'the search text is the name and the code, in lowercase and without accents'
);

select is(
  (select array_agg(p.code order by p.code) from public.products p
   where public.search_text(p) like '%lapices%' and public.search_text(p) like '%colores%'),
  array['LC-0024'],
  'every word must match, accents aside'
);

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(
  (select count(*)::int from public.products p where public.search_text(p) like '%cu-0412%'),
  1,
  'anon can search by code'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000aa","role":"authenticated"}', true);
select isnt_empty('select public.search_text(p) from public.products p', 'authenticated users can read the search text');

select * from finish();
rollback;
