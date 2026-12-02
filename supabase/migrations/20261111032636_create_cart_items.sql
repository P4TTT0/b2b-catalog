-- What a client is putting together before sending an order. It keeps no prices: the cart shows the current ones,
-- and sending will copy them into order_items. One line per product and variant; nulls not distinct, so a product
-- without variants also gets a single line.
create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  variant_id uuid references public.variants (id) on delete cascade,
  quantity int not null check (quantity > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  constraint cart_items_line_key unique nulls not distinct (client_id, product_id, variant_id)
);

-- Deleting a product or variant cascades here; the indexes keep that from scanning every cart.
create index cart_items_product_id_idx on public.cart_items (product_id);
create index cart_items_variant_id_idx on public.cart_items (variant_id);

create trigger cart_items_set_audit_columns
  before insert or update on public.cart_items
  for each row execute function public.set_audit_columns();

-- The rules a line follows, checked on every write so the API cannot skip them: the product is active (RLS hides
-- an inactive one, so it reads as missing), a product with variants takes one of its own and one without takes none,
-- and the quantity is the minimum plus whole steps. Sold out blocks adding, not changing a line already in the cart.
create function public.check_cart_item()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_product public.products;
  v_sold_out boolean;
begin
  select * into v_product from public.products where id = new.product_id and is_active;
  if not found then
    raise exception 'Product not available' using errcode = 'P0002';
  end if;

  if new.variant_id is null then
    if exists (select 1 from public.variants where product_id = new.product_id) then
      raise exception 'The product needs a variant' using errcode = '23514';
    end if;
    v_sold_out := v_product.is_sold_out;
  else
    select is_sold_out into v_sold_out
    from public.variants
    where id = new.variant_id and product_id = new.product_id;
    if not found then
      raise exception 'The variant is not one of the product''s' using errcode = '23514';
    end if;
  end if;

  if new.quantity < v_product.min_quantity or (new.quantity - v_product.min_quantity) % v_product.step <> 0 then
    raise exception 'The quantity must be the minimum plus whole steps' using errcode = '23514';
  end if;

  if tg_op = 'INSERT' and v_sold_out then
    raise exception 'Sold out' using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger cart_items_check
  before insert or update on public.cart_items
  for each row execute function public.check_cart_item();

alter table public.cart_items enable row level security;

-- Only an approved client has a cart, and only their own: nobody else reads or writes it, the admin included.
create policy "Approved clients manage their own cart" on public.cart_items
  for all to authenticated
  using (client_id = (select auth.uid()) and (select public.is_approved_client()))
  with check (client_id = (select auth.uid()) and (select public.is_approved_client()));

-- Adds to the caller's cart in one statement, by product code and variant name (null for none): adding the same
-- line again sums the quantities. security invoker, so RLS and check_cart_item apply as for any write.
-- An unknown code raises P0002 instead of adding nothing.
create function public.add_to_cart(p_code text, p_variant text, p_quantity integer)
returns void
language plpgsql
set search_path = ''
as $$
begin
  insert into public.cart_items (client_id, product_id, variant_id, quantity)
  select auth.uid(), p.id, v.id, p_quantity
  from public.products p
  left join public.variants v on v.product_id = p.id and v.name = p_variant
  where p.code_lower = lower(p_code)
  on conflict on constraint cart_items_line_key
  do update set quantity = public.cart_items.quantity + excluded.quantity;

  if not found then
    raise exception 'Product not available' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.add_to_cart(text, text, integer) from public, anon;
grant execute on function public.add_to_cart(text, text, integer) to authenticated;
