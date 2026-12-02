-- NOT NULL still lets '' and '   ' through. tax_id and postal_code are left out: their regex checks already reject blanks.
alter table public.clients
  add constraint clients_business_name_not_blank check (btrim(business_name) <> ''),
  add constraint clients_store_name_not_blank check (btrim(store_name) <> ''),
  add constraint clients_contact_name_not_blank check (btrim(contact_name) <> ''),
  add constraint clients_phone_not_blank check (btrim(phone) <> ''),
  add constraint clients_address_not_blank check (btrim(address) <> ''),
  add constraint clients_city_not_blank check (btrim(city) <> '');
