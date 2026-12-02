-- Puts the variants of a product in the given order, positions 1 to n, in one statement. The list must be exactly the
-- variants of the product. security invoker, so only the admin's policy lets it change anything.
create function public.set_variant_order(p_product_id uuid, p_variant_ids uuid[])
returns void
language plpgsql
set search_path = ''
as $$
begin
  if cardinality(p_variant_ids) <> (select count(*) from public.variants where product_id = p_product_id)
    or cardinality(p_variant_ids) <> (
      select count(*) from public.variants where product_id = p_product_id and id = any (p_variant_ids)
    ) then
    raise exception 'The list must hold exactly the variants of the product' using errcode = '23514';
  end if;

  update public.variants v
  set position = o.position
  from unnest(p_variant_ids) with ordinality as o (id, position)
  where v.id = o.id;
end;
$$;

revoke execute on function public.set_variant_order(uuid, uuid[]) from public, anon;
grant execute on function public.set_variant_order(uuid, uuid[]) to authenticated;
