-- Whether a product is sold out as the site shows it: a product with variants is sold out when all of them are; one
-- without uses its own flag (bool_and over no variants is null, so coalesce falls back to the flag). A computed field,
-- so PostgREST filters and selects `sold_out` like a column. Security invoker, like relevance: it reads only products
-- and variants, which anon can already read for active products.
create function public.sold_out(p public.products)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select bool_and(v.is_sold_out) from public.variants v where v.product_id = p.id),
    p.is_sold_out
  );
$$;

revoke execute on function public.sold_out(public.products) from public;
grant execute on function public.sold_out(public.products) to anon, authenticated;

-- Same ranking as before, now through the shared rule.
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
    + case when public.sold_out(p) then 3 else 0 end;
$$;

-- Marks a product sold out, or available again, by code, and does the same to its variants, so the flag and the
-- variants never disagree. One statement, so it all happens or none of it does. Returns whether the product exists
-- for the caller (RLS hides it from anyone but the admin). Security invoker: only the admin's policies let it write.
create function public.set_sold_out(p_code text, p_sold_out boolean)
returns boolean
language sql
set search_path = ''
as $$
  with changed as (
    update public.products set is_sold_out = p_sold_out where code = p_code returning id
  ), cascaded as (
    update public.variants set is_sold_out = p_sold_out where product_id in (select id from changed)
  )
  select exists (select 1 from changed);
$$;

revoke execute on function public.set_sold_out(text, boolean) from public, anon;
grant execute on function public.set_sold_out(text, boolean) to authenticated;
