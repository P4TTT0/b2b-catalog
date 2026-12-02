-- Ventas 32 owns the name (DESC) and the admin may show another one. display_name is that optional name; when it is
-- null the site shows the original. previous_name marks a product "for review": the sync copies the old
-- name there when Ventas 32 changes it, because the distributor reuses codes; the admin clears it.
alter table public.products
  add column display_name text check (display_name is null or btrim(display_name) <> ''),
  add column previous_name text check (previous_name is null or btrim(previous_name) <> '');

-- The name the site shows. A computed field, so PostgREST selects (name:shown_name) and orders by it like a column.
create function public.shown_name(p public.products)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(p.display_name, p.name);
$$;

revoke execute on function public.shown_name(public.products) from public;
grant execute on function public.shown_name(public.products) to anon, authenticated;

-- The search finds a product by either name and by the code.
create or replace function public.search_text(p public.products)
returns text
language sql
immutable
set search_path = ''
as $$
  select public.search_normalize(coalesce(p.display_name || ' ', '') || p.name || ' ' || p.code);
$$;

-- The name ranks as the site shows it.
create or replace function public.match_rank(p public.products)
returns integer
language sql
stable
set search_path = ''
as $$
  with search as (
    select left(regexp_replace(
      public.search_normalize(coalesce(current_setting('request.headers', true)::json ->> 'x-catalog-search', '')),
      '[^a-z0-9 -]', '', 'g'
    ), 100) as q
  )
  select case
    when q = '' then 0
    when lower(p.code) = q then 0
    when public.search_normalize(public.shown_name(p)) like q || '%' then 1
    when public.search_normalize(public.shown_name(p)) ~ ('(^|[^a-z0-9])' || q) then 2
    else 3
  end
  from search;
$$;

-- An order keeps the name the client saw, so it copies the shown name. Only that line changed.
create or replace function public.send_order()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
begin
  if not public.is_approved_client() then
    raise exception 'Only an approved client sends orders' using errcode = '42501';
  end if;

  -- Locks the lines, so a change from another tab waits until the order is saved.
  perform 1 from public.cart_items where client_id = auth.uid() for update;

  if exists (
    select 1
    from public.cart_items ci
    join public.products p on p.id = ci.product_id and p.is_active
    join public.product_prices pp on pp.product_id = p.id
    left join public.variants v on v.id = ci.variant_id
    where ci.client_id = auth.uid() and coalesce(v.is_sold_out, p.is_sold_out)
  ) then
    raise exception 'Sold out' using errcode = '23514';
  end if;

  if not exists (
    select 1
    from public.cart_items ci
    join public.products p on p.id = ci.product_id and p.is_active
    join public.product_prices pp on pp.product_id = p.id
    where ci.client_id = auth.uid()
  ) then
    raise exception 'The cart is empty' using errcode = 'P0002';
  end if;

  insert into public.orders (client_id) values (auth.uid()) returning id into v_order_id;

  with sent as (
    delete from public.cart_items ci
    using public.products p, public.product_prices pp
    where ci.client_id = auth.uid() and p.id = ci.product_id and p.is_active and pp.product_id = p.id
    returning ci.product_id, ci.variant_id, ci.quantity
  )
  insert into public.order_items (order_id, product_id, variant_id, product_code, product_name, variant_name, quantity, unit_price)
  select v_order_id, p.id, v.id, p.code, public.shown_name(p), v.name, s.quantity, coalesce(pp.sale_price, pp.price)
  from sent s
  join public.products p on p.id = s.product_id
  join public.product_prices pp on pp.product_id = p.id
  left join public.variants v on v.id = s.variant_id;

  return v_order_id;
end;
$$;
