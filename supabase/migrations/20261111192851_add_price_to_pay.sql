-- What a client pays for a product, without IVA: the sale price when it has one, else the price.
-- A computed field, so PostgREST orders by price_to_pay like a column of products ("Menor precio", "Mayor precio").
-- security invoker on purpose: it reads product_prices under the caller's RLS, so anyone who cannot read prices
-- gets null for every product and the order reveals nothing. Only authenticated can call it: anon never sorts by price.
create function public.price_to_pay(p public.products)
returns numeric
language sql
stable
set search_path = ''
as $$
  select coalesce(pp.sale_price, pp.price)
  from public.product_prices pp
  where pp.product_id = p.id;
$$;

revoke execute on function public.price_to_pay(public.products) from public, anon;
grant execute on function public.price_to_pay(public.products) to authenticated;
