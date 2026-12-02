-- Saves the admin's product form in one transaction: the fields the admin owns, the sold-out state (through
-- set_sold_out, so the variants follow) and, when asked, the sale price. A failing write, such as a sale price that is
-- not under the list price, undoes the others. A null p_sold_out leaves the state alone; p_set_sale_price says whether
-- p_sale_price (null clears it) is written. Returns whether the product exists for the caller (RLS hides it from anyone
-- but the admin). security invoker, so the admin's policies and column grants still decide what can be written.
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
  p_sale_price numeric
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

  if p_set_sale_price then
    update public.product_prices set sale_price = p_sale_price where product_id = v_id;
    if not found then
      raise exception 'The product has no price to put a sale price on' using errcode = 'P0002';
    end if;
  end if;

  return true;
end;
$$;

revoke execute on function public.save_product(text, text, text, integer, integer, date, uuid, boolean, boolean, numeric) from public, anon;
grant execute on function public.save_product(text, text, text, integer, integer, date, uuid, boolean, boolean, numeric) to authenticated;
