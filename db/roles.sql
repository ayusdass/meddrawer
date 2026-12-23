-- Run as the owner, after schema.sql. Safe to run again.
-- app_server has no password yet, so nobody can log in with it. Set one yourself and never save it here:
--   alter role app_server password '...';
do $$
begin
  if not exists (select from pg_roles where rolname = 'app_server') then
    create role app_server login;
  end if;
end
$$;

grant usage on schema public to app_server;
grant select on medicines to app_server;
grant select, insert, update on scan_quota to app_server;

drop policy if exists app_reads on medicines;
create policy app_reads on medicines for select to app_server using (true);

drop policy if exists app_counts on scan_quota;
create policy app_counts on scan_quota for all to app_server using (true) with check (true);
