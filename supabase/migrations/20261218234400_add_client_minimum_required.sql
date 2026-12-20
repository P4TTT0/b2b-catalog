-- Whether a client must reach the site's minimum order to send one. Off by default for new clients: the system takes
-- no payments, so refusing an order costs more than letting a small one through. The clients that exist now keep the
-- minimum they already had, since until now it applied to everyone.
alter table public.clients add column minimum_required boolean not null default false;
update public.clients set minimum_required = true;

-- Only the admin changes it. Clients are written through functions only (no update grant or policy).
create function public.set_client_minimum_required(p_client_id uuid, p_required boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can change a client minimum order' using errcode = '42501';
  end if;

  update public.clients set minimum_required = p_required where id = p_client_id;

  if not found then
    raise exception 'Client not found' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.set_client_minimum_required(uuid, boolean) from public, anon;
grant execute on function public.set_client_minimum_required(uuid, boolean) to authenticated;

-- send_order now enforces the minimum, so calling it directly cannot skip it. A client who requires it raises V3202
-- (a code of its own, like V3201 of the Ventas 32 sync) when the net total of the lines to send is below
-- site_settings.min_order_net. Besides that check, the declarations changed and the empty-cart check now reads the
-- net total (null when nothing is sendable) instead of testing for the lines.
create or replace function public.send_order()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_net numeric;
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

  select sum(ci.quantity * coalesce(pp.sale_price, pp.price)) into v_net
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
