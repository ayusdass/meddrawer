-- People's own data: the medicine box and past scans. Run as the owner, after roles.sql. Safe to run again.
-- The app names the signed-in person for one transaction (lib/account.ts). The rules below do the rest,
-- so a careless query in the app still cannot reach another person's rows.

create or replace function current_app_user() returns uuid
language sql stable set search_path = ''
as $$ select nullif(current_setting('app.user_id', true), '')::uuid $$;

create table if not exists box_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default current_app_user() references auth.users (id) on delete cascade,
  medicine_id int not null references medicines (id),
  expiry text check (expiry ~ '^20\d{2}-(0[1-9]|1[0-2])$'),
  photo bytea check (octet_length(photo) <= 60000),
  created_at timestamptz not null default now(),
  unique nulls not distinct (user_id, medicine_id, expiry)
);

create table if not exists scans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default current_app_user() references auth.users (id) on delete cascade,
  medicine_id int not null references medicines (id),
  expiry text check (expiry ~ '^20\d{2}-(0[1-9]|1[0-2])$'),
  photo bytea check (octet_length(photo) <= 60000),
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists scans_user on scans (user_id, created_at desc);

alter table box_items enable row level security;
alter table scans enable row level security;

drop policy if exists own_box on box_items;
create policy own_box on box_items for all to app_server
  using (user_id = current_app_user()) with check (user_id = current_app_user());
drop policy if exists own_scans on scans;
create policy own_scans on scans for all to app_server
  using (user_id = current_app_user()) with check (user_id = current_app_user());

-- Removes the signed-in person. Their box and scans go with them.
create or replace function delete_my_account() returns void
language sql security definer set search_path = ''
as $$ delete from auth.users where id = public.current_app_user() $$;

-- Supabase gives its public API roles access to new tables and functions. Take it back.
revoke all on box_items, scans from public, anon, authenticated;
revoke all on function delete_my_account(), current_app_user() from public, anon, authenticated;

grant select, insert, update, delete on box_items to app_server;
grant select, insert, delete on scans to app_server;
grant execute on function delete_my_account(), current_app_user() to app_server;
