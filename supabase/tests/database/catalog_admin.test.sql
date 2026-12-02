begin;
create extension if not exists pgtap with schema extensions;
select plan(42);

-- Seed users: a0...01 is the admin, c0...04 an approved client.
insert into public.categories (slug, name) values ('adm-test', 'Admin test');
insert into public.products (code, name, category_id, is_listed)
select p.code, p.code, c.id, p.is_listed
from (values ('ADM-1', true), ('ADM-HID', false)) as p (code, is_listed)
cross join (select id from public.categories where slug = 'adm-test') c;
insert into public.product_prices (product_id, price, sale_price)
select id, 100, null from public.products where code in ('ADM-1', 'ADM-HID');
insert into public.product_images (product_id, path, position)
select id, 'ADM-1/' || n || '.jpg', n from public.products, generate_series(1, 3) n where code = 'ADM-1';
insert into public.categories (slug, name, parent_id)
select 'adm-sub', 'Admin sub', id from public.categories where slug = 'adm-test';
insert into public.products (code, name, rubro_code, rubro_name, subrubro_code, subrubro_name)
values ('ADM-SUB', 'ADM-SUB', 'ADM', 'Admin rubro', '1', 'Admin subrubro');

-- The admin.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is(
  (select count(*)::int from public.products where code in ('ADM-1', 'ADM-HID', 'ADM-SUB')),
  3,
  'the admin reads products that are not active'
);

select lives_ok(
  $$ update public.products
     set display_name = 'Shown', description = 'Text', min_quantity = 5, step = 5, is_sold_out = true,
         new_until = current_date + 30
     where code = 'ADM-1' $$,
  'the admin edits the fields that belong to the panel'
);
select throws_ok($$ update public.products set name = 'Other' where code = 'ADM-1' $$,
  '42501', null, 'the admin cannot change the Ventas 32 name');
select throws_ok($$ update public.products set code = 'ADM-X' where code = 'ADM-1' $$,
  '42501', null, 'the admin cannot change the code');
select throws_ok($$ update public.products set is_listed = false where code = 'ADM-1' $$,
  '42501', null, 'the admin cannot change the visibility');
select throws_ok($$ update public.products set subrubro_code = '2' where code = 'ADM-SUB' $$,
  '42501', null, 'the admin cannot change the subrubro of a product');
select throws_ok($$ update public.products set rubro_name = 'Other' where code = 'ADM-SUB' $$,
  '42501', null, 'the admin cannot change the rubro name');
select throws_ok($$ update public.products set rubro_code = '2' where code = 'ADM-SUB' $$,
  '42501', null, 'the admin cannot change the rubro code');
select throws_ok($$ update public.products set subrubro_name = 'Other' where code = 'ADM-SUB' $$,
  '42501', null, 'the admin cannot change the subrubro name');
select throws_ok($$ insert into public.products (code, name) values ('ADM-NEW', 'New') $$,
  '42501', null, 'the admin cannot create a product');
select throws_ok($$ delete from public.products where code = 'ADM-1' $$,
  '42501', null, 'the admin cannot delete a product');

select lives_ok(
  $$ update public.product_prices set sale_price = 80
     where product_id = (select id from public.products where code = 'ADM-1') $$,
  'the admin sets the sale price'
);
select throws_ok(
  $$ update public.product_prices set price = 120
     where product_id = (select id from public.products where code = 'ADM-1') $$,
  '42501', null, 'the admin cannot change the list price'
);
select throws_ok($$ delete from public.product_prices $$,
  '42501', null, 'the admin cannot delete prices');

select lives_ok(
  $$ update public.products set category_id = (select id from public.categories where slug = 'adm-test')
     where code = 'ADM-SUB' $$,
  'the admin files a product under a top-level category'
);
select is((select is_active from public.products where code = 'ADM-SUB'), true, 'and the product becomes active');
select lives_ok(
  $$ update public.products set category_id = (select id from public.categories where slug = 'adm-sub')
     where code = 'ADM-SUB' $$,
  'the admin files a product under a subcategory'
);
select lives_ok($$ update public.products set category_id = null where code = 'ADM-SUB' $$,
  'the admin takes a product out of its category');
select is((select is_active from public.products where code = 'ADM-SUB'), false, 'and the product is hidden again');

