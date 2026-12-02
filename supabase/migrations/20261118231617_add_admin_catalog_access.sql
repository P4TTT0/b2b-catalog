-- Write access for the admin panel. Ventas 32 owns the code, the name, the rubro and subrubro, the visibility and the
-- list price, and the sync rewrites them on every upload, so the database (not only the screens) stops the admin
-- from touching them: nobody writes products or product_prices through the API except the columns
-- granted below. The sync writes through security definer functions, not through these grants.
revoke insert, update, delete, truncate on public.products from anon, authenticated;
revoke insert, update, delete, truncate on public.product_prices from anon, authenticated;

grant update (display_name, description, min_quantity, step, is_sold_out, new_until, category_id)
  on public.products to authenticated;
grant update (sale_price) on public.product_prices to authenticated;

-- The admin also sees the products that are not active (not listed, or without a category), to work on them.
create policy "The admin reads all products" on public.products
  for select to authenticated using ((select public.is_admin()));
create policy "The admin updates products" on public.products
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "The admin updates sale prices" on public.product_prices
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- The categories, variants and photos are the admin's own: full control. The public read policies stay as they are.
create policy "The admin manages categories" on public.categories
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
create policy "The admin manages variants" on public.variants
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
create policy "The admin manages product images" on public.product_images
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

alter table public.categories add constraint categories_name_not_blank check (btrim(name) <> '');
alter table public.variants add constraint variants_name_not_blank check (btrim(name) <> '');

-- Photos: the admin uploads, lists and deletes in the public bucket. One JPEG of at most 1 MiB each, which the app
-- resizes in the browser before sending it.
create policy "The admin uploads product images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and (select public.is_admin()));
create policy "The admin reads product images" on storage.objects
  for select to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()));
create policy "The admin deletes product images" on storage.objects
  for delete to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()));

update storage.buckets
set file_size_limit = 1048576, allowed_mime_types = array['image/jpeg']
where id = 'product-images';

-- Reordering photos swaps positions, which breaks a unique key that is checked row by row. Deferrable, the check
-- waits for the end of the statement, so one update can swap them.
alter table public.product_images drop constraint product_images_product_id_position_key;
alter table public.product_images
  add constraint product_images_product_id_position_key unique (product_id, position) deferrable initially immediate;

-- Puts the photos of a product in the given order, positions 1 to n, in one statement. The list must be exactly the
-- photos of the product. security invoker, so only the admin's policy lets it change anything.
create function public.set_product_image_order(p_product_id uuid, p_image_ids uuid[])
returns void
language plpgsql
set search_path = ''
as $$
begin
  if cardinality(p_image_ids) <> (select count(*) from public.product_images where product_id = p_product_id)
    or cardinality(p_image_ids) <> (
      select count(*) from public.product_images where product_id = p_product_id and id = any (p_image_ids)
    ) then
    raise exception 'The list must hold exactly the photos of the product' using errcode = '23514';
  end if;

  update public.product_images pi
  set position = o.position
  from unnest(p_image_ids) with ordinality as o (id, position)
  where pi.id = o.id;
end;
$$;

revoke execute on function public.set_product_image_order(uuid, uuid[]) from public, anon;
grant execute on function public.set_product_image_order(uuid, uuid[]) to authenticated;
