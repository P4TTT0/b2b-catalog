begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

-- Categories: two levels at most.
select throws_ok(
  $$ insert into public.categories (parent_id, slug, name)
     select id, 'third-level', 'Third level' from public.categories where slug = 'mochilas' $$,
  'P0001', 'Categories allow at most two levels', 'a third category level is rejected'
);

insert into public.categories (slug, name) values ('other-top-level', 'Other top level');
select throws_ok(
  $$ update public.categories set parent_id = (select id from public.categories where slug = 'other-top-level')
     where slug = 'escolar' $$,
  'P0001', 'A category with subcategories cannot have a parent', 'a category with children cannot get a parent'
);

-- Own product, so the tests do not depend on seed prices or images.
insert into public.products (code, name, category_id)
select 'RULE-1', 'Rule product', id from public.categories where slug = 'escolar';
insert into public.product_prices (product_id, price)
select id, 100 from public.products where code = 'RULE-1';
insert into public.product_images (product_id, path, position)
select id, code || '/' || n || '.jpg', n from public.products p, generate_series(1, 2) n where code = 'RULE-1';

-- Prices: a sale price must be lower than the price.
select lives_ok(
  $$ update public.product_prices set sale_price = 50
     where product_id = (select id from public.products where code = 'RULE-1') $$,
  'a sale price lower than the price is accepted'
);
select throws_ok(
  $$ update public.product_prices set sale_price = price
     where product_id = (select id from public.products where code = 'RULE-1') $$,
  '23514', null, 'a sale price equal to the price is rejected'
);
select throws_ok(
  $$ update public.product_prices set sale_price = price + 1
     where product_id = (select id from public.products where code = 'RULE-1') $$,
  '23514', null, 'a sale price above the price is rejected'
);

-- Images: five per product. RULE-1 starts with two.
select lives_ok(
  $$ insert into public.product_images (product_id, path, position)
     select p.id, p.code || '/' || n || '.jpg', n
     from public.products p, generate_series(3, 5) n where p.code = 'RULE-1' $$,
  'a product accepts up to five images'
);
select throws_ok(
  $$ insert into public.product_images (product_id, path, position)
     select id, code || '/6.jpg', 6 from public.products where code = 'RULE-1' $$,
  '23514', null, 'a sixth image is rejected'
);

select throws_ok(
  $$ insert into public.product_images (product_id, path, position)
     select id, code || '/dup.jpg', 2 from public.products where code = 'RULE-1' $$,
  '23505', null, 'a second image at a used position is rejected'
);

-- Codes: unique ignoring case.
select throws_ok(
  $$ insert into public.products (code, name, category_id)
     select 'rule-1', 'Duplicate', id from public.categories limit 1 $$,
  '23505', null, 'a product code that differs only in case is rejected'
);
select lives_ok(
  $$ insert into public.products (code, name, category_id)
     select 'RULE-2', 'New code', id from public.categories limit 1 $$,
  'a different product code is accepted'
);
-- Product URLs look products up by code_lower.
select is(
  (select code_lower from public.products where code = 'RULE-1'),
  'rule-1',
  'code_lower holds the code in lowercase'
);

-- Quantities: the minimum is a multiple of the step.
select lives_ok(
  $$ update public.products set min_quantity = 24, step = 12 where code = 'RULE-1' $$,
  'a minimum that is a multiple of the step is accepted'
);
select throws_ok(
  $$ update public.products set min_quantity = 10, step = 12 where code = 'RULE-1' $$,
  '23514', null, 'a minimum that is not a multiple of the step is rejected'
);

select * from finish();
rollback;