select lives_ok($$ insert into public.categories (slug, name) values ('adm-new', 'Admin new') $$,
  'the admin creates a category');
select lives_ok($$ update public.categories set name = 'Renamed' where slug = 'adm-new' $$,
  'the admin renames a category');
select throws_ok($$ update public.categories set name = ' ' where slug = 'adm-new' $$,
  '23514', null, 'a category cannot have a blank name');
select lives_ok($$ delete from public.categories where slug = 'adm-new' $$,
  'the admin deletes a category');

select lives_ok(
  $$ insert into public.variants (product_id, name)
     select id, 'Red' from public.products where code = 'ADM-1' $$,
  'the admin adds a variant'
);
select throws_ok(
  $$ insert into public.variants (product_id, name)
     select id, ' ' from public.products where code = 'ADM-1' $$,
  '23514', null, 'a variant cannot have a blank name'
);

select lives_ok(
  $$ select public.set_product_image_order(
       (select id from public.products where code = 'ADM-1'),
       array(select id from public.product_images where path in ('ADM-1/3.jpg', 'ADM-1/1.jpg', 'ADM-1/2.jpg')
             order by array_position(array['ADM-1/3.jpg', 'ADM-1/1.jpg', 'ADM-1/2.jpg'], path))) $$,
  'the admin reorders the photos of a product'
);
select results_eq(
  $$ select path from public.product_images where path like 'ADM-1/%' order by position $$,
  $$ values ('ADM-1/3.jpg'), ('ADM-1/1.jpg'), ('ADM-1/2.jpg') $$,
  'the photos follow the new order'
);
select throws_ok(
  $$ select public.set_product_image_order(
       (select id from public.products where code = 'ADM-1'),
       array(select id from public.product_images where path = 'ADM-1/1.jpg')) $$,
  '23514', null, 'a list that misses a photo is rejected'
);

select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('product-images', 'ADM-1/upload.jpg') $$,
  'the admin uploads to the photos bucket'
);
select is(
  (select count(*)::int from storage.objects where bucket_id = 'product-images' and name = 'ADM-1/upload.jpg'),
  1,
  'the admin lists the photos bucket'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', 'ADM-1/upload.jpg') $$,
  '42501', null, 'the admin cannot upload to another bucket'
);
-- Storage blocks deleting rows by hand unless the setting its API sets is on.
select set_config('storage.allow_delete_query', 'true', true);
select lives_ok(
  $$ delete from storage.objects where bucket_id = 'product-images' and name = 'ADM-1/upload.jpg' $$,
  'the admin deletes a photo'
);

-- An approved client.
reset role;
insert into storage.objects (bucket_id, name) values ('product-images', 'ADM-1/client.jpg');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-000000000004","role":"authenticated"}', true);

select is_empty($$ update public.products set description = 'x' where code = 'ADM-1' returning 1 $$,
  'a client changes no product');
select is_empty($$ update public.product_prices set sale_price = 1 returning 1 $$,
  'a client changes no price');
select is(
  (select count(*)::int from public.products where code = 'ADM-HID'),
  0,
  'a client does not read products that are not active'
);
select is_empty(
  $$ update public.products set category_id = null where code = 'ADM-1' returning 1 $$,
  'a client cannot change the category of a product'
);
select throws_ok($$ insert into public.categories (slug, name) values ('client-cat', 'Client') $$,
  '42501', null, 'a client cannot create a category');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('product-images', 'ADM-1/client2.jpg') $$,
  '42501', null, 'a client cannot upload photos'
);
select is_empty($$ delete from storage.objects where name = 'ADM-1/client.jpg' returning 1 $$,
  'a client deletes no photo');
select throws_ok(
  $$ select public.set_product_image_order((select id from public.products where code = 'ADM-1'), '{}') $$,
  '23514', null, 'a client cannot reorder photos'
);

-- Anonymous.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$ update public.products set description = 'x' where code = 'ADM-1' $$,
  '42501', null, 'anon cannot write products');

reset role;
select results_eq(
  $$ select file_size_limit, allowed_mime_types from storage.buckets where id = 'product-images' $$,
  $$ values (1048576::bigint, array['image/jpeg']) $$,
  'the photos bucket takes one JPEG of at most 1 MiB'
);

select * from finish();
rollback;
