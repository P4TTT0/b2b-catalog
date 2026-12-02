-- The icon and accent color of a top-level category, chosen by the admin from the closed lists of
-- src/catalog/categoryStyle.ts (keep both in step). Subcategories carry the defaults and nothing reads them: every
-- product surface shows its top-level category.
alter table public.categories
  add column icon text not null default 'tag'
    check (icon in (
      'archive', 'backpack', 'baby', 'book-open', 'book-text', 'bookmark', 'briefcase', 'brush', 'calculator',
      'calendar', 'files', 'folder', 'feather', 'gamepad', 'gift', 'graduation-cap', 'highlighter', 'eraser',
      'library', 'mail', 'notebook', 'package', 'palette', 'paperclip', 'party', 'pen', 'pencil', 'pin', 'printer',
      'puzzle', 'clipboard', 'ruler', 'shapes', 'sparkles', 'stamp', 'star', 'sticker', 'tag', 'scissors'
    )),
  add column accent text not null default 'sky'
    check (accent in ('pink', 'indigo', 'aqua', 'purple', 'yellow', 'sky', 'orange', 'fuchsia', 'terracotta'));

-- What the code used to assign by slug, for the databases that already have these categories.
update public.categories c
set icon = s.icon, accent = s.accent
from (values
  ('adhesivos-y-cintas', 'sticker', 'pink'),
  ('archivo', 'archive', 'indigo'),
  ('arte-y-manualidades', 'palette', 'aqua'),
  ('carpetas', 'folder', 'purple'),
  ('cuadernos-y-agendas', 'notebook', 'pink'),
  ('escolar', 'backpack', 'yellow'),
  ('escritura', 'pencil', 'sky'),
  ('jugueteria-y-regaleria', 'gift', 'purple'),
  ('libros-comerciales', 'book-text', 'aqua'),
  ('oficina', 'briefcase', 'indigo'),
  ('papeles', 'files', 'yellow')
) as s (slug, icon, accent)
where c.slug = s.slug and c.parent_id is null;
