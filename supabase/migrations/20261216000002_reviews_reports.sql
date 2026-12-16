-- =============================================================================
-- Nettrack Phase 2: review requests and monthly reports
--
--   * review_requests  = one row per booked couple we ask for a review
--                        (after the wedding, plus at most one reminder)
--   * monthly_reports  = one row per client per month: the report we emailed
--
-- Same security as Phase 1: Row Level Security on, suppliers only see their own.
-- =============================================================================

-- ---------- review requests ----------
create table public.review_requests (
  id              uuid primary key default gen_random_uuid(),
  client_id       uuid not null references public.clients(id) on delete cascade,
  enquiry_id      uuid not null unique,      -- one review request per couple, ever
  to_email        text not null,
  -- scheduled = waiting to send, sent = first email gone (reminder may follow),
  -- reminded = reminder gone (finished), clicked = they opened the review link (finished),
  -- cancelled / failed = finished without sending
  status          text not null default 'scheduled' check (status in (
                    'scheduled','sent','reminded','clicked','cancelled','failed')),
  next_action_at  timestamptz,               -- when the scheduler should look at it next
  -- secret code in the review link, so we can count clicks
  click_token     text not null unique default replace(gen_random_uuid()::text, '-', ''),
  sent_at          timestamptz,
  reminder_sent_at timestamptz,
  clicked_at       timestamptz,
  click_count      int not null default 0,
  attempts         int not null default 0,
  error            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  -- the review request must belong to an enquiry of the SAME client
  foreign key (enquiry_id, client_id) references public.enquiries(id, client_id) on delete cascade
);
create index review_requests_due_idx on public.review_requests(next_action_at) where next_action_at is not null;
create index review_requests_client_idx on public.review_requests(client_id, created_at desc);
create index review_requests_to_idx on public.review_requests(lower(to_email));
create trigger review_requests_updated_at before update on public.review_requests
  for each row execute function public.set_updated_at();

-- ---------- monthly reports ----------
create table public.monthly_reports (
  client_id   uuid not null references public.clients(id) on delete cascade,
  month       date not null check (extract(day from month) = 1),  -- always the 1st
  status      text not null default 'sending' check (status in ('sending','sent','failed')),
  stats       jsonb not null default '{}'::jsonb,   -- the figures that were emailed
  sent_to     text,
  sent_at     timestamptz,
  attempts    int not null default 0,
  error       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (client_id, month)                    -- one report per client per month
);
create trigger monthly_reports_updated_at before update on public.monthly_reports
  for each row execute function public.set_updated_at();

-- ---------- Row Level Security ----------
alter table public.review_requests enable row level security;
alter table public.monthly_reports enable row level security;

-- Suppliers can see their review requests and cancel them (update); only the server creates them.
create policy review_requests_select on public.review_requests for select to authenticated
  using (public.can_access(client_id));
create policy review_requests_update on public.review_requests for update to authenticated
  using (public.can_access(client_id)) with check (public.can_access(client_id));

-- Reports are read-only for people; the server writes them.
create policy monthly_reports_select on public.monthly_reports for select to authenticated
  using (public.can_access(client_id));

-- ---------- Who is due a review request? ----------
-- Booked couples whose wedding was at least `review_delay_days` ago (and not more
-- than `max_age_days` ago), whose supplier has a review link and isn't paused,
-- who haven't been asked before and haven't unsubscribed.
create or replace function public.review_candidates(max_age_days int default 365, max_rows int default 50)
returns table (enquiry_id uuid, client_id uuid, email text)
language sql stable set search_path = public as $$
  select e.id, e.client_id, e.email
  from public.enquiries e
  join public.clients c on c.id = e.client_id
  where e.status = 'booked'
    and e.wedding_date is not null
    and e.email is not null
    and coalesce(c.google_review_link, '') <> ''
    and not c.automations_paused
    and e.wedding_date + c.review_delay_days <= (now() at time zone 'Europe/London')::date
    and e.wedding_date >= (now() at time zone 'Europe/London')::date - max_age_days
    and not exists (select 1 from public.review_requests r where r.enquiry_id = e.id)
    and not exists (select 1 from public.suppressions s
                    where s.client_id = e.client_id and s.email = lower(e.email))
  order by e.wedding_date
  limit max_rows;
$$;
-- Only the server (service role) may call it.
revoke execute on function public.review_candidates(int, int) from public, anon, authenticated;
grant execute on function public.review_candidates(int, int) to service_role;
