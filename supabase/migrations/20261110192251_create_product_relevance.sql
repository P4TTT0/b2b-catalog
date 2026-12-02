-- How high a product ranks in "Más relevantes": 0 on sale, 1 new, 2 the rest.
-- The same rules as the badges: on sale wins over new, and new counts today in Argentine time (the server runs in UTC).
-- A computed field, so PostgREST orders by it like a column of products. It reads only what anon already can.
create function public.relevance(p public.products)
returns integer
language sql
stable
set search_path = ''
as $$
  select case
    when public.discount_percent(p) is not null then 0
    when p.new_until >= (now() at time zone 'America/Argentina/Buenos_Aires')::date then 1
    else 2
  end;
$$;

revoke execute on function public.relevance(public.products) from public;
grant execute on function public.relevance(public.products) to anon, authenticated;
