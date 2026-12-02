begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

-- The migration creates the single row. A normal user a and an admin f, with ids the seed does not use.
insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000f');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-00000000000f');

set local role anon;
select is((select count(*)::int from public.site_settings), 1, 'anyone can read the settings');

select throws_ok('update public.site_settings set min_order_net = 1', '42501', null, 'anon cannot update the settings');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

-- RLS hides the row from an update instead of raising, so the check is that nothing changed.
update public.site_settings set min_order_net = 1;
select isnt((select min_order_net from public.site_settings), 1::numeric, 'a user who is not the admin cannot update the settings');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000f","role":"authenticated"}', true);

update public.site_settings set email = 'nuevo@example.com', phone = '11 5555 0001', min_order_net = 150000.50, instagram = 'nuevo_user.1';
select is(
  (select email || ' ' || phone || ' ' || min_order_net || ' ' || instagram from public.site_settings),
  'nuevo@example.com 11 5555 0001 150000.50 nuevo_user.1',
  'the admin updates the settings'
);
select is(
  (select updated_by from public.site_settings), '00000000-0000-0000-0000-00000000000f'::uuid,
  'the update records who made it'
);

update public.site_settings set instagram = null;
select is((select instagram from public.site_settings), null, 'the Instagram username is optional');

select throws_ok($$ update public.site_settings set email = 'not-an-email' $$, '23514', null, 'an email without a domain is rejected');
select throws_ok($$ update public.site_settings set email = 'a@b.com?bcc=x@evil.com' $$, '23514', null, 'an email that could add mailto headers is rejected');
select throws_ok($$ update public.site_settings set email = 'a@b.com,c@d.com' $$, '23514', null, 'an email with a comma is rejected');
select throws_ok($$ update public.site_settings set min_order_net = -5 $$, '23514', null, 'a negative minimum order is rejected');
select throws_ok($$ update public.site_settings set min_order_net = 10000000000 $$, '22003', null, 'a minimum order beyond the column range is rejected');
select throws_ok($$ update public.site_settings set instagram = repeat('a', 31) $$, '23514', null, 'an Instagram username over 30 characters is rejected');
select throws_ok($$ update public.site_settings set email = null $$, '23502', null, 'the email is required');
select throws_ok($$ update public.site_settings set min_order_net = 0 $$, '23514', null, 'the minimum order must be greater than 0');
select throws_ok(
  $$ update public.site_settings set instagram = 'https://instagram.com/lionel' $$,
  '23514', null, 'Instagram holds a username, not a URL'
);
select throws_ok($$ update public.site_settings set phone = null $$, '23502', null, 'the phone is required');
select throws_ok($$ update public.site_settings set phone = '   ' $$, '23514', null, 'a blank phone is rejected');
select throws_ok($$ update public.site_settings set phone = repeat('1', 31) $$, '23514', null, 'a phone over 30 characters is rejected');
select throws_ok(
  $$ insert into public.site_settings (email, phone, min_order_net) values ('otro@example.com', '11 5555 0000', 1) $$,
  '42501', null, 'a second row cannot be inserted'
);
select throws_ok(
  $$ delete from public.site_settings returning 1 $$,
  '42501', null, 'the row cannot be deleted'
);

select * from finish();
rollback;
