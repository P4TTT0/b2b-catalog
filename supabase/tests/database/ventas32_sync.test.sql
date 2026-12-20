begin;
create extension if not exists pgtap with schema extensions;
select plan(42);

-- Seed users: a0...01 is the admin, c0...04 an approved client.
insert into public.categories (slug, name) values ('vs-test', 'Ventas 32 sync test');
insert into public.products (code, name, category_id)
select c.code, c.code, k.id
from (values ('VS-1'), ('VS-2'), ('VS-3'), ('VS-4'), ('VS-5'), ('vs-6'), ('VS-8'), ('VS-9')) as c (code), public.categories k
where k.slug = 'vs-test';
insert into public.product_prices (product_id, price, sale_price)
select p.id, v.price, v.sale
from (values ('VS-1', 100, null), ('VS-2', 500, null), ('VS-3', 1000, 800), ('VS-4', 1000, 900), ('VS-5', 1000, 500), ('VS-8', 1000, 999), ('VS-9', 200, null)) as v (code, price, sale)
join public.products p on p.code = v.code;
update public.product_prices set sale_until = case when p.code = 'VS-3' then '2099-01-01'::date else '2000-01-01'::date end
from public.products p
where p.id = product_id and p.code in ('VS-3', 'VS-4');

-- The current products as the sync would send them, so the price tests leave the products as they are.
create function public.test_current_products(p_missing text[] default '{}') returns jsonb language sql as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', code, 'name', name, 'rubro_code', rubro_code, 'rubro_name', rubro_name,
    'subrubro_code', subrubro_code, 'subrubro_name', subrubro_name, 'is_listed', is_listed)), '[]') from public.products where code <> all (p_missing)
$$;

set local role service_role;

select is(
  public.apply_ventas32_sync(
  public.test_current_products(),
  '[{"code":"VS-1","price":150.5},
    {"code":"VS-2","price":500},
    {"code":"VS-3","price":1500},
    {"code":"VS-4","price":950},
    {"code":"VS-5","price":1001},
    {"code":"VS-6","price":70},
    {"code":"VS-0","price":10},
    {"code":"NOPE-1","price":10},
    {"code":"VS-7","price":0},
    {"code":"vs-1","price":160},
    {"code":"VS-8","price":2},
    {"code":"VS-9","price":250}]'::jsonb,
  0,
  0,
  2,
  3
),
  '{"products_created": 0, "products_updated": 0, "products_renamed": 0, "products_unlisted": 0, "product_duplicates": 0, "product_invalid_rows": 0, "updated": 7, "unchanged": 1, "unknown": 2, "zero_prices": 1, "duplicates": 2, "invalid_rows": 3}'::jsonb,
  'the counts say what the sync did'
);
select is(
  (select price from public.product_prices pp join public.products p on p.id = pp.product_id where p.code = 'VS-1'),
  160::numeric, 'a changed price is updated, and when two codes differ only in case the last one wins'
);
select is(
  (select price from public.product_prices pp join public.products p on p.id = pp.product_id where p.code = 'vs-6'),
  70::numeric, 'a product without a price row gets one, and the code matches ignoring case'
);
select is(
  (select count(*)::int from public.audit_log where table_name = 'product_prices' and action = 'update' and row_id = (select id::text from public.products where code = 'VS-2')),
  0, 'an unchanged price is not rewritten, so the audit trail stays clean'
);
select is(
  (select sale_price from public.product_prices pp join public.products p on p.id = pp.product_id where p.code = 'VS-3'),
  1200::numeric, 'a sale keeps its percentage when the price goes up'
);
select is(
  (select sale_price from public.product_prices pp join public.products p on p.id = pp.product_id where p.code = 'VS-4'),
  855::numeric, 'a sale keeps its percentage when the price goes down, in whole pesos'
);
select is(
  (select array_agg(pp.sale_until order by p.code) from public.product_prices pp join public.products p on p.id = pp.product_id where p.code in ('VS-3', 'VS-4')),
  array['2099-01-01', '2000-01-01']::date[], 'rescaling a sale leaves its end alone, even a past one, so an ended offer stays ended'
);
select is(
  (select sale_price from public.product_prices pp join public.products p on p.id = pp.product_id where p.code = 'VS-5'),
  501::numeric, 'the recalculated sale is rounded to whole pesos'
);
select is(
  (select sale_price from public.product_prices pp join public.products p on p.id = pp.product_id where p.code = 'VS-8'),
  null, 'a sale that would reach the new price is dropped'
);
select is(
  (select price from public.product_prices pp join public.products p on p.id = pp.product_id where p.code = 'VS-9'),
  250::numeric, 'a price without a sale changes freely'
);
select is(
  (select sale_price from public.product_prices pp join public.products p on p.id = pp.product_id where p.code = 'VS-1'),
  null, 'a product without a sale stays without one'
);
select is(
  (select count(*)::int from public.product_prices pp join public.products p on p.id = pp.product_id where p.code = 'VS-7'),
  0, 'a price of 0 is skipped'
);
select is(
  (select unknown_codes from public.ventas32_syncs order by id desc limit 1),
  array['NOPE-1', 'VS-0'],
  'the codes that match no product are recorded'
);

