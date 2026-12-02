create table public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories (id) on delete restrict,
  slug text not null unique,
  name text not null,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  check (parent_id <> id)
);

create index categories_parent_id_idx on public.categories (parent_id);

-- Two levels at most: a subcategory's parent must be top-level, and a parent cannot become a child.
create function public.check_category_depth()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.parent_id is null then
    return new;
  end if;
  if exists (select 1 from public.categories where id = new.parent_id and parent_id is not null) then
    raise exception 'Categories allow at most two levels';
  end if;
  if exists (select 1 from public.categories where parent_id = new.id) then
    raise exception 'A category with subcategories cannot have a parent';
  end if;
  return new;
end;
$$;

create trigger categories_check_depth
  before insert or update of parent_id on public.categories
  for each row execute function public.check_category_depth();

create table public.products (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  name text not null,
  description text,
  category_id uuid not null references public.categories (id) on delete restrict,
  min_quantity int not null default 1 check (min_quantity > 0),
  step int not null default 1 check (step > 0),
  is_active boolean not null default true,
  is_sold_out boolean not null default false,
  new_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null
);

create index products_category_id_idx on public.products (category_id);
-- Case-insensitive: the Excel file, the photos and the distributor's system may differ in case.
create unique index products_code_key on public.products (lower(code));

create table public.variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  name text not null,
  is_sold_out boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  unique (product_id, name)
);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  path text not null unique,
  position smallint not null check (position between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  unique (product_id, position)
);

-- Prices have their own table because RLS filters rows, not columns.
create table public.product_prices (
  product_id uuid primary key references public.products (id) on delete cascade,
  price numeric(12, 2) not null check (price > 0),
  sale_price numeric(12, 2) check (sale_price > 0 and sale_price < price),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null
);

create trigger categories_set_audit_columns
  before insert or update on public.categories
  for each row execute function public.set_audit_columns();
create trigger products_set_audit_columns
  before insert or update on public.products
  for each row execute function public.set_audit_columns();
create trigger variants_set_audit_columns
  before insert or update on public.variants
  for each row execute function public.set_audit_columns();
create trigger product_images_set_audit_columns
  before insert or update on public.product_images
  for each row execute function public.set_audit_columns();
create trigger product_prices_set_audit_columns
  before insert or update on public.product_prices
  for each row execute function public.set_audit_columns();

create trigger product_prices_log_audit
  after insert or update or delete on public.product_prices
  for each row execute function public.log_audit('product_id');

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.variants enable row level security;
alter table public.product_images enable row level security;
alter table public.product_prices enable row level security;

create policy "Anyone can read categories" on public.categories
  for select to anon, authenticated using (true);
create policy "Anyone can read active products" on public.products
  for select to anon, authenticated using (is_active);
-- Children follow their product, so an inactive product leaks nothing.
create policy "Anyone can read variants of active products" on public.variants
  for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.is_active));
create policy "Anyone can read images of active products" on public.product_images
  for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.is_active));
-- product_prices has no policy on purpose: closed here; a later migration opens it to approved clients.
