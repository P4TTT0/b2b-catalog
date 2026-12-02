-- The distributor's phone, printed on the order note. The default fills the existing row and is dropped right after:
-- later rows would never be inserted anyway. It is a placeholder: the admin sets the real one in /admin/configuracion.
alter table public.site_settings
  add column phone text not null default '11 5555 0000'
  check (char_length(btrim(phone)) between 1 and 30);

alter table public.site_settings alter column phone drop default;