-- A price so low that the sale would not stay under it drops the sale.
select public.apply_ventas32_sync(public.test_current_products(), '[{"code":"VS-3","price":0.4}]'::jsonb, 0, 0, 0, 0);
select is(
  (select sale_price from public.product_prices pp join public.products p on p.id = pp.product_id where p.code = 'VS-3'),
  null, 'a sale that rounds to 0 is dropped'
);

select public.record_ventas32_failure('The file changed while it was read');
select is(
  (select error from public.ventas32_syncs order by id desc limit 1),
  'The file changed while it was read', 'a failed attempt is recorded with its reason'
);

reset role;
create table public.test_touched (product_id uuid);
create function public.test_track_touch() returns trigger language plpgsql as $$ begin insert into public.test_touched values (new.id); return new; end $$;
create trigger test_touch after update on public.products for each row execute function public.test_track_touch();
grant all on public.test_touched to service_role;

insert into public.products (code, name, rubro_code, rubro_name, subrubro_code, subrubro_name, is_listed, category_id, display_name, description, min_quantity, step, is_sold_out, new_until)
select c.code, c.name, '1', 'Rubro', '2', 'Subrubro', true, k.id, 'Mine', 'Described', 20, 20, true, date '2030-01-01'
from (values ('PS-A', 'Old A'), ('PS-B', 'Same B'), ('PS-C', 'Gone C'), ('PS-R', 'Second name')) as c (code, name), public.categories k
where k.slug = 'vs-test';
insert into public.product_reviews (product_id, previous_name) select id, 'First name' from public.products where code = 'PS-R';

set local role service_role;
-- The rest of the products are sent as they are, so only PS-C is missing from the file.
select public.apply_ventas32_sync(
  public.test_current_products(array['PS-C']) || '[{"code":"PS-A","name":"New A","rubro_code":"5","rubro_name":"R5","subrubro_code":"6","subrubro_name":"S6","is_listed":false},
    {"code":"PS-B","name":"Same B","rubro_code":"1","rubro_name":"Rubro","subrubro_code":"2","subrubro_name":"Subrubro","is_listed":true},
    {"code":"ps-r","name":"Third name","rubro_code":"1","rubro_name":"Rubro","subrubro_code":"2","subrubro_name":"Subrubro","is_listed":true},
    {"code":"PS-N","name":"Brand new","rubro_code":"3","rubro_name":"R3","subrubro_code":"4","subrubro_name":"S4","is_listed":true}]'::jsonb,
  '[{"code":"PS-N","price":99}]'::jsonb,
  1, 2, 0, 0
);

