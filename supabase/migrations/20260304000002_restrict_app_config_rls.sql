-- Restrict app_config public read to known safe keys only.
-- Previously "using (true)" exposed all rows; tighten to an explicit allowlist
-- so any future sensitive config keys are private by default.
drop policy if exists "Public read access" on public.app_config;

create policy "Public read access"
  on public.app_config for select
  to anon, authenticated
  using (key in ('android_min_version'));
