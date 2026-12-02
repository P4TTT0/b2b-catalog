-- A product without variants is sold out by its own flag (see sold_out()). When its last variant is deleted, copy that
-- variant's state onto the flag, so the product keeps being sold out, or available, as it was. Security invoker: it
-- writes only what the deleting admin's policies allow.
create function public.keep_sold_out_on_last_variant_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.variants v where v.product_id = old.product_id and v.id <> old.id
  ) then
    update public.products set is_sold_out = old.is_sold_out where id = old.product_id;
  end if;
  return old;
end;
$$;

create trigger keep_sold_out_on_last_variant_delete
before delete on public.variants
for each row execute function public.keep_sold_out_on_last_variant_delete();
