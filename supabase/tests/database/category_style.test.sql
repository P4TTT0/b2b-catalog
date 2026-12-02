begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

-- The admin.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select lives_ok(
  $$ insert into public.categories (slug, name, icon, accent) values ('sty-a', 'Sty A', 'book-text', 'purple') $$,
  'the admin creates a category with an icon and a color of the lists'
);
select results_eq(
  $$ insert into public.categories (slug, name) values ('sty-b', 'Sty B') returning icon, accent $$,
  $$ values ('tag', 'sky') $$,
  'a category without a choice gets the generic icon and color'
);
select lives_ok(
  $$ update public.categories set icon = 'gift', accent = 'pink' where slug = 'sty-a' $$,
  'the admin changes the icon and the color'
);
select throws_ok(
  $$ update public.categories set icon = 'skull' where slug = 'sty-a' $$,
  '23514', null, 'an icon outside the list is rejected'
);
select throws_ok(
  $$ update public.categories set accent = 'red' where slug = 'sty-a' $$,
  '23514', null, 'a color outside the list is rejected'
);

select * from finish();
rollback;
