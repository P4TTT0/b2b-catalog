begin;
create extension if not exists pgtap with schema extensions;
select plan(33);

-- Users: a approved client, c pending. Ids, tax ids and codes the seed does not use.
insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000005a0'),
  ('00000000-0000-0000-0000-0000000005c0');
insert into public.clients (id, business_name, store_name, contact_name, phone, tax_id, address, city, postal_code, status)
values
  ('00000000-0000-0000-0000-0000000005a0', 'Business', 'Store', 'Contact', '11 5555 0000', '20000000501', 'Calle 1', 'CABA', '1425', 'approved'),
  ('00000000-0000-0000-0000-0000000005c0', 'Business', 'Store', 'Contact', '11 5555 0000', '20000000502', 'Calle 1', 'CABA', '1425', 'pending');

-- Products: SEND-1 at 100, SEND-SALE at 200 on sale for 150, SEND-VAR with a Rojo variant, SEND-OFF to deactivate,
-- SEND-NOPRICE without a price, SEND-OFFSOLD to deactivate while sold out.
insert into public.categories (slug, name) values ('send-test', 'Send test');
insert into public.products (code, name, category_id, min_quantity, step)
select code, 'Name ' || code, c.id, 1, 1
from unnest(array['SEND-1', 'SEND-SALE', 'SEND-VAR', 'SEND-OFF', 'SEND-NOPRICE', 'SEND-OFFSOLD']) as code
cross join public.categories c where c.slug = 'send-test';
insert into public.product_prices (product_id, price, sale_price)
select id, case code when 'SEND-SALE' then 200 else 100 end, case code when 'SEND-SALE' then 150 end
from public.products where code like 'SEND-%';
delete from public.product_prices where product_id = (select id from public.products where code = 'SEND-NOPRICE');
insert into public.variants (product_id, name) select id, 'Rojo' from public.products where code = 'SEND-VAR';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005a0","role":"authenticated"}', true);

select throws_ok($$ select public.send_order() $$, 'P0002', 'The cart is empty', 'an empty cart cannot be sent');

do $$
begin
  perform public.add_to_cart('SEND-1', null, 3);
  perform public.add_to_cart('SEND-SALE', null, 2);
  perform public.add_to_cart('SEND-VAR', 'Rojo', 1);
  perform public.add_to_cart('SEND-OFF', null, 4);
end;
$$;

-- A sold-out line stops the order and leaves the cart as it was.
reset role;
update public.variants set is_sold_out = true where name = 'Rojo' and product_id = (select id from public.products where code = 'SEND-VAR');
set local role authenticated;
select throws_ok($$ select public.send_order() $$, '23514', 'Sold out', 'a sold-out line stops the order');
select is((select count(*)::int from public.cart_items), 4, 'a stopped order leaves the cart untouched');

reset role;
update public.variants set is_sold_out = false where name = 'Rojo';
update public.products set is_listed = false where code = 'SEND-OFF';
update public.products set display_name = 'Shown SEND-SALE' where code = 'SEND-SALE';
set local role authenticated;

select lives_ok($$ select set_config('test.order_id', public.send_order()::text, true) $$, 'an approved client sends the cart');
select is(
  (select client_id from public.orders where id = current_setting('test.order_id')::uuid),
  '00000000-0000-0000-0000-0000000005a0'::uuid, 'the order belongs to the client'
);
-- The code deployed before the note calls send_order with no arguments: it must still resolve and send no note.
select is(
  (select note from public.orders where id = current_setting('test.order_id')::uuid),
  null, 'send_order() with no arguments still works and saves no note'
);
select results_eq(
  $$ select product_code, product_name, variant_name, quantity, unit_price from public.order_items
     where order_id = current_setting('test.order_id')::uuid order by product_code $$,
  $$ values ('SEND-1', 'Name SEND-1', null, 3, 100.00::numeric(12, 2)),
            ('SEND-SALE', 'Shown SEND-SALE', null, 2, 150.00::numeric(12, 2)),
            ('SEND-VAR', 'Name SEND-VAR', 'Rojo', 1, 100.00::numeric(12, 2)) $$,
  'each line keeps the code, the name the site shows, variant, quantity and price to pay'
);

reset role;
select results_eq(
  $$ select p.code from public.cart_items ci join public.products p on p.id = ci.product_id
     where ci.client_id = '00000000-0000-0000-0000-0000000005a0' $$,
  $$ values ('SEND-OFF') $$,
  'the sent lines leave the cart and an inactive product stays for when it comes back'
);
select is(
  (select created_by from public.orders where id = current_setting('test.order_id')::uuid),
  '00000000-0000-0000-0000-0000000005a0'::uuid, 'the order is audited to the client'
);

-- Editing the product later never changes the sent order.
update public.product_prices set price = 999 where product_id = (select id from public.products where code = 'SEND-1');
select is(
  (select unit_price from public.order_items where order_id = current_setting('test.order_id')::uuid and product_code = 'SEND-1'),
  100.00::numeric(12, 2), 'a later price change leaves the order as it was'
);
set local role authenticated;

select throws_ok($$ select public.send_order() $$, 'P0002', 'The cart is empty', 'only hidden lines left is an empty cart');

