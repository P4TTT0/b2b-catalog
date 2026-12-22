begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

-- Users: a approved client (flag on later), b approved client (flag off), f admin. Ids, tax ids and codes the seed
-- does not use.
insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000006a0'),
  ('00000000-0000-0000-0000-0000000006b0'),
  ('00000000-0000-0000-0000-0000000006f0');
insert into public.clients (id, business_name, store_name, contact_name, phone, tax_id, address, city, postal_code, status)
values
  ('00000000-0000-0000-0000-0000000006a0', 'Business', 'Store A', 'Contact', '11 5555 0000', '20000000601', 'Calle 1', 'CABA', '1425', 'approved'),
  ('00000000-0000-0000-0000-0000000006b0', 'Business', 'Store B', 'Contact', '11 5555 0000', '20000000602', 'Calle 1', 'CABA', '1425', 'approved');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-0000000006f0');

-- MIN-1 at 100 and a minimum of 1000: three units are 300 net, ten reach it.
insert into public.categories (slug, name) values ('min-test', 'Min test');
insert into public.products (code, name, category_id, min_quantity, step)
select 'MIN-1', 'Name MIN-1', c.id, 1, 1 from public.categories c where c.slug = 'min-test';
insert into public.product_prices (product_id, price) select id, 100 from public.products where code = 'MIN-1';
update public.site_settings set min_order_net = 1000;

select is(
  (select minimum_required from public.clients where id = '00000000-0000-0000-0000-0000000006a0'),
  false, 'the minimum is not required by default'
);
select ok(
  not has_function_privilege('anon', 'public.set_client_minimum_required(uuid,boolean)', 'execute'),
  'anon cannot execute set_client_minimum_required'
);

-- A client cannot set their own flag, by function or by a direct update.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000006b0","role":"authenticated"}', true);
select throws_ok(
  $$ select public.set_client_minimum_required('00000000-0000-0000-0000-0000000006b0', true) $$,
  '42501', 'Only an admin can change a client minimum order', 'a client cannot change the flag through the function'
);
select throws_ok(
  $$ update public.clients set minimum_required = true where id = '00000000-0000-0000-0000-0000000006b0' $$,
  '42501', null, 'a client cannot update the flag directly'
);

-- The admin turns it on for a, and an unknown client is reported.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000006f0","role":"authenticated"}', true);
select lives_ok(
  $$ select public.set_client_minimum_required('00000000-0000-0000-0000-0000000006a0', true) $$,
  'an admin turns the minimum on'
);
select throws_ok(
  $$ select public.set_client_minimum_required('00000000-0000-0000-0000-0000000006ff', true) $$,
  'P0002', 'Client not found', 'an unknown client is reported'
);
reset role;
select is(
  (select minimum_required from public.clients where id = '00000000-0000-0000-0000-0000000006a0'),
  true, 'the flag is on for the client the admin chose'
);
select is(
  (select minimum_required from public.clients where id = '00000000-0000-0000-0000-0000000006b0'),
  false, 'the other client keeps it off'
);

-- With the flag on, an order below the minimum is refused and the cart stays as it was.
insert into public.cart_items (client_id, product_id, quantity)
select c.id, p.id, 3 from public.products p cross join public.clients c
where p.code = 'MIN-1' and c.id in ('00000000-0000-0000-0000-0000000006a0', '00000000-0000-0000-0000-0000000006b0');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000006a0","role":"authenticated"}', true);
select throws_ok(
  $$ select public.send_order() $$, 'V3202', 'Below the minimum order', 'below the minimum is refused when it is required'
);
select is((select count(*)::int from public.cart_items), 1, 'a refused order leaves the cart untouched');

-- At the minimum it goes through.
reset role;
update public.cart_items set quantity = 10 where client_id = '00000000-0000-0000-0000-0000000006a0';
set local role authenticated;
select lives_ok($$ select public.send_order() $$, 'an order that reaches the minimum is sent');

-- With the flag off, any amount is sent.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000006b0","role":"authenticated"}', true);
select lives_ok($$ select public.send_order() $$, 'below the minimum is sent when it is not required');

-- The admin turns it off again.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000006f0","role":"authenticated"}', true);
select lives_ok(
  $$ select public.set_client_minimum_required('00000000-0000-0000-0000-0000000006a0', false) $$,
  'an admin turns the minimum off'
);

select * from finish();
rollback;
