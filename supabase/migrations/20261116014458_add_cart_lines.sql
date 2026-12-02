-- Adds several lines to the caller's cart in one call, so one failing line adds none: the product page adds every
-- variant it shows with a single button, and a half-added cart would double up when the client retries.
-- p_lines is an array of {variant, quantity}; each goes through add_to_cart, which keeps the rules in one place.
create function public.add_to_cart_lines(p_code text, p_lines jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_line jsonb;
begin
  for v_line in select * from jsonb_array_elements(p_lines) loop
    perform public.add_to_cart(p_code, v_line ->> 'variant', (v_line ->> 'quantity')::integer);
  end loop;
end;
$$;

revoke execute on function public.add_to_cart_lines(text, jsonb) from public, anon;
grant execute on function public.add_to_cart_lines(text, jsonb) to authenticated;
