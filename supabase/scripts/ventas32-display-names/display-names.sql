-- Display names: run once by hand, after the first Ventas 32 sync. It reads a CSV (header code,display_name,
-- description,box_quantity) and, for each product it finds by code, sets the display name and the description where
-- they are empty, and the minimum quantity and step to the box quantity where they still have the default 1 and 1.
-- Anything already filled in is never touched, so running it again changes nothing.
--
-- Everything happens in one transaction that ends in a rollback unless apply is true:
--   dry run (default): psql -v ON_ERROR_STOP=1 -v csv=/path/names.csv -f display-names.sql
--   apply:             psql -v ON_ERROR_STOP=1 -v csv=/path/names.csv -v apply=true -f display-names.sql
-- It needs psql (the Supabase SQL editor has no meta-commands). The csv path is read by the psql client.
\if :{?apply}
\else
  \set apply false
\endif
\set ON_ERROR_STOP on

\if :{?csv}
\else
  do $$ begin raise exception 'Pass the CSV path with -v csv=/path/names.csv'; end $$;
\endif

-- psql does not expand variables in \copy, so the command is written to a file with the path quoted and then run.
\t on
\a
\o /tmp/display-names-copy.sql
select format('\copy csv_raw from %L with (format csv, header match, encoding ''UTF8'')', :'csv');
\o
\a
\t off

begin;

create temp table csv_raw (code text, display_name text, description text, box_quantity text) on commit drop;
\i /tmp/display-names-copy.sql
\! rm -f /tmp/display-names-copy.sql

-- Bad input stops the run before anything is written: a wrong quantity or a repeated code would apply the wrong value.
do $$
declare
  v_bad text;
begin
  if exists (select 1 from csv_raw where btrim(coalesce(code, '')) = '') then
    raise exception 'The CSV has rows without a code';
  end if;

  select string_agg(distinct btrim(code) || ' (' || box_quantity || ')', ', ') into v_bad
  from csv_raw
  where btrim(coalesce(box_quantity, '')) <> '' and btrim(box_quantity) !~ '^[1-9][0-9]{0,8}$';
  if v_bad is not null then
    raise exception 'box_quantity must be a positive integer: %', v_bad;
  end if;

  select string_agg(c, ', ') into v_bad
  from (select lower(btrim(code)) as c from csv_raw group by 1 having count(*) > 1) d;
  if v_bad is not null then
    raise exception 'Duplicated codes in the CSV: %', v_bad;
  end if;
end;
$$;

create temp table csv_names on commit drop as
select lower(btrim(code)) as code_lower,
  btrim(code) as code,
  nullif(btrim(display_name), '') as display_name,
  nullif(btrim(description), '') as description,
  nullif(btrim(box_quantity), '')::int as box_quantity
from csv_raw;

\echo
\echo '1. CSV codes that are not in the products table: they are ignored.'
select n.code
from csv_names n
left join public.products p on p.code_lower = n.code_lower
where p.id is null
order by n.code;

\echo
\echo '2. Values that will be skipped because the product already has one (kept as they are).'
select
  count(*) filter (where n.display_name is not null and p.display_name is not null) as display_name_already_set,
  count(*) filter (where n.description is not null and coalesce(btrim(p.description), '') <> '') as description_already_set,
  count(*) filter (where n.box_quantity > 1 and (p.min_quantity <> 1 or p.step <> 1)) as min_and_step_not_default
from csv_names n
join public.products p on p.code_lower = n.code_lower;

create temp table applied (source text, products int) on commit drop;

with done as (
  update public.products p
  set display_name = n.display_name
  from csv_names n
  where p.code_lower = n.code_lower and n.display_name is not null and p.display_name is null
  returning 1
)
insert into applied select 'display name', count(*) from done;

with done as (
  update public.products p
  set description = n.description
  from csv_names n
  where p.code_lower = n.code_lower and n.description is not null and coalesce(btrim(p.description), '') = ''
  returning 1
)
insert into applied select 'description', count(*) from done;

with done as (
  update public.products p
  set min_quantity = n.box_quantity, step = n.box_quantity
  from csv_names n
  where p.code_lower = n.code_lower and n.box_quantity > 1 and p.min_quantity = 1 and p.step = 1
  returning 1
)
insert into applied select 'min quantity and step from box_quantity', count(*) from done;

\echo
\echo 'Summary (what this run sets, kept only with apply=true):'
select * from applied;

\if :apply
  \echo 'COMMIT: the changes are kept.'
  commit;
\else
  \echo 'ROLLBACK: dry run, nothing was written. Run it again with -v apply=true to keep the changes.'
  rollback;
\endif
