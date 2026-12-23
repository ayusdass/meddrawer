create extension if not exists pg_trgm;

create table if not exists medicines (
  id int primary key,
  brand text not null,
  manufacturer text not null,
  salts jsonb not null,
  -- The source has only two salt columns, so a third salt may be missing.
  maybe_incomplete boolean not null,
  discontinued boolean not null
);

create index if not exists medicines_brand_trgm on medicines using gin (lower(brand) gin_trgm_ops);

create table if not exists scan_quota (
  key text not null,
  day date not null,
  count int not null,
  primary key (key, day)
);

-- Supabase's public API roles must see nothing. Only roles.sql adds a policy, for the app's login.
alter table medicines enable row level security;
alter table scan_quota enable row level security;
