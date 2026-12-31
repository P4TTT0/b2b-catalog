-- A product with variants needs more than five photos. Wider than the old check, so the code already deployed and the
-- existing rows stay valid.
alter table public.product_images
  drop constraint product_images_position_check,
  add constraint product_images_position_check check (position between 1 and 30);
