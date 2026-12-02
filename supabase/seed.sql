-- Dev data only. Never put production data here.

insert into public.categories (slug, name, position, icon, accent) values
  ('escolar', 'Escolar', 1, 'backpack', 'yellow'),
  ('cuadernos-y-agendas', 'Cuadernos y agendas', 2, 'notebook', 'pink'),
  ('escritura', 'Escritura', 3, 'pencil', 'sky'),
  ('arte-y-manualidades', 'Arte y manualidades', 4, 'palette', 'aqua'),
  ('oficina', 'Oficina', 5, 'briefcase', 'indigo'),
  ('jugueteria-y-regaleria', 'Juguetería y regalería', 6, 'gift', 'purple');

insert into public.categories (parent_id, slug, name, position)
select id, 'mochilas', 'Mochilas', 1 from public.categories where slug = 'escolar';

insert into public.categories (parent_id, slug, name, position)
select id, 'cuadernos-escolares', 'Cuadernos escolares', 1 from public.categories where slug = 'cuadernos-y-agendas';

insert into public.products
  (code, name, category_id, min_quantity, step, is_listed, is_sold_out, new_until)
select p.code, p.name, c.id, p.min_quantity, p.step, p.is_listed, p.is_sold_out, p.new_until
from (values
  ('CU-0412', 'Cuaderno A4 tapa dura rayado · 84 hojas', 'cuadernos-y-agendas', 12, 12, true, false, null::date),
  ('RS-0206', 'Resaltadores pastel · x 6', 'escritura', 12, 12, true, false, null),
  ('TE-1200', 'Témperas escolares · 12 colores', 'arte-y-manualidades', 12, 12, true, false, null),
  ('CI-1830', 'Cinta adhesiva 18 mm x 30 m', 'oficina', 12, 12, true, false, null),
  ('AG-2705', 'Agenda 2027 semanal A5', 'oficina', 12, 12, true, false, current_date + 30),
  ('LC-0024', 'Lápices de colores · x 24', 'arte-y-manualidades', 12, 12, true, false, current_date + 30),
  ('MO-1600', 'Mochila escolar 16"', 'escolar', 12, 12, true, true, current_date + 30),
  ('GE-0004', 'Set de geometría · 4 piezas', 'escolar', 12, 12, true, false, current_date + 30),
  ('00123', 'Goma de borrar blanca', 'escolar', 20, 20, true, false, null),
  ('00850', 'Carpeta N°3 con anillos', 'escolar', 6, 6, true, false, null),
  ('00977', 'Cuaderno Rivadavia forrado (temporada)', 'cuadernos-y-agendas', 12, 12, false, false, null),
  ('PA-0099', 'Papel glasé metalizado (temporada)', 'arte-y-manualidades', 10, 10, false, false, null),
  -- 2 days back: the Argentine day lags UTC, so 1 day back can still be today there.
  ('NV-0001', 'Block de dibujo N°5 (novedad vencida)', 'arte-y-manualidades', 12, 12, true, false, current_date - 2),
  ('OF-0804', 'Marcadores al agua · x 12', 'escritura', 12, 12, true, false, null),
  ('OF-AGOT', 'Cartuchera triple (oferta agotada)', 'escolar', 6, 6, true, false, null)
) as p (code, name, category_slug, min_quantity, step, is_listed, is_sold_out, new_until)
join public.categories c on c.slug = p.category_slug;

-- A name the admin rewrote, and a product for review (the sync copied the old name when Ventas 32 changed it).
update public.products set display_name = 'Resaltadores pastel, set de 6' where code = 'RS-0206';
insert into public.product_reviews (product_id, previous_name)
select id, 'Carpeta oficio con anillos' from public.products where code = '00850';

