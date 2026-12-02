begin;
create extension if not exists pgtap with schema extensions;
select plan(2);

-- Generic on purpose: a future table or view in public that bypasses RLS fails here.
select is_empty(
  $$ select tablename from pg_tables where schemaname = 'public' and not rowsecurity $$,
  'Every table in public has RLS enabled'
);

-- Views run with their owner's rights unless security_invoker is set; materialized views ignore RLS.
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public'
       and (c.relkind = 'm'
         or (c.relkind = 'v' and not coalesce('security_invoker=true' = any (c.reloptions), false))) $$,
  'No view in public bypasses RLS'
);

select * from finish();
rollback;
