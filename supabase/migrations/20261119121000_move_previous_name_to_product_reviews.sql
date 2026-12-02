-- A product "for review" (Ventas 32 renamed it and the sync kept the old name) is the admin's own business, but RLS
-- filters rows, not columns, so a column of products would be readable by anyone who reads the product. The mark
-- moves to its own table, like the prices: closed to the public, read and cleared by the admin. The sync
-- writes it through a security definer function.
create table public.product_reviews (
  product_id uuid primary key references public.products (id) on delete cascade,
  previous_name text not null check (btrim(previous_name) <> ''),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null
);

create trigger product_reviews_set_audit_columns
  before insert or update on public.product_reviews
  for each row execute function public.set_audit_columns();

insert into public.product_reviews (product_id, previous_name)
select id, previous_name from public.products where previous_name is not null;

-- Its grant goes with it.
alter table public.products drop column previous_name;

alter table public.product_reviews enable row level security;
revoke all on public.product_reviews from anon, authenticated;
grant select, delete on public.product_reviews to authenticated;

create policy "The admin reads product reviews" on public.product_reviews
  for select to authenticated using ((select public.is_admin()));
create policy "The admin clears product reviews" on public.product_reviews
  for delete to authenticated using ((select public.is_admin()));
