-- A client has the same id as its auth user.
create table public.clients (
  id uuid primary key references auth.users (id) on delete cascade,
  business_name text not null,
  store_name text not null,
  contact_name text not null,
  phone text not null,
  tax_id text not null unique check (tax_id ~ '^[0-9]{11}$'),
  address text not null,
  city text not null,
  -- Old 4-digit code or 8-character CPA, uppercase.
  postal_code text not null check (postal_code ~ '^([0-9]{4}|[A-Z][0-9]{4}[A-Z]{3})$'),
  status text not null default 'pending' check (status in ('pending', 'approved', 'blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null
);

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create trigger clients_set_audit_columns
  before insert or update on public.clients
  for each row execute function public.set_audit_columns();

-- security definer: policies must check admins without the caller being able to read it.
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create function public.is_approved_client()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.clients where id = auth.uid() and status = 'approved');
$$;

-- Policies run as the caller, so authenticated needs execute; anon must not call them as RPC.
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.is_approved_client() from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_approved_client() to authenticated;

alter table public.clients enable row level security;
alter table public.admins enable row level security;

-- admins has no policy on purpose: only is_admin() reads it.
create policy "Clients read their own row, the admin reads all" on public.clients
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
