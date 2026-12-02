-- Sends the caller's cart as an order in one transaction: each line is copied into order_items with the product's data
-- and current price (the sale price when there is one), and leaves the cart. security definer because clients cannot
-- write orders directly: this is the only way in. Lines the cart page does not show (inactive product or no price) are
-- neither sent nor removed, so they stay until the product comes back. A sold-out line stops the whole order.
-- The minimum order is checked by the server action that calls this and sends the email (docs/DATABASE.md).
create function public.send_order()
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
  select v_order_id, p.id, v.id, p.code, p.name, v.name, s.quantity, coalesce(pp.sale_price, pp.price)
  from sent s
  join public.products p on p.id = s.product_id
  join public.product_prices pp on pp.product_id = p.id
  left join public.variants v on v.id = s.variant_id;

  return v_order_id;
end;
$$;

revoke execute on function public.send_order() from public, anon;
grant execute on function public.send_order() to authenticated;
