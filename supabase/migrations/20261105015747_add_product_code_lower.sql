-- Product URLs carry the code in lowercase. An exact match on this column avoids LIKE wildcards
-- (PostgREST reads * as %), gives each product one URL, and uses the unique index below.
alter table public.products
  add column code_lower text generated always as (lower(code)) stored;

-- The same rule as products_code_key (unique ignoring case), now on the column the app queries.
drop index public.products_code_key;
alter table public.products
  add constraint products_code_lower_key unique (code_lower);
