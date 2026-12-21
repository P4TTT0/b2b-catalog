-- The net total of an order, without IVA: the sum of quantity times unit price of its lines.
-- A computed field, so PostgREST orders by net_total like a column of orders (the admin's "Total con IVA" sort: IVA is a
-- flat 21%, so the net total sorts the same). The app still computes the total with IVA from the lines.
-- security invoker on purpose: it reads order_items under the caller's RLS, so nobody gets the total of an order they
-- cannot read. Only authenticated can call it: anon reads no orders.
create function public.net_total(o public.orders)
returns numeric
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(oi.quantity * oi.unit_price), 0)
  from public.order_items oi
  where oi.order_id = o.id;
$$;

revoke execute on function public.net_total(public.orders) from public, anon;
grant execute on function public.net_total(public.orders) to authenticated;
