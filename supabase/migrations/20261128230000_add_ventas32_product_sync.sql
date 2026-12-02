-- The Ventas 32 sync now carries the products too, and prices only make sense once their product exists,
-- so both are applied by one function in one transaction. It replaces apply_ventas32_prices.
drop function public.apply_ventas32_prices(jsonb, int, int);

alter table public.ventas32_syncs
  add column products_created int not null default 0,
  add column products_updated int not null default 0,
  -- Products whose name changed: each one is marked for review.
  add column products_renamed int not null default 0,
  -- Products that were listed and are no longer in the file.
  add column products_unlisted int not null default 0,
  add column product_duplicates int not null default 0,
  add column product_invalid_rows int not null default 0;

comment on column public.ventas32_syncs.unknown_codes is 'Codes with a price in Ventas 32 that are not in its article file.';

-- Applies the articles and the list prices of Ventas 32 in one transaction.
-- p_products is a json array of {code, name, rubro_code, rubro_name, subrubro_code, subrubro_name, is_listed} and
-- p_prices one of {code, price}; the server already normalized the codes. The duplicate and invalid counts are what
-- the server found while reading (it keeps the latest duplicate and skips the invalid rows).
-- Products match by code ignoring case. A new one is created without category, with minimum and step 1. An existing
-- one only gets the fields Ventas 32 owns (name, rubro and subrubro, is_listed) and only when something changed, so
-- audit_log holds real changes. When the name changes the old one goes to product_reviews, keeping the first one if
-- the product is already marked: it is the one the admin last saw. A product missing from the file, or present with
-- is_listed false, is unlisted, never deleted: José reuses codes and the admin's photos and data must survive. José
-- never deletes articles, so a file that would unlist more than 20 products and more than 5% of the listed ones, by
-- either way, is not trusted: the function raises (error code V3201, the whole transaction rolls back) and the route
-- records the message.
-- Prices: a price of 0 or less is skipped and counted. A missing price row is created, and only a row whose price
-- really changes is written. A product on sale keeps its discount percentage: the sale price is recalculated in
-- whole pesos, and dropped when it would not stay under the price. The sync runs with the service key, so the audit
-- columns have no user: the run is identified by its ventas32_syncs row. Returns the counts.
create function public.apply_ventas32_sync(
  p_products jsonb,
  p_prices jsonb,
  p_product_duplicates int,
  p_product_invalid_rows int,
  p_duplicates int,
  p_invalid_rows int
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_created int;
  v_products_updated int;
  v_renamed int;
  v_unlisted int;
  v_updated int;
  v_unchanged int;
  v_zero_prices int;
  v_unknown text[];
  v_dropped int;
  v_listed int;
begin
  -- What the run would unlist: listed products the file drops, or keeps with is_listed false. The last row of a
  -- duplicated code wins, as below.
  with input as (
    select distinct on (lower(e.value ->> 'code'))
      lower(e.value ->> 'code') as code, (e.value ->> 'is_listed')::boolean as is_listed
    from jsonb_array_elements(p_products) with ordinality as e (value, n)
    order by lower(e.value ->> 'code'), e.n desc
  )
  select count(*) filter (where not coalesce((select i.is_listed from input i where i.code = p.code_lower), false)), count(*)
  into v_dropped, v_listed
  from public.products p
  where p.is_listed;
  if v_dropped > 20 and v_dropped * 20 > v_listed then
    raise exception 'Refusing to unlist % products that the file drops or marks as not listed', v_dropped using errcode = 'V3201';
  end if;

  with input as (
    -- If two codes reach the same product (different case), the last one wins.
    select distinct on (lower(e.value ->> 'code'))
      e.value ->> 'code' as code,
      e.value ->> 'name' as name,
      e.value ->> 'rubro_code' as rubro_code,
      e.value ->> 'rubro_name' as rubro_name,
      e.value ->> 'subrubro_code' as subrubro_code,
      e.value ->> 'subrubro_name' as subrubro_name,
      (e.value ->> 'is_listed')::boolean as is_listed
    from jsonb_array_elements(p_products) with ordinality as e (value, n)
    order by lower(e.value ->> 'code'), e.n desc
  ),
  renamed as (
    select p.id, p.name as previous_name
    from input i
    join public.products p on p.code_lower = lower(i.code)
    where p.name is distinct from i.name
  ),
  reviewed as (
    insert into public.product_reviews (product_id, previous_name)
    select id, previous_name from renamed
    on conflict (product_id) do nothing
  ),
  changed as (
    update public.products p
    set name = i.name,
        rubro_code = i.rubro_code,
        rubro_name = i.rubro_name,
        subrubro_code = i.subrubro_code,
        subrubro_name = i.subrubro_name,
        is_listed = i.is_listed
    from input i
    where p.code_lower = lower(i.code)
      and (p.name, p.rubro_code, p.rubro_name, p.subrubro_code, p.subrubro_name, p.is_listed)
        is distinct from (i.name, i.rubro_code, i.rubro_name, i.subrubro_code, i.subrubro_name, i.is_listed)
    returning 1
  ),
  created as (
    insert into public.products (code, name, rubro_code, rubro_name, subrubro_code, subrubro_name, is_listed)
    select i.code, i.name, i.rubro_code, i.rubro_name, i.subrubro_code, i.subrubro_name, i.is_listed
    from input i
    where not exists (select 1 from public.products p where p.code_lower = lower(i.code))
    returning 1
  ),
  unlisted as (
    update public.products p
    set is_listed = false
    where p.is_listed
      and not exists (select 1 from input i where lower(i.code) = p.code_lower)
    returning 1
  )
  select
    (select count(*) from created),
    (select count(*) from changed),
    (select count(*) from renamed),
    (select count(*) from unlisted)
  into v_created, v_products_updated, v_renamed, v_unlisted;

  with input as (
    select e.value ->> 'code' as code, (e.value ->> 'price')::numeric(12, 2) as price, e.n
    from jsonb_array_elements(p_prices) with ordinality as e (value, n)
  ),
  matched as (
    select distinct on (p.id) p.id as product_id, i.price
    from input i
    join public.products p on p.code_lower = lower(i.code)
    where i.price > 0
    order by p.id, i.n desc
  ),
  written as (
    insert into public.product_prices as pp (product_id, price)
    select product_id, price from matched
    on conflict (product_id) do update
      set price = excluded.price,
          sale_price = (
            select s.sale
            from (select round(excluded.price * pp.sale_price / pp.price) as sale) s
            where s.sale > 0 and s.sale < excluded.price
          )
      where pp.price is distinct from excluded.price
    returning 1
  )
  select
    (select count(*) from written),
    (select count(*) from matched) - (select count(*) from written),
    (select count(*) from input where price <= 0),
    array(
      select i.code from input i
      where i.price > 0 and not exists (select 1 from public.products p where p.code_lower = lower(i.code))
      order by i.code
    )
  into v_updated, v_unchanged, v_zero_prices, v_unknown;

  insert into public.ventas32_syncs (
    ok, products_created, products_updated, products_renamed, products_unlisted, product_duplicates,
    product_invalid_rows, updated, unchanged, zero_prices, duplicates, invalid_rows, unknown_codes
  )
  values (
    true, v_created, v_products_updated, v_renamed, v_unlisted, p_product_duplicates,
    p_product_invalid_rows, v_updated, v_unchanged, v_zero_prices, p_duplicates, p_invalid_rows, v_unknown
  );

  return jsonb_build_object(
    'products_created', v_created,
    'products_updated', v_products_updated,
    'products_renamed', v_renamed,
    'products_unlisted', v_unlisted,
    'product_duplicates', p_product_duplicates,
    'product_invalid_rows', p_product_invalid_rows,
    'updated', v_updated,
    'unchanged', v_unchanged,
    'unknown', cardinality(v_unknown),
    'zero_prices', v_zero_prices,
    'duplicates', p_duplicates,
    'invalid_rows', p_invalid_rows
  );
end;
$$;

revoke execute on function public.apply_ventas32_sync(jsonb, jsonb, int, int, int, int) from public, anon, authenticated;
grant execute on function public.apply_ventas32_sync(jsonb, jsonb, int, int, int, int) to service_role;
