-- One row per upload of the Ventas 32 prices: what the sync did, or why it failed. The admin panel reads
-- the latest to show whether the agent in José's PC is still working. Rows older than 30 days are deleted on insert.
create table public.ventas32_syncs (
  id bigint generated always as identity primary key,
  received_at timestamptz not null default now(),
  ok boolean not null,
  error text,
  updated int not null default 0,
  unchanged int not null default 0,
  zero_prices int not null default 0,
  duplicates int not null default 0,
  invalid_rows int not null default 0,
  -- Codes of Ventas 32 that match no product.
  unknown_codes text[] not null default '{}',
  check (ok = (error is null))
);

create index ventas32_syncs_received_at_idx on public.ventas32_syncs (received_at desc);

alter table public.ventas32_syncs enable row level security;

-- No write policy: only the functions below write, as service_role.
create policy "The admin reads the Ventas 32 syncs" on public.ventas32_syncs
  for select to authenticated using ((select public.is_admin()));

revoke insert, update, delete, truncate on public.ventas32_syncs from anon, authenticated;
revoke select on public.ventas32_syncs from anon;

create function public.prune_ventas32_syncs()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  delete from public.ventas32_syncs where received_at < now() - interval '30 days';
  return null;
end;
$$;

create trigger ventas32_syncs_prune
  after insert on public.ventas32_syncs
  for each statement execute function public.prune_ventas32_syncs();

-- When the stale-sync alert email last went out (a single row), so a failed send is retried on the next hourly run and
-- the next email still waits 24 hours after a good one. Only the alert route writes it, as service_role.
create table public.ventas32_alert_state (
  id boolean primary key default true check (id),
  sent_at timestamptz not null
);

alter table public.ventas32_alert_state enable row level security;

revoke all on public.ventas32_alert_state from anon, authenticated;

-- Applies the list price of Ventas 32 in one transaction. p_prices is a json array of {code, price}, codes already
-- normalized by the server; p_duplicates is how many codes the server found twice (it keeps the latest) and p_invalid_rows how many rows it skipped for a blank code or an impossible price. Products match
-- by code ignoring case. A price of 0 or less is skipped and counted. A missing price row is created, and only a row
-- whose price really changes is written, so audit_log holds real changes. The sync runs with the service key, so the
-- audit columns have no user: the run is identified by its ventas32_syncs row.
-- A product on sale keeps its discount percentage: the sale price is recalculated in whole pesos, and dropped when it
-- would not stay under the price. Returns the counts.
create function public.apply_ventas32_prices(p_prices jsonb, p_duplicates int, p_invalid_rows int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated int;
  v_unchanged int;
  v_zero_prices int;
  v_unknown text[];
begin
  with input as (
    select e.value ->> 'code' as code, (e.value ->> 'price')::numeric(12, 2) as price, e.n
    from jsonb_array_elements(p_prices) with ordinality as e (value, n)
  ),
  matched as (
    -- If two codes reach the same product (different case), the last one wins.
    select distinct on (p.id) p.id as product_id, i.price
    from input i
    join public.products p on p.code_lower = lower(i.code)
    where i.price > 0
    order by p.id, i.n desc
  ),
  written as (
    insert into public.product_prices as pp (product_id, price)
    select product_id, price from matched
    on conflict (product_id) do update
      set price = excluded.price,
          sale_price = (
            select s.sale
            from (select round(excluded.price * pp.sale_price / pp.price) as sale) s
            where s.sale > 0 and s.sale < excluded.price
          )
      where pp.price is distinct from excluded.price
    returning 1
  )
  select
    (select count(*) from written),
    (select count(*) from matched) - (select count(*) from written),
    (select count(*) from input where price <= 0),
    array(
      select i.code from input i
      where i.price > 0 and not exists (select 1 from public.products p where p.code_lower = lower(i.code))
      order by i.code
    )
  into v_updated, v_unchanged, v_zero_prices, v_unknown;

  insert into public.ventas32_syncs (ok, updated, unchanged, zero_prices, duplicates, invalid_rows, unknown_codes)
  values (true, v_updated, v_unchanged, v_zero_prices, p_duplicates, p_invalid_rows, v_unknown);

  return jsonb_build_object(
    'updated', v_updated,
    'unchanged', v_unchanged,
    'unknown', cardinality(v_unknown),
    'zero_prices', v_zero_prices,
    'duplicates', p_duplicates,
    'invalid_rows', p_invalid_rows
  );
end;
$$;

-- A failed attempt: the agent keeps retrying, and the panel shows the reason.
create function public.record_ventas32_failure(p_error text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.ventas32_syncs (ok, error) values (false, left(p_error, 500));
$$;

revoke execute on function public.apply_ventas32_prices(jsonb, int, int) from public, anon, authenticated;
grant execute on function public.apply_ventas32_prices(jsonb, int, int) to service_role;
revoke execute on function public.record_ventas32_failure(text) from public, anon, authenticated;
grant execute on function public.record_ventas32_failure(text) to service_role;
