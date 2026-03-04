-- App config table for remote feature flags and version gating
create table app_config (
  key text primary key,
  value text not null
);

alter table app_config enable row level security;

-- Public read: unauthenticated clients (e.g. version check before login) can read config
create policy "Public read access"
  on app_config for select
  to anon, authenticated
  using (true);

-- Seed initial values
insert into app_config (key, value) values
  ('android_min_version', '1.0.0');
