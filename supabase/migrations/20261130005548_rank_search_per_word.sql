-- The listing filter matches each search word on its own, so the rank has to as well: comparing the joined text as one
-- phrase sent "agenda 15x21" on "AGENDA RY 15X21" and "24/6" (words "24" and "6") on "BROCHES 24/6" to the last rank.
-- Ranks: 0 no search, or one word that is the code (leading zeros aside, "8003" is the code "08003"); 1 every word starts a
-- word of the shown name and the name starts with the first; 2 every word starts a word of the name; 3 the rest.
-- Only letters, digits, dashes and spaces reach the regex, since anyone can call PostgREST with any header. An empty
-- request.headers (a direct SQL session) is no search instead of a JSON error.
create or replace function public.match_rank(p public.products)
returns integer
language sql
stable
set search_path = ''
as $$
  with search as (
    select regexp_split_to_array(nullif(btrim(left(regexp_replace(
      public.search_normalize(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-catalog-search', '')),
      '[^a-z0-9 -]', '', 'g'
    ), 100)), ''), ' +') as words
  ),
  shown as (
    select public.search_normalize(public.shown_name(p)) as name
  )
  select case
    when s.words is null then 0
    when cardinality(s.words) = 1 and ltrim(lower(p.code), '0') = ltrim(s.words[1], '0') then 0
    when exists (
      select 1 from unnest(s.words) w where n.name !~ ('(^|[^a-z0-9])' || w)
    ) then 3
    when n.name like s.words[1] || '%' then 1
    else 2
  end
  from search s, shown n;
$$;
