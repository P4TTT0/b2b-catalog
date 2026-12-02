-- Fills the audit columns. On update created_at is locked and created_by can only become null (the
-- on delete set null of its FK), never another user, so clients cannot tamper with them.
create function public.set_audit_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.created_by := auth.uid();
  else
    new.created_at := old.created_at;
    new.created_by := case when new.created_by is null then null else old.created_by end;
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

create table public.audit_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_id text not null,
  action text not null check (action in ('insert', 'update', 'delete')),
  old_data jsonb,
  new_data jsonb,
  changed_by uuid default auth.uid(),
  changed_at timestamptz not null default now()
);

alter table public.audit_log enable row level security;

-- SECURITY DEFINER because audit_log has no insert policy: only this function writes to it.
-- The primary key column of the audited table is passed as the trigger argument.
create function public.log_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  audit_keys constant text[] := array['created_at', 'updated_at', 'created_by', 'updated_by'];
  old_row jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  new_row jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
begin
  if tg_op = 'UPDATE' and old_row - audit_keys = new_row - audit_keys then
    return null;
  end if;

  insert into public.audit_log (table_name, row_id, action, old_data, new_data)
  values (
    tg_table_name,
    coalesce(new_row, old_row) ->> tg_argv[0],
    lower(tg_op),
    old_row,
    new_row
  );
  return null;
end;
$$;