-- The Ventas 32 rubro and subrubro of each product: information from the sync, not the shop category. The last two
-- products have no category yet, so they stay hidden until the admin files them.
update public.products p
set rubro_code = m.rubro_code, rubro_name = m.rubro_name, subrubro_code = m.subrubro_code, subrubro_name = m.subrubro_name
from (values
  ('CU-0412', '01', 'Útiles escolares', '01', 'Cuadernos'),
  ('00977', '01', 'Útiles escolares', '01', 'Cuadernos'),
  ('00123', '01', 'Útiles escolares', '02', 'Escolar varios'),
  ('00850', '01', 'Útiles escolares', '02', 'Escolar varios'),
  ('MO-1600', '01', 'Útiles escolares', '03', 'Mochilas'),
  ('RS-0206', '02', 'Escritura y arte', '01', 'Escritura'),
  ('OF-0804', '02', 'Escritura y arte', '01', 'Escritura')
) as m (code, rubro_code, rubro_name, subrubro_code, subrubro_name)
where p.code = m.code;

insert into public.products (code, name, rubro_code, rubro_name, subrubro_code, subrubro_name)
values
  ('SR-0001', 'Cinta de enmascarar 24 mm (sin categoría)', '03', 'Papelería', '01', 'Cintas'),
  ('SR-0002', 'Etiquetas autoadhesivas (sin categoría)', '03', 'Papelería', '02', 'Etiquetas');

insert into public.product_prices (product_id, price, sale_price)
select pr.id, v.price, v.sale_price
from (values
  ('CU-0412', 2450.00, 1990.00),
  ('RS-0206', 3120.00, 2650.00),
  ('TE-1200', 4380.00, 3790.00),
  ('CI-1830', 690.00, 550.00),
  ('AG-2705', 8900.00, null),
  ('LC-0024', 5250.00, null),
  ('MO-1600', 21400.00, null),
  ('GE-0004', 1540.00, null),
  ('00123', 180.00, null),
  ('00850', 3600.00, null),
  ('00977', 1200.00, null),
  ('PA-0099', 2000.00, 1500.00),
  ('NV-0001', 1800.00, null),
  ('OF-0804', 1000.00, 804.00),
  ('OF-AGOT', 2000.00, 1500.00)
) as v (code, price, sale_price)
join public.products pr on pr.code = v.code;

insert into public.variants (product_id, name, is_sold_out, position)
select pr.id, v.name, v.is_sold_out, v.position
from (values
  ('Rojo', false, 1),
  ('Azul', false, 2),
  ('Verde', true, 3)
) as v (name, is_sold_out, position)
cross join public.products pr
where pr.code = '00850';

-- Every variant sold out: the product shows as Agotado.
insert into public.variants (product_id, name, is_sold_out, position)
select pr.id, v.name, true, v.position
from (values ('Rosa', 1), ('Celeste', 2)) as v (name, position)
cross join public.products pr
where pr.code = 'OF-AGOT';

-- Child of the inactive product: it must stay hidden from the public.
insert into public.variants (product_id, name)
select id, 'Azul' from public.products where code = '00977';

insert into public.product_images (product_id, path, position)
select id, code || '/1.jpg', 1 from public.products where code in ('CU-0412', '00123');
insert into public.product_images (product_id, path, position)
select id, code || '/2.jpg', 2 from public.products where code = 'CU-0412';

