-- The client's optional note to the distributor ("si no hay azul, mandar rojo"), saved with the order. Null when there is
-- none; the database stores it trimmed (non-breaking spaces too) and never blank, within 500 characters.
alter table public.orders add column note text
  constraint orders_note_check check (char_length(note) between 1 and 500 and note !~ '^[\s\u00a0]|[\s\u00a0]$');

-- send_order takes the note. The new parameter changes the signature, so the old function is dropped first (create or
-- replace would leave both). The note is trimmed of whitespace (non-breaking spaces too), and blank becomes null. One
-- longer than 500 characters is refused with V3203, like V3201 and V3202 a code of its own: cutting it would drop words
-- the distributor needs.
-- Everything else is as the previous definition.
drop function public.send_order();

create function public.send_order(p_note text default null)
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

  insert into public.orders (client_id, note) values (auth.uid(), v_note) returning id into v_order_id;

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

revoke execute on function public.send_order(text) from public, anon;
grant execute on function public.send_order(text) to authenticated;
