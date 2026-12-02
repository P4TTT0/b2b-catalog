-- Supabase grants anon and authenticated every privilege on each new table in public.
-- RLS covers select, insert, update and delete, but not truncate, and the app uses
-- neither references nor trigger. Revoke the three as defense in depth.
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;

-- Future tables created by postgres, the role that runs migrations. Default privileges
-- of supabase_admin (tables made from the dashboard) cannot be changed from here.
alter default privileges for role postgres in schema public
  revoke truncate, references, trigger on tables from anon, authenticated;
