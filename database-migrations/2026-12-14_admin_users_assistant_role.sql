-- Allow the 'assistant' role on admin_users (see lib/admin-permissions.ts).
-- The existing admin_users_role_check constraint rejects it, so inviting an
-- assistant fails with: violates check constraint "admin_users_role_check".
--
-- Apply via Supabase SQL editor BEFORE deploying the assistant-role app change.
-- Safe to run more than once. Existing 'admin' rows are unaffected.
--
-- To see the constraint before changing it:
--   select pg_get_constraintdef(oid) from pg_constraint
--   where conname = 'admin_users_role_check';

begin;

alter table public.admin_users
  drop constraint if exists admin_users_role_check;

alter table public.admin_users
  add constraint admin_users_role_check
  check (role in ('admin', 'assistant'));

commit;
