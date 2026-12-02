-- Ventas 32 owns visibility: a product is listed there (ACTIVO and EN_LISTA) or it is not, and the sync writes that one
-- bit to is_listed. The site shows a product only when it is also in a category, which the admin sets, so
-- is_active stays as the one name every policy and function already uses, now generated from both.
alter table public.products rename column is_active to is_listed;

alter table public.products alter column category_id drop not null;

alter table public.products
  add column is_active boolean generated always as (is_listed and category_id is not null) stored;

-- A policy follows its column by position, so the ones that read is_active now point at is_listed. Recreated, they
-- point at the generated column again.
drop policy "Anyone can read active products" on public.products;
create policy "Anyone can read active products" on public.products
  for select to anon, authenticated using (is_active);

drop policy "Anyone can read variants of active products" on public.variants;
create policy "Anyone can read variants of active products" on public.variants
  for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.is_active));

drop policy "Anyone can read images of active products" on public.product_images;
create policy "Anyone can read images of active products" on public.product_images
  for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.is_active));

drop policy "Approved clients and the admin read prices" on public.product_prices;
create policy "Approved clients and the admin read prices" on public.product_prices
  for select to authenticated
  using (
    (select public.is_admin())
    or (
      (select public.is_approved_client())
      and exists (select 1 from public.products p where p.id = product_id and p.is_active)
    )
  );

-- The Ventas 32 rubro and subrubro of each product, kept as read-only information written by the sync. The shop
-- category is the admin's own and is set directly on category_id, so nothing here derives it.
alter table public.products
  add column rubro_code text,
  add column rubro_name text,
  add column subrubro_code text,
  add column subrubro_name text;
