-- =============================================================================
-- Nettrack: health check
--
--   * heartbeats = "when did X last run?" The background job (every minute)
--     stamps the row 'scheduler' each time it runs. If that stamp gets old,
--     your dashboard shows a red warning, so a stopped job can't go unnoticed.
-- =============================================================================

create table public.heartbeats (
  name     text primary key,          -- e.g. 'scheduler'
  ran_at   timestamptz not null,      -- last time it started
  ok       boolean not null default true, -- did the last run finish without errors?
  detail   text                       -- short note, e.g. the error from the last run
);

alter table public.heartbeats enable row level security;
-- Only the admin can read it; the server (service role) writes it.
create policy heartbeats_admin_select on public.heartbeats for select to authenticated
  using (public.is_admin());
