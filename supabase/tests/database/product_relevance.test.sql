begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

-- Seed: available products on sale rank 0, current news 1, an expired novelty and the rest 2. Sold-out ones rank 3 to 5
-- in the same order: OF-AGOT is on sale with every variant sold out, MO-1600 new and sold out.
select is(
  (select jsonb_object_agg(p.code, public.relevance(p)) from public.products p where p.is_active),
  '{"CU-0412": 0, "RS-0206": 0, "TE-1200": 0, "CI-1830": 0, "OF-0804": 0,
    "AG-2705": 1, "LC-0024": 1, "GE-0004": 1,
    "NV-0001": 2, "00123": 2, "00850": 2,
    "OF-AGOT": 3, "MO-1600": 4}'::jsonb,
  'available products rank before sold-out ones, each on sale first, new second, the rest last'
);

select is(
  (select public.relevance(p) from public.products p where p.code = '00850'),
  2,
  'a product with some variants sold out is still available'
);

update public.products set is_sold_out = true where code = '00123';
select is(
  (select public.relevance(p) from public.products p where p.code = '00123'),
  5,
  'a sold-out product that is neither on sale nor new ranks last'
);
update public.products set is_sold_out = false where code = '00123';

-- A product with variants follows them, not its own flag.
update public.products set is_sold_out = true where code = '00850';
select is(
  (select public.relevance(p) from public.products p where p.code = '00850'),
  2,
  'a product with an available variant is available whatever its own flag'
);

update public.products set new_until = current_date + 5 where code = 'CU-0412';
select is(
  (select public.relevance(p) from public.products p where p.code = 'CU-0412'),
  0,
  'a product both on sale and new ranks as on sale'
);

update public.products set new_until = (now() at time zone 'America/Argentina/Buenos_Aires')::date where code = '00123';
select is(
  (select public.relevance(p) from public.products p where p.code = '00123'),
  1,
  'a product new until today in Argentina is still new'
);

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(
  (select public.relevance(p) from public.products p order by public.relevance(p), p.code limit 1),
  0,
  'anon can order by relevance'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000aa","role":"authenticated"}', true);
select isnt_empty('select public.relevance(p) from public.products p', 'authenticated users can read the relevance');

select * from finish();
rollback;
