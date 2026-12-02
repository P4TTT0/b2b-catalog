begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

-- Users: a and b approved clients, c pending, f admin. Ids, tax ids and codes the seed does not use.
insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b'),
  ('00000000-0000-0000-0000-00000000000c'),
  ('00000000-0000-0000-0000-00000000000f');
insert into public.clients (id, business_name, store_name, contact_name, phone, tax_id, address, city, postal_code, status)
select id, 'Business', 'Store', 'Contact', '11 5555 0000', '2000000000' || row_number() over (order by id), 'Calle 1', 'CABA', '1425',
  case right(id::text, 1) when 'c' then 'pending' else 'approved' end
from auth.users where id::text like '00000000-0000-0000-0000-00000000000_' and right(id::text, 1) in ('a', 'b', 'c');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-00000000000f');

-- Products: CART-1 sold by 6 from 6, CART-VAR with a free and a sold-out variant, CART-SOLD sold out, CART-OFF inactive.
insert into public.categories (slug, name) values ('cart-test', 'Cart test');
insert into public.products (code, name, category_id, min_quantity, step, is_listed, is_sold_out)
select p.code, p.code, c.id, p.min_quantity, p.step, p.is_listed, p.is_sold_out
from (values
  ('CART-1', 6, 6, true, false),
  ('CART-VAR', 12, 12, true, false),
  ('CART-SOLD', 12, 12, true, true),
  ('CART-OFF', 12, 12, false, false)
) as p (code, min_quantity, step, is_listed, is_sold_out)
cross join public.categories c where c.slug = 'cart-test';
insert into public.variants (product_id, name, is_sold_out)
select id, v.name, v.is_sold_out from public.products, (values ('Rojo', false), ('Azul', true)) as v (name, is_sold_out)
where code = 'CART-VAR';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select lives_ok($$ select public.add_to_cart('cart-1', null, 6) $$, 'an approved client adds a product, by its code in any case');
select lives_ok($$ select public.add_to_cart('CART-1', null, 12) $$, 'adding the same product again works');
select is(
  (select quantity from public.cart_items where client_id = '00000000-0000-0000-0000-00000000000a'),
  18, 'adding the same line again sums the quantities'
);

select throws_ok(
  $$ update public.cart_items set quantity = 10 where client_id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', 'The quantity must be the minimum plus whole steps', 'a quantity off the steps is rejected'
);
select throws_ok(
  $$ select public.add_to_cart('CART-VAR', 'Rojo', 6) $$,
  '23514', 'The quantity must be the minimum plus whole steps', 'a quantity under the minimum is rejected'
);
select throws_ok(
  $$ select public.add_to_cart('CART-VAR', null, 12) $$,
  '23514', 'The product needs a variant', 'a product with variants needs one'
);
select throws_ok(
  $$ insert into public.cart_items (client_id, product_id, variant_id, quantity)
     select '00000000-0000-0000-0000-00000000000a', p.id, v.id, 6
     from public.products p, public.variants v
     where p.code = 'CART-1' and v.product_id = (select id from public.products where code = 'CART-VAR') and v.name = 'Rojo' $$,
  '23514', 'The variant is not one of the product''s', 'a variant of another product is rejected'
);
select lives_ok($$ select public.add_to_cart('CART-VAR', 'Rojo', 12) $$, 'a free variant is added');
select throws_ok(
  $$ select public.add_to_cart('CART-VAR', 'Azul', 12) $$,
  '23514', 'Sold out', 'a sold-out variant cannot be added'
);
select throws_ok(
  $$ select public.add_to_cart('CART-SOLD', null, 12) $$,
  '23514', 'Sold out', 'a sold-out product cannot be added'
);
select throws_ok(
  $$ select public.add_to_cart('CART-OFF', null, 12) $$,
  'P0002', 'Product not available', 'an inactive product cannot be added'
);
select throws_ok(
  $$ select public.add_to_cart('NO-SUCH-CODE', null, 12) $$,
  'P0002', 'Product not available', 'an unknown code raises instead of adding nothing'
);

-- A line already in the cart can still change when its product sells out.
reset role;
update public.products set is_sold_out = true where code = 'CART-1';
set local role authenticated;
select lives_ok(
  $$ update public.cart_items set quantity = 12
     where product_id = (select id from public.products where code = 'CART-1') $$,
  'a line of a product that sold out can still change'
);

-- Other users.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is_empty('select 1 from public.cart_items', 'another client cannot read the cart');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select throws_ok(
  $$ select public.add_to_cart('CART-VAR', 'Rojo', 12) $$,
  '42501', 'new row violates row-level security policy for table "cart_items"', 'a pending client has no cart'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000f","role":"authenticated"}', true);
select is_empty('select 1 from public.cart_items', 'the admin cannot read carts');

reset role;
select ok(
  not has_function_privilege('anon', 'public.add_to_cart(text, text, integer)', 'execute'),
  'anon cannot call add_to_cart'
);

select * from finish();
rollback;
