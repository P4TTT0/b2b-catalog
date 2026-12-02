-- How the catalog search normalizes text: lowercase and without accents. search_text and match_rank share it; the app
-- normalizes the search the same way (src/catalog/search.ts).
create function public.search_normalize(value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select translate(lower(value), 'áéíóúüñ', 'aeiouun');
$$;

revoke execute on function public.search_normalize(text) from public;
grant execute on function public.search_normalize(text) to anon, authenticated;

create or replace function public.search_text(p public.products)
returns text
language sql
immutable
set search_path = ''
as $$
  select public.search_normalize(p.name || ' ' || p.code);
$$;

-- How well a product matches the search, for ordering results: 0 the exact code, 1 a name that starts with the search,
-- 2 a word of the name that starts with it, 3 anything else that matched (the search inside a word, or part of the
-- code). 0 for every product without a search.
-- A computed field takes only the row, so the search arrives in the x-catalog-search request header, which PostgREST
-- exposes as request.headers. The app sends the normalized words joined by spaces; anything else is stripped here too,
-- since anyone can call PostgREST with any header: only letters, digits, dashes and spaces reach the regex and LIKE.
-- Callable by anon and authenticated; it reads only what anon already can.
create function public.match_rank(p public.products)
returns integer
language sql
stable
set search_path = ''
as $$
  with search as (
    select left(regexp_replace(
      public.search_normalize(coalesce(current_setting('request.headers', true)::json ->> 'x-catalog-search', '')),
      '[^a-z0-9 -]', '', 'g'
    ), 100) as q
  )
  select case
    when q = '' then 0
    when lower(p.code) = q then 0
    when public.search_normalize(p.name) like q || '%' then 1
    when public.search_normalize(p.name) ~ ('(^|[^a-z0-9])' || q) then 2
    else 3
  end
  from search;
$$;

revoke execute on function public.match_rank(public.products) from public;
grant execute on function public.match_rank(public.products) to anon, authenticated;
