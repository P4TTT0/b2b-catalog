-- "Más relevantes" ranks sold-out products after every available one, keeping on sale, new and the rest within each
-- group: 0 to 2 for available products, 3 to 5 for sold-out ones.
-- Sold out follows the app: a product with variants is sold out when all of them are; one without, by its own flag
-- (bool_and over no variants is null, so coalesce falls back to the flag).
-- Security invoker, like before: it reads only products and variants, which anon can already read for active products.
create or replace function public.relevance(p public.products)
returns integer
language sql
stable
set search_path = ''
as $$
  select
    case
      when public.discount_percent(p) is not null then 0
      when p.new_until >= (now() at time zone 'America/Argentina/Buenos_Aires')::date then 1
      else 2
    end
    + case when coalesce(
      (select bool_and(v.is_sold_out) from public.variants v where v.product_id = p.id),
      p.is_sold_out
    ) then 3 else 0 end;
$$;
