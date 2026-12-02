create policy "Approved clients and the admin read prices" on public.product_prices
  for select to authenticated
  using (
    (select public.is_admin())
    or (
      (select public.is_approved_client())
      and exists (select 1 from public.products p where p.id = product_id and p.is_active)
    )
  );
