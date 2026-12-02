-- The discount percentage of an on-sale product is public; the amounts are not.
-- security definer: anon cannot read product_prices, and this exposes only the percentage.
-- Rounded down, so the site never promises more discount than the real one. Under 1% rounds to 0,
-- which is null: the product is not shown as on sale with "-0%".
-- A computed field: PostgREST lets clients select, filter and order by it like a column of products.
-- It is also callable as an RPC with any row, so only the id is trusted and is_active is re-checked.
create function public.discount_percent(p public.products)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select nullif(floor((1 - pp.sale_price / pp.price) * 100)::integer, 0)
  from public.product_prices pp
  join public.products pr on pr.id = pp.product_id
  where pp.product_id = p.id and pr.is_active and pp.sale_price is not null;
$$;

revoke execute on function public.discount_percent(public.products) from public;
grant execute on function public.discount_percent(public.products) to anon, authenticated;
