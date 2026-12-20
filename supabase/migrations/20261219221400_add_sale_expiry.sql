-- An offer may end on a date: the last day it counts, an Argentine calendar day like products.new_until. Null never
-- expires, so every existing offer stays as it is. Nothing runs on that day: an expired offer is simply not active.
alter table public.product_prices add column sale_until date;

-- The admin owns it, like sale_price; Ventas 32 never writes it. The row policy already limits updates to the admin.
grant update (sale_until) on public.product_prices to authenticated;

-- The sale price while the offer is active, else null: the one place that knows an offer expires. Everything that
-- charges or shows an offer goes through it. security invoker: it reads only the row it is given, which the caller's RLS
-- already limited, so it reveals no price to anyone who cannot read prices. Selectable like a column of product_prices.
create function public.active_sale_price(pp public.product_prices)
returns numeric
language sql
stable
set search_path = ''
as $$
  select case
    when pp.sale_until is null or pp.sale_until >= (now() at time zone 'America/Argentina/Buenos_Aires')::date
    then pp.sale_price
  end;
$$;

revoke execute on function public.active_sale_price(public.product_prices) from public;
grant execute on function public.active_sale_price(public.product_prices) to anon, authenticated;

-- Same percentage as before, from the active sale price. relevance and the offers filters read this, so they follow.
create or replace function public.discount_percent(p public.products)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select nullif(floor((1 - s.sale / pp.price) * 100)::integer, 0)
  from public.product_prices pp
  join public.products pr on pr.id = pp.product_id
  cross join lateral (select public.active_sale_price(pp) as sale) s
  where pp.product_id = p.id and pr.is_active and s.sale is not null;
$$;

create or replace function public.price_to_pay(p public.products)
returns numeric
language sql
stable
set search_path = ''
as $$
  select coalesce(public.active_sale_price(pp), pp.price)
  from public.product_prices pp
  where pp.product_id = p.id;
$$;

-- send_order charges the active sale price, so an expired offer is never charged. Everything else is as the previous
-- definition (same signature, so create or replace keeps the grants).
create or replace function public.send_order(p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_net numeric;
  v_note text := nullif(regexp_replace(p_note, '^[\s\u00a0]+|[\s\u00a0]+$', '', 'g'), '');
begin
  if not public.is_approved_client() then
    raise exception 'Only an approved client sends orders' using errcode = '42501';
  end if;

  if char_length(v_note) > 500 then
    raise exception 'The note is too long' using errcode = 'V3203';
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

  select sum(ci.quantity * coalesce(public.active_sale_price(pp), pp.price)) into v_net
  from public.cart_items ci
  join public.products p on p.id = ci.product_id and p.is_active
  join public.product_prices pp on pp.product_id = p.id
  where ci.client_id = auth.uid();

  if v_net is null then
    raise exception 'The cart is empty' using errcode = 'P0002';
  end if;

  if v_net < (select min_order_net from public.site_settings)
    and (select minimum_required from public.clients where id = auth.uid())
  then
    raise exception 'Below the minimum order' using errcode = 'V3202';
  end if;

  insert into public.orders (client_id, note) values (auth.uid(), v_note) returning id into v_order_id;

  with sent as (
    delete from public.cart_items ci
    using public.products p, public.product_prices pp
    where ci.client_id = auth.uid() and p.id = ci.product_id and p.is_active and pp.product_id = p.id
    returning ci.product_id, ci.variant_id, ci.quantity
  )
  insert into public.order_items (order_id, product_id, variant_id, product_code, product_name, variant_name, quantity, unit_price)
  select v_order_id, p.id, v.id, p.code, public.shown_name(p), v.name, s.quantity, coalesce(public.active_sale_price(pp), pp.price)
  from sent s
  join public.products p on p.id = s.product_id
  join public.product_prices pp on pp.product_id = p.id
  left join public.variants v on v.id = s.variant_id;

  return v_order_id;
end;
$$;

-- save_product also saves the expiry. p_set_sale_until says whether p_sale_until (null clears it) is written, like
-- p_set_sale_price, so a caller that does not know the expiry (the code deployed before this) leaves it alone. Clearing
-- the sale price clears the expiry too, and a new price without a new end clears an end that is already past. The new parameters change the signature, so the old function is dropped first
-- (create or replace would leave both); the old arguments still resolve to this one through the defaults.
drop function public.save_product(text, text, text, integer, integer, date, uuid, boolean, boolean, numeric);

create function public.save_product(
  p_code text,
  p_display_name text,
  p_description text,
  p_min_quantity integer,
  p_step integer,
  p_new_until date,
  p_category_id uuid,
  p_sold_out boolean,
  p_set_sale_price boolean,
  p_sale_price numeric,
  p_set_sale_until boolean default false,
  p_sale_until date default null
)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  update public.products
  set display_name = p_display_name, description = p_description, min_quantity = p_min_quantity, step = p_step,
      new_until = p_new_until, category_id = p_category_id
  where code = p_code
  returning id into v_id;
  if v_id is null then
    return false;
  end if;

  if p_sold_out is not null then
    perform public.set_sold_out(p_code, p_sold_out);
  end if;

  if p_set_sale_price or p_set_sale_until then
    update public.product_prices
    set sale_price = case when p_set_sale_price then p_sale_price else sale_price end,
        sale_until = case
          when p_set_sale_price and p_sale_price is null then null
          when p_set_sale_until then p_sale_until
          -- A new price on an offer that already ended starts a new offer, not an expired one. Only here: the Ventas 32
          -- sync also rescales ended offers, and must not bring them back.
          when p_set_sale_price and sale_until < (now() at time zone 'America/Argentina/Buenos_Aires')::date then null
          else sale_until
        end
    where product_id = v_id;
    if not found then
      raise exception 'The product has no price to put a sale price on' using errcode = 'P0002';
    end if;
  end if;

  return true;
end;
$$;

revoke execute on function public.save_product(text, text, text, integer, integer, date, uuid, boolean, boolean, numeric, boolean, date) from public, anon;
grant execute on function public.save_product(text, text, text, integer, integer, date, uuid, boolean, boolean, numeric, boolean, date) to authenticated;

-- An end date without a sale price is left over from an offer that is gone: the Ventas 32 sync drops a sale price that
-- reaches the new list price, and the admin removes one. This clears it when the sale price is removed; save_product
-- clears an already past end when the admin sets a new price.
create function public.clear_sale_until()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.sale_price is null then
    new.sale_until := null;
  end if;
  return new;
end;
$$;

create trigger product_prices_clear_sale_until
  before insert or update of sale_price, sale_until on public.product_prices
  for each row execute function public.clear_sale_until();
