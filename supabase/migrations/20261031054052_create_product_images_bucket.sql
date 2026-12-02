-- Public bucket: photos are shown in the open catalog. Writes arrive with the admin panel.
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true);
