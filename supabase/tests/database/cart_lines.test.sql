begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

-- Users: a approved, c pending. Ids and tax ids the seed does not use.
insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000c');
insert into public.clients (id, business_name, store_name, contact_name, phone, tax_id, address, city, postal_code, status)
select id, 'Business', 'Store', 'Contact', '11 5555 0000', '2000000000' || row_number() over (order by id), 'Calle 1', 'CABA', '1425',
  case right(id::text, 1) when 'c' then 'pending' else 'approved' end
from auth.users where id::text like '00000000-0000-0000-0000-00000000000_';

-- LINES-VAR sold by 12 from 12, with three free variants and one sold out.
insert into public.categories (slug, name) values ('lines-test', 'Lines test');
insert into public.products (code, name, category_id, min_quantity, step)
select 'LINES-VAR', 'LINES-VAR', id, 12, 12 from public.categories where slug = 'lines-test';
insert into public.variants (product_id, name, is_sold_out)
select p.id, v.name, v.is_sold_out from public.products p, (values ('Rojo', false), ('Verde', false), ('Negro', false), ('Azul', true)) as v (name, is_sold_out)
where p.code = 'LINES-VAR';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select lives_ok(
  $$ select public.add_to_cart_lines('lines-var', '[{"variant":"Rojo","quantity":12},{"variant":"Verde","quantity":24}]') $$,
  'an approved client adds several lines at once'
);
select results_eq(
  $$ select v.name::text, ci.quantity from public.cart_items ci join public.variants v on v.id = ci.variant_id order by v.name $$,
  $$ values ('Rojo'::text, 12), ('Verde'::text, 24) $$,
  'every line is in the cart'
);

select throws_ok(
  $$ select public.add_to_cart_lines('LINES-VAR', '[{"variant":"Negro","quantity":12},{"variant":"Rojo","quantity":12},{"variant":"Azul","quantity":12}]') $$,
  '23514', 'Sold out', 'a sold-out line fails the call'
);
select throws_ok(
  $$ select public.add_to_cart_lines('LINES-VAR', '[{"variant":"Rojo","quantity":12},{"variant":"Verde","quantity":13}]') $$,
  '23514', 'The quantity must be the minimum plus whole steps', 'a line off the steps fails the call'
);
-- A failed call undoes its earlier lines, new and existing: there is no Negro, and Rojo is still 12, not 36.
select results_eq(
  $$ select v.name::text, ci.quantity from public.cart_items ci join public.variants v on v.id = ci.variant_id order by v.name $$,
  $$ values ('Rojo'::text, 12), ('Verde'::text, 24) $$,
  'a failed call adds none of its lines'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select throws_ok(
  $$ select public.add_to_cart_lines('LINES-VAR', '[{"variant":"Rojo","quantity":12}]') $$,
  '42501', 'new row violates row-level security policy for table "cart_items"', 'a pending client has no cart'
);

reset role;
select ok(
  not has_function_privilege('anon', 'public.add_to_cart_lines(text, jsonb)', 'execute'),
  'anon cannot call add_to_cart_lines'
);

select * from finish();
rollback;
