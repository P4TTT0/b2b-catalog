-- Two variants can swap names in one update: deferrable, the check waits for the end of the statement.
alter table public.variants drop constraint variants_product_id_name_key;
alter table public.variants
  add constraint variants_product_id_name_key unique (product_id, name) deferrable initially immediate;

-- Saves the variants of a product as the admin left them in the panel, all or nothing: deletes p_removed, updates the
-- ones that exist, adds the rest and numbers them from 1 in the order of p_ids. The arrays go in parallel. Variants the
-- list does not know, added meanwhile from somewhere else, go last. Saving the same list again changes nothing, so a
-- retry is safe. security invoker, so only the admin's policy lets it change anything.
create function public.save_product_variants(
  p_product_id uuid,
  p_ids uuid[],
  p_names text[],
  p_sold_out boolean[],
  p_removed uuid[]
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  -- First, so a new or renamed variant can take the name of a deleted one.
  delete from public.variants where product_id = p_product_id and id = any (p_removed);

  update public.variants v
  set name = w.name, is_sold_out = w.sold_out
  from unnest(p_ids, p_names, p_sold_out) as w (id, name, sold_out)
  where v.id = w.id and v.product_id = p_product_id
    and (v.name, v.is_sold_out) is distinct from (w.name, w.sold_out);

  insert into public.variants (id, product_id, name, is_sold_out, position)
  select w.id, p_product_id, w.name, w.sold_out, w.n
  from unnest(p_ids, p_names, p_sold_out) with ordinality as w (id, name, sold_out, n)
  on conflict (id) do nothing;

  update public.variants v
  set position = o.position
  from (
    select i.id, row_number() over (order by w.n nulls last, i.position) as position
    from public.variants i
    left join unnest(p_ids) with ordinality as w (id, n) on w.id = i.id
    where i.product_id = p_product_id
  ) o
  where v.id = o.id and v.position <> o.position;
end;
$$;

revoke execute on function public.save_product_variants(uuid, uuid[], text[], boolean[], uuid[]) from public, anon;
grant execute on function public.save_product_variants(uuid, uuid[], text[], boolean[], uuid[]) to authenticated;