select is(
  (select (products_created, products_updated, products_renamed, product_duplicates, product_invalid_rows)::text from public.ventas32_syncs order by id desc limit 1),
  '(1,2,2,1,2)', 'the product counts are recorded: created, updated, renamed, duplicates, invalid rows'
);
select is((select products_unlisted from public.ventas32_syncs order by id desc limit 1), 1, 'products absent from the file are counted as unlisted');
select is(
  (select (category_id, min_quantity, step, is_active, rubro_code, rubro_name, subrubro_code, subrubro_name)::text from public.products where code = 'PS-N'),
  '(,1,1,f,3,R3,4,S4)', 'a new product arrives without category, with minimum and step 1, and is not shown'
);
select is(
  (select (name, rubro_code, rubro_name, subrubro_code, subrubro_name, is_listed)::text from public.products where code = 'PS-A'),
  '("New A",5,R5,6,S6,f)', 'an existing product gets the Ventas 32 fields'
);
select is(
  (select (display_name, description, min_quantity, step, is_sold_out, new_until)::text from public.products where code = 'PS-A'),
  '(Mine,Described,20,20,t,2030-01-01)', 'the fields of the admin are never touched'
);
select ok(
  (select category_id is not null from public.products where code = 'PS-A') and (select category_id is null from public.products where code = 'PS-N'),
  'the category is never written'
);
select is(
  (select count(*)::int from public.test_touched t join public.products p on p.id = t.product_id where p.code = 'PS-B'),
  0, 'a product that did not change is not rewritten'
);
select is(
  (select previous_name from public.product_reviews r join public.products p on p.id = r.product_id where p.code = 'PS-A'),
  'Old A', 'a renamed product is marked for review with its old name'
);
select is(
  (select previous_name from public.product_reviews r join public.products p on p.id = r.product_id where p.code = 'PS-R'),
  'First name', 'a product already marked keeps the first previous name, and codes match ignoring case'
);
select is(
  (select count(*)::int from public.product_reviews r join public.products p on p.id = r.product_id where p.code in ('PS-B', 'PS-N')),
  0, 'an unchanged or new product is not marked for review'
);
select is((select is_listed from public.products where code = 'PS-C'), false, 'a product absent from the file is unlisted, not deleted');
select is(
  (select price from public.product_prices pp join public.products p on p.id = pp.product_id where p.code = 'PS-N'),
  99::numeric, 'a product created by the sync gets its price in the same call'
);

-- A file that would unlist more than 20 products and more than 5% of the listed ones is refused, whether it drops them
-- or keeps them with is_listed false.
reset role;
insert into public.products (code, name) select 'TG-' || n, 'Guard ' || n from generate_series(1, 500) n;
set local role service_role;

