-- The contact details and the minimum order, editable by the admin. Exactly one row: the boolean key can only be
-- true and is unique, so a second row cannot exist. The migration creates the row; nobody inserts or deletes it.
create table public.site_settings (
  id boolean primary key default true check (id),
  -- Without ? & , ; < > " %, which could add headers or recipients to a mailto link.
  email text not null check (email ~ '^[^@[:space:]?&,;<>"%]+@[^@[:space:]?&,;<>"%]+\.[^@[:space:]?&,;<>"%]+$'),
  -- Compared with the order's net total, without IVA.
  min_order_net numeric(12, 2) not null check (min_order_net > 0),
  -- The username only, with no URL and no @: the link is built in the app.
  instagram text check (instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null
);

create trigger site_settings_set_audit_columns
  before insert or update on public.site_settings
  for each row execute function public.set_audit_columns();

alter table public.site_settings enable row level security;

-- No insert or delete policy on purpose: the row exists from this migration on.
create policy "Anyone can read the site settings" on public.site_settings
  for select to anon, authenticated using (true);
create policy "The admin updates the site settings" on public.site_settings
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- The email is a placeholder: the admin sets the real one in /admin/configuracion.
insert into public.site_settings (email, min_order_net, instagram)
values ('pedidos@example.com', 130000, 'lionel.distribuidora');