-- Local users. All share the password "lionel123" and can log in with email and password.
-- GoTrue fails to scan NULL token columns, so they are set to ''.
-- created_at is set here so "newest first" shows in the admin panel; the clients reuse it below.
with seeded as (
  insert into auth.users
    (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
     confirmation_token, recovery_token, email_change_token_new, email_change,
     raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
    extensions.crypt('lionel123', extensions.gen_salt('bf')), u.created_at,
    '', '', '', '',
    '{"provider":"email","providers":["email"]}', '{}', u.created_at, u.created_at
  from (values
    ('a0000000-0000-0000-0000-000000000001'::uuid, 'admin@example.com', now() - interval '60 days'),
    ('c0000000-0000-0000-0000-000000000001', 'pendiente1@example.com', now() - interval '2 hours'),
    ('c0000000-0000-0000-0000-000000000002', 'pendiente2@example.com', now() - interval '1 day'),
    ('c0000000-0000-0000-0000-000000000003', 'pendiente3@example.com', now() - interval '3 days'),
    ('c0000000-0000-0000-0000-000000000004', 'aprobado1@example.com', now() - interval '12 days'),
    ('c0000000-0000-0000-0000-000000000005', 'aprobado2@example.com', now() - interval '25 days'),
    ('c0000000-0000-0000-0000-000000000006', 'aprobado3@example.com', now() - interval '35 days'),
    ('c0000000-0000-0000-0000-000000000007', 'bloqueado1@example.com', now() - interval '45 days')
  ) as u (id, email, created_at)
  returning id, email, created_at
)
insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select id::text, id,
  jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true, 'phone_verified', false),
  'email', created_at, created_at, created_at
from seeded;

insert into public.admins (user_id) values ('a0000000-0000-0000-0000-000000000001');

-- The audit trigger forces created_at and updated_at to now(); it is off here so the dates are coherent:
-- created_at comes from the user, updated_at is the last change (approval, or the block 5 days later).
alter table public.clients disable trigger clients_set_audit_columns;

insert into public.clients
  (id, business_name, store_name, contact_name, phone, tax_id, address, city, postal_code,
   status, approved_at, created_at, updated_at)
select c.id, c.business_name, c.store_name, c.contact_name, c.phone, c.tax_id, c.address, c.city,
  c.postal_code, c.status, c.approved_at, u.created_at,
  case c.status
    when 'pending' then u.created_at
    when 'blocked' then c.approved_at + interval '5 days'
    else c.approved_at
  end
from (values
  ('c0000000-0000-0000-0000-000000000001'::uuid, 'Librería Sol S.R.L.', 'Librería Sol', 'María Fernández',
   '11 4555 0101', '30711111111', 'Av. Rivadavia 4520', 'CABA', '1424', 'pending', null::timestamptz),
  ('c0000000-0000-0000-0000-000000000002', 'Papelera del Centro S.A.', 'Papelera del Centro', 'Julián Gómez',
   '351 422 0202', '30722222225', 'Obispo Trejo 215', 'Córdoba', 'X5000ABC', 'pending', null),
  ('c0000000-0000-0000-0000-000000000003', 'Kiosco Escolar Pérez', 'Kiosco Escolar', 'Lucía Pérez',
   '341 433 0303', '20333333334', 'Mitre 1890', 'Rosario', '2000', 'pending', null),
  ('c0000000-0000-0000-0000-000000000004', 'Mayorista Norte S.A.', 'Mayorista Norte', 'Carlos Ruiz',
   '381 444 0404', '30744444442', 'Av. Sarmiento 750', 'San Miguel de Tucumán', '4000', 'approved',
   now() - interval '10 days'),
  ('c0000000-0000-0000-0000-000000000005', 'Librería Cuyo S.R.L.', 'Librería Cuyo', 'Ana Morales',
   '261 455 0505', '30755555556', 'San Martín 1320', 'Mendoza', '5500', 'approved',
   now() - interval '20 days'),
  ('c0000000-0000-0000-0000-000000000006', 'Útiles del Sur S.A.', 'Útiles del Sur', 'Diego Sosa',
   '291 466 0606', '30766666678', 'Alsina 245', 'Bahía Blanca', 'B8000ABC', 'approved',
   now() - interval '30 days'),
  ('c0000000-0000-0000-0000-000000000007', 'Regalería Luna S.R.L.', 'Regalería Luna', 'Sofía Díaz',
   '223 477 0707', '30777777773', 'Güemes 3010', 'Mar del Plata', '7600', 'blocked',
   now() - interval '40 days')
) as c (id, business_name, store_name, contact_name, phone, tax_id, address, city, postal_code,
        status, approved_at)
join auth.users u on u.id = c.id;

alter table public.clients enable trigger clients_set_audit_columns;
