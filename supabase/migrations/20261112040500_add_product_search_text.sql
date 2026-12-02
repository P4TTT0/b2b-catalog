-- The text the catalog search matches: the name and the code, in lowercase and without accents, so "lapices" finds
-- "Lápices". The app normalizes the search the same way (src/catalog/search.ts) and matches each word anywhere in it.
-- A computed field, so PostgREST filters by it like a column of products. It reads only what anon already can.
create function public.search_text(p public.products)
returns text
language sql
immutable
set search_path = ''
as $$
  select translate(lower(p.name || ' ' || p.code), 'áéíóúüñ', 'aeiouun');
$$;

revoke execute on function public.search_text(public.products) from public;
grant execute on function public.search_text(public.products) to anon, authenticated;
