begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b');

-- The triggers read the user from the JWT claims, so no role switch is needed.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

insert into public.categories (slug, name) values ('audit-test', 'Audit test');
insert into public.products (code, name, category_id)
select 'AUDIT-1', 'Audit product', id from public.categories where slug = 'audit-test';
select set_config('test.product_id', id::text, true) from public.products where code = 'AUDIT-1';

-- Price changes are logged.
insert into public.product_prices (product_id, price) values (current_setting('test.product_id')::uuid, 100);
select results_eq(
  $$ select action, old_data, (new_data ->> 'price')::numeric, changed_by
     from public.audit_log where row_id = current_setting('test.product_id') $$,
  $$ values ('insert'::text, null::jsonb, 100::numeric, '00000000-0000-0000-0000-00000000000a'::uuid) $$,
  'a price insert is logged with its new value and author'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
update public.product_prices set price = 150 where product_id = current_setting('test.product_id')::uuid;
select results_eq(
  $$ select (old_data ->> 'price')::numeric, (new_data ->> 'price')::numeric, changed_by
     from public.audit_log where row_id = current_setting('test.product_id') and action = 'update' $$,
  $$ values (100::numeric, 150::numeric, '00000000-0000-0000-0000-00000000000b'::uuid) $$,
  'a price change is logged with old and new values and its author'
);

-- Another user rewrites the same values: only the audit columns change, so nothing is logged.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
update public.product_prices set price = 150 where product_id = current_setting('test.product_id')::uuid;
select is(
  (select updated_by from public.product_prices where product_id = current_setting('test.product_id')::uuid),
  '00000000-0000-0000-0000-00000000000a'::uuid, 'the no-op update did change the audit columns'
);
select is(
  (select count(*) from public.audit_log where row_id = current_setting('test.product_id') and action = 'update'),
  1::bigint, 'an update that only touches audit columns writes no audit row'
);

delete from public.product_prices where product_id = current_setting('test.product_id')::uuid;
select results_eq(
  $$ select (old_data ->> 'price')::numeric, new_data, changed_by
     from public.audit_log where row_id = current_setting('test.product_id') and action = 'delete' $$,
  $$ values (150::numeric, null::jsonb, '00000000-0000-0000-0000-00000000000a'::uuid) $$,
  'a price delete is logged with its old value and author'
);
select is(
  (select count(*) from public.audit_log
   where table_name = 'product_prices' and row_id = current_setting('test.product_id')),
  3::bigint, 'each log row names the product price it belongs to'
);

-- Audit columns: created_by cannot be replaced by another user.
select is(
  (select created_by from public.categories where slug = 'audit-test'),
  '00000000-0000-0000-0000-00000000000a'::uuid, 'an insert records its author'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
update public.categories
set name = 'Renamed', created_by = '00000000-0000-0000-0000-00000000000b'
where slug = 'audit-test';
select is(
  (select created_by from public.categories where slug = 'audit-test'),
  '00000000-0000-0000-0000-00000000000a'::uuid, 'another user cannot replace created_by'
);
select is(
  (select updated_by from public.categories where slug = 'audit-test'),
  '00000000-0000-0000-0000-00000000000b'::uuid, 'an update records who made it'
);

-- The FK's ON DELETE SET NULL is an update on the row: the trigger must let it through.
select lives_ok(
  $$ delete from auth.users where id = '00000000-0000-0000-0000-00000000000a' $$,
  'a user who authored rows can be deleted'
);
select is(
  (select created_by from public.categories where slug = 'audit-test'),
  null::uuid, 'deleting the author sets created_by to null'
);
select is(
  (select count(*) from public.audit_log where row_id = current_setting('test.product_id')),
  3::bigint, 'deleting a user keeps the audit history'
);

select * from finish();
rollback;