-- Lines the cart page hides never stop an order, even a sold-out one: only the sendable line goes.
-- The lines go in first: the cart refuses an inactive or sold-out product, which turns so only later.
reset role;
insert into public.cart_items (client_id, product_id, quantity)
select '00000000-0000-0000-0000-0000000005a0', id, 1 from public.products where code in ('SEND-1', 'SEND-NOPRICE', 'SEND-OFFSOLD');
update public.products set is_listed = false, is_sold_out = true where code = 'SEND-OFFSOLD';
set local role authenticated;
select lives_ok(
  $$ select set_config('test.order_id', public.send_order()::text, true) $$,
  'an inactive sold-out line does not stop the order'
);
select results_eq(
  $$ select product_code from public.order_items where order_id = current_setting('test.order_id')::uuid $$,
  $$ values ('SEND-1') $$,
  'only the line with an active product and a price is sent'
);
reset role;
select results_eq(
  $$ select p.code from public.cart_items ci join public.products p on p.id = ci.product_id
     where ci.client_id = '00000000-0000-0000-0000-0000000005a0' order by p.code $$,
  $$ values ('SEND-NOPRICE'), ('SEND-OFF'), ('SEND-OFFSOLD') $$,
  'a line without a price and an inactive one stay in the cart'
);
set local role authenticated;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005c0","role":"authenticated"}', true);
select throws_ok(
  $$ select public.send_order() $$, '42501', 'Only an approved client sends orders', 'a pending client cannot send'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005a0","role":"authenticated"}', true);
select throws_ok(
  $$ insert into public.orders (client_id) values ('00000000-0000-0000-0000-0000000005a0') $$,
  '42501', null, 'a client cannot write orders directly'
);

-- The note: trimmed, blank is none, refused above 500 characters (measured after the trim). Each send needs a line.
do $$ begin perform public.add_to_cart('SEND-1', null, 1); end $$;
select throws_ok(
  $$ select public.send_order(repeat('x', 501)) $$, 'V3203', 'The note is too long', 'a note over 500 characters is refused'
);
select is(
  (select count(*)::int from public.cart_items ci join public.products p on p.id = ci.product_id where p.code = 'SEND-1'),
  1, 'a refused note leaves the cart untouched'
);

select lives_ok(
  $$ select set_config('test.order_id', public.send_order(E'  si no hay azul,\nmandar rojo \t\r\n')::text, true) $$,
  'an order is sent with a note'
);
select is(
  (select note from public.orders where id = current_setting('test.order_id')::uuid),
  E'si no hay azul,\nmandar rojo', 'the note is saved without the whitespace around it'
);

do $$ begin perform public.add_to_cart('SEND-1', null, 1); end $$;
select lives_ok(
  $$ select set_config('test.order_id', public.send_order(E' \n\t ')::text, true) $$, 'an order is sent with a blank note'
);
select is(
  (select note from public.orders where id = current_setting('test.order_id')::uuid), null, 'a blank note is saved as none'
);

do $$ begin perform public.add_to_cart('SEND-1', null, 1); end $$;
select lives_ok(
  $$ select set_config('test.order_id', public.send_order(' ' || repeat('é', 500) || ' ')::text, true) $$,
  'a note of exactly 500 characters is sent, the spaces around it not counted'
);
select is(
  (select char_length(note) from public.orders where id = current_setting('test.order_id')::uuid),
  500, 'the 500 characters are kept'
);

-- Non-breaking spaces (chr(160)) count as blanks too.
do $$ begin perform public.add_to_cart('SEND-1', null, 1); end $$;
select lives_ok(
  $$ select set_config('test.order_id', public.send_order(chr(160) || ' ' || chr(160))::text, true) $$,
  'an order is sent with a note of only non-breaking spaces'
);
select is(
  (select note from public.orders where id = current_setting('test.order_id')::uuid), null,
  'a note of only non-breaking spaces is saved as none'
);

do $$ begin perform public.add_to_cart('SEND-1', null, 1); end $$;
select lives_ok(
  $$ select set_config('test.order_id', public.send_order(chr(160) || ' azul' || chr(160))::text, true) $$,
  'an order is sent with a note padded with non-breaking spaces'
);
select is(
  (select note from public.orders where id = current_setting('test.order_id')::uuid), 'azul',
  'the non-breaking spaces around the note are trimmed'
);

reset role;
select is(
  (select count(*)::int from pg_proc where proname = 'send_order' and pronamespace = 'public'::regnamespace),
  1, 'send_order has no overload left from before the note'
);
select ok(not has_function_privilege('anon', 'public.send_order(text)', 'execute'), 'anon cannot call send_order');

-- The table itself refuses a note that is padded or blank, whatever writes it.
select throws_ok(
  $$ update public.orders set note = chr(160) || 'azul' where id = current_setting('test.order_id')::uuid $$,
  '23514', 'new row for relation "orders" violates check constraint "orders_note_check"', 'a note with leading whitespace is refused'
);
select throws_ok(
  $$ update public.orders set note = 'azul ' where id = current_setting('test.order_id')::uuid $$,
  '23514', 'new row for relation "orders" violates check constraint "orders_note_check"', 'a note with trailing whitespace is refused'
);
select throws_ok(
  $$ update public.orders set note = '' where id = current_setting('test.order_id')::uuid $$,
  '23514', 'new row for relation "orders" violates check constraint "orders_note_check"', 'a blank note is refused'
);

select * from finish();
rollback;
