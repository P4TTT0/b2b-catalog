-- The minimum is a whole number of steps, so the first quantity a client can order is one the steps reach anyway.
-- It also implies min_quantity >= step.
alter table public.products
  add constraint products_min_quantity_multiple_of_step check (min_quantity % step = 0);
