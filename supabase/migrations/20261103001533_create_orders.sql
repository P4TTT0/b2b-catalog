-- Random uuid, never a sequence: a client must not infer how many orders the distributor gets.
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null
);

create index orders_client_id_idx on public.orders (client_id);

-- A line copies the product data, so editing or deleting a product never changes a sent order.
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  variant_id uuid references public.variants (id) on delete set null,
  product_code text not null,
  product_name text not null,
  variant_name text,
  quantity int not null check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null
);

create index order_items_order_id_idx on public.order_items (order_id);
-- Deleting a product or variant sets these to null; the indexes keep that from scanning every line.
create index order_items_product_id_idx on public.order_items (product_id);
create index order_items_variant_id_idx on public.order_items (variant_id);

create trigger orders_set_audit_columns
  before insert or update on public.orders
  for each row execute function public.set_audit_columns();
create trigger order_items_set_audit_columns
  before insert or update on public.order_items
  for each row execute function public.set_audit_columns();

alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create policy "Clients read their own orders, the admin reads all" on public.orders
  for select to authenticated
  using (client_id = (select auth.uid()) or (select public.is_admin()));
create policy "Clients read lines of their own orders, the admin reads all" on public.order_items
  for select to authenticated
  using (
    (select public.is_admin())
    or exists (select 1 from public.orders o where o.id = order_id and o.client_id = (select auth.uid()))
  );