select throws_ok(
  $q$ select public.apply_ventas32_sync('[]'::jsonb, '[]'::jsonb, 0, 0, 0, 0) $q$,
  'V3201', null, 'a file that would unlist almost everything is refused'
);
select lives_ok(
  $q$ select public.apply_ventas32_sync(
    public.test_current_products((select array_agg(code) from (select code from public.products where code like 'TG-%' and is_listed order by code limit 21) x)),
    '[]'::jsonb, 0, 0, 0, 0) $q$,
  'more than 20 missing products are fine while they stay under 5% of the listed ones'
);
select throws_ok(
  $q$ select public.apply_ventas32_sync(
    public.test_current_products((select array_agg(code) from (select code from public.products where code like 'TG-%' and is_listed order by code limit 60) x)),
    '[]'::jsonb, 0, 0, 0, 0) $q$,
  'V3201', 'Refusing to unlist 60 products that the file drops or marks as not listed', 'more than 20 missing products and over 5% of the listed ones is refused with its reason'
);
select throws_ok(
  $q$ select public.apply_ventas32_sync(
    (select jsonb_agg(case when e.value ->> 'code' in (
        select code from public.products where code like 'TG-%' and is_listed order by code limit 60
      ) then jsonb_set(e.value, '{is_listed}', 'false') else e.value end)
     from jsonb_array_elements(public.test_current_products()) e),
    '[]'::jsonb, 0, 0, 0, 0) $q$,
  'V3201', 'Refusing to unlist 60 products that the file drops or marks as not listed', 'products kept in the file with is_listed false count toward the guard'
);
-- The guard dedupes like the write: of two rows for the same code, ignoring case, the last one wins.
select throws_ok(
  $q$ select public.apply_ventas32_sync(
    public.test_current_products() || (
      select jsonb_agg(jsonb_set(jsonb_set(e.value, '{code}', to_jsonb(lower(e.value ->> 'code'))), '{is_listed}', 'false'))
      from jsonb_array_elements(public.test_current_products()) e
      where e.value ->> 'code' in (select code from public.products where code like 'TG-%' and is_listed order by code limit 60)
    ),
    '[]'::jsonb, 0, 0, 0, 0) $q$,
  'V3201', 'Refusing to unlist 60 products that the file drops or marks as not listed', 'a later row with is_listed false wins over an earlier one, whatever the case'
);
select lives_ok(
  $q$ select public.apply_ventas32_sync(
    (select jsonb_agg(jsonb_set(e.value, '{is_listed}', 'false')) from jsonb_array_elements(public.test_current_products()) e)
    || public.test_current_products(),
    '[]'::jsonb, 0, 0, 0, 0) $q$,
  'a later listed row wins over an earlier unlisted one, so nothing is unlisted'
);
reset role;
update public.products set is_listed = false where code like 'TG-%' and substring(code from 4)::int > 30;
set local role service_role;
select lives_ok(
  $q$ select public.apply_ventas32_sync(
    public.test_current_products((select array_agg(code) from (select code from public.products where code like 'TG-%' and is_listed order by code limit 20) x)),
    '[]'::jsonb, 0, 0, 0, 0) $q$,
  '20 missing products are always accepted, whatever share of the listed ones they are'
);

reset role;
update public.ventas32_syncs set received_at = now() - interval '31 days' where id = (select min(id) from public.ventas32_syncs);
set local role service_role;
select public.record_ventas32_failure('another');
select is(
  (select count(*)::int from public.ventas32_syncs where received_at < now() - interval '30 days'),
  0, 'rows older than 30 days are deleted on insert'
);

select ok(
  not has_function_privilege('anon', 'public.apply_ventas32_sync(jsonb, jsonb, int, int, int, int)', 'execute')
  and not has_function_privilege('authenticated', 'public.apply_ventas32_sync(jsonb, jsonb, int, int, int, int)', 'execute')
  and not has_function_privilege('anon', 'public.record_ventas32_failure(text)', 'execute')
  and not has_function_privilege('authenticated', 'public.record_ventas32_failure(text)', 'execute')
  and has_function_privilege('service_role', 'public.apply_ventas32_sync(jsonb, jsonb, int, int, int, int)', 'execute'),
  'only service_role runs the sync functions'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
select is((select count(*)::int from public.ventas32_syncs), 0, 'a client reads no syncs');
select throws_ok(
  $$ insert into public.ventas32_syncs (ok, error) values (false, 'x') $$,
  '42501', null, 'nobody writes syncs through the API'
);

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select ok((select count(*) from public.ventas32_syncs) > 0, 'the admin reads the syncs');

set local role anon;
select throws_ok($$ select count(*) from public.ventas32_syncs $$, '42501', null, 'anon cannot read the syncs');

select throws_ok($$ select count(*) from public.ventas32_alert_state $$, '42501', null, 'anon cannot read the alert state');
set local role authenticated;
select throws_ok(
  $$ insert into public.ventas32_alert_state (sent_at) values (now()) $$,
  '42501', null, 'a client cannot write the alert state'
);

select * from finish();
rollback;
