begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

-- RLS does not cover these privileges, so no table may grant them to the API roles.
select is(
  (select count(*)::int
   from pg_class c
   cross join lateral aclexplode(c.relacl) a
   where c.relnamespace = 'public'::regnamespace
     and c.relkind in ('r', 'p')
     and a.grantee in ('anon'::regrole, 'authenticated'::regrole)
     and a.privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER')),
  0,
  'no table in public grants truncate, references or trigger to anon or authenticated'
);

-- anon only reads, and the tables written through functions or as security definer grant no writes to the API.
select is(
  (select count(*)::int
   from pg_class c
   cross join lateral aclexplode(c.relacl) a
   where c.relnamespace = 'public'::regnamespace
     and c.relkind in ('r', 'p')
     and c.relname <> 'privileges_probe'
     and a.grantee = 'anon'::regrole
     and a.privilege_type in ('INSERT', 'UPDATE', 'DELETE')),
  0,
  'no table in public grants insert, update or delete to anon'
);

select is(
  (select count(*)::int
   from pg_class c
   cross join lateral aclexplode(c.relacl) a
   where c.oid in ('public.admins'::regclass, 'public.audit_log'::regclass)
     and a.grantee in ('anon'::regrole, 'authenticated'::regrole)),
  0,
  'admins and audit_log grant nothing to anon or authenticated'
);

select is(
  (select count(*)::int
   from pg_class c
   cross join lateral aclexplode(c.relacl) a
   where c.oid in ('public.clients'::regclass, 'public.orders'::regclass, 'public.order_items'::regclass)
     and a.grantee = 'authenticated'::regrole
     and a.privilege_type in ('INSERT', 'UPDATE', 'DELETE')),
  0,
  'clients, orders and order_items grant no writes to authenticated'
);

select is(
  (select array_agg(a.privilege_type::text order by a.privilege_type)
   from pg_class c
   cross join lateral aclexplode(c.relacl) a
   where c.oid = 'public.site_settings'::regclass
     and a.grantee = 'authenticated'::regrole
     and a.privilege_type in ('SELECT', 'INSERT', 'UPDATE', 'DELETE')),
  array['SELECT', 'UPDATE'],
  'site_settings grants authenticated only select and update'
);

-- A table created now, as the migration owner, must not get them either.
create table public.privileges_probe (id int);
select is(
  (select count(*)::int
   from pg_class c
   cross join lateral aclexplode(c.relacl) a
   where c.oid = 'public.privileges_probe'::regclass
     and a.grantee in ('anon'::regrole, 'authenticated'::regrole)
     and a.privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER')),
  0,
  'a new table does not grant them to anon or authenticated'
);

select is(
  (select count(*)::int
   from pg_class c
   cross join lateral aclexplode(c.relacl) a
   where c.oid = 'public.privileges_probe'::regclass
     and a.grantee = 'authenticated'::regrole
     and a.privilege_type in ('SELECT', 'INSERT', 'UPDATE', 'DELETE')),
  4,
  'a new table keeps select, insert, update and delete for authenticated'
);

select * from finish();
rollback;
