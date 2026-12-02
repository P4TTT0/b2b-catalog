-- Puts the categories of one level in the given order, positions 1 to n, in one statement: the top-level categories
-- when p_parent_id is null, or the subcategories of that parent. The list must be exactly the categories of that level.
-- security invoker, so only the admin's policy lets it change anything.
create function public.set_category_order(p_parent_id uuid, p_category_ids uuid[])
returns void
language plpgsql
set search_path = ''
as $$
begin
  if cardinality(p_category_ids) <> (
      select count(*) from public.categories where parent_id is not distinct from p_parent_id
    )
    or cardinality(p_category_ids) <> (
      select count(*) from public.categories
      where parent_id is not distinct from p_parent_id and id = any (p_category_ids)
    ) then
    raise exception 'The list must hold exactly the categories of the level' using errcode = '23514';
  end if;

  update public.categories c
  set position = o.position
  from unnest(p_category_ids) with ordinality as o (id, position)
  where c.id = o.id;
end;
$$;

revoke execute on function public.set_category_order(uuid, uuid[]) from public, anon;
grant execute on function public.set_category_order(uuid, uuid[]) to authenticated;
