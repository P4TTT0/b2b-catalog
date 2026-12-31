-- Saves the photos of a product as the admin left them in the panel, all or nothing: deletes p_removed, adds the ids
-- that come with a path (their files are already in the bucket) and numbers the photos from 1 in the order of p_ids.
-- Photos the list does not know, added meanwhile from somewhere else, go last. Saving the same list again changes
-- nothing, so a retry is safe. Returns the paths of the deleted photos, whose files the caller removes. security
-- invoker, so only the admin's policy lets it change anything.
create function public.save_product_images(p_product_id uuid, p_ids uuid[], p_paths text[], p_removed uuid[])
returns setof text
language plpgsql
set search_path = ''
as $$
begin
  -- The new photos may take, until the renumbering below, the position of another one.
  set constraints public.product_images_product_id_position_key deferred;

  return query
    delete from public.product_images
    where product_id = p_product_id and id = any (p_removed)
    returning path;

  insert into public.product_images (id, product_id, path, position)
  select w.id, p_product_id, w.path, w.n
  from unnest(p_ids, p_paths) with ordinality as w (id, path, n)
  where w.path is not null
  on conflict (id) do nothing;

  update public.product_images pi
  set position = o.position
  from (
    select i.id, row_number() over (order by w.n nulls last, i.position) as position
    from public.product_images i
    left join unnest(p_ids) with ordinality as w (id, n) on w.id = i.id
    where i.product_id = p_product_id
  ) o
  where pi.id = o.id and pi.position <> o.position;

  set constraints public.product_images_product_id_position_key immediate;
end;
$$;

revoke execute on function public.save_product_images(uuid, uuid[], text[], uuid[]) from public, anon;
grant execute on function public.save_product_images(uuid, uuid[], text[], uuid[]) to authenticated;
