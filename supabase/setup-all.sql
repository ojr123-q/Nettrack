-- Nettrack: COMPLETE database setup for a NEW Supabase project.
-- Paste this whole file into Supabase → SQL Editor → New query, then press Run. Once only.
-- (Made automatically from supabase/migrations by `npm run db:setup-file`. Don't edit by hand.)

-- ===== 20261216000001_init.sql =====
-- =============================================================================
-- Nettrack: database structure (Phase 1)
--
-- Plain-English summary:
--   * clients        = the wedding suppliers you look after (one row each)
--   * client_users   = which login belongs to which supplier
--   * admin_users    = logins that are "admin" (you)
--   * enquiries      = each couple who got in touch with a supplier
--   * messages       = every email in or out for an enquiry (drafts, sent, replies)
--   * suppressions   = couples who unsubscribed (we never email them again)
--   * audit_log      = who did what, and when (UK GDPR record keeping)
--   * system_events  = errors and warnings, shown on the admin Logs page
--
-- SECURITY: every table has Row Level Security (RLS) switched on.
-- That means the database itself refuses to show Supplier A's rows to
-- Supplier B, even if there were a bug in the website code.
-- The server's "service role" key bypasses RLS; it is only ever used in
-- server-side code (never sent to a browser).
-- =============================================================================

-- ---------- helper: keep updated_at fresh ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- admins ----------
create table public.admin_users (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ---------- clients (suppliers) ----------
create table public.clients (
  id                       uuid primary key default gen_random_uuid(),
  slug                     text not null unique
                           check (slug ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  business_name            text not null,
  business_type            text not null check (business_type in (
                             'dj','photographer','videographer','florist','band',
                             'photo_booth','caterer','mobile_bar','other')),
  area_covered             text,
  website                  text,
  instagram                text,
  -- packages: [{ "name": "Gold", "price_from": 895, "includes": "..." }]
  packages                 jsonb not null default '[]'::jsonb,
  share_prices             boolean not null default true,  -- may the AI give a price guide?
  deposit_info             text,
  booking_process          text,
  tone_examples            text[] not null default '{}',   -- 3-5 real past replies
  -- faqs: [{ "q": "...", "a": "..." }]
  faqs                     jsonb not null default '[]'::jsonb,
  availability_mode        text not null default 'check_with_me'
                           check (availability_mode in ('calendar_link','check_with_me')),
  calendar_link            text,
  booking_link             text,
  contract_link            text,
  sign_off_name            text not null,
  phone                    text,
  email_signature          text,
  contact_email            text not null,   -- supplier's real inbox
  login_email              text,            -- email they log in with
  reply_mode               text not null default 'approve'
                           check (reply_mode in ('approve','auto')),
  followup_days            int[] not null default '{2,5,10,21}',
  followups_need_approval  boolean not null default false,
  google_review_link       text,
  review_delay_days        int not null default 7,
  baseline_reply_hours     numeric,         -- how slow they were before (for reports)
  automations_paused       boolean not null default false,
  plan                     text not null default 'starter',
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);
create trigger clients_updated_at before update on public.clients
  for each row execute function public.set_updated_at();

create table public.client_users (
  client_id  uuid not null references public.clients(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (client_id, user_id)
);
create index client_users_user_idx on public.client_users(user_id);

-- ---------- enquiries ----------
create table public.enquiries (
  id                uuid primary key default gen_random_uuid(),
  client_id         uuid not null references public.clients(id) on delete cascade,
  source            text not null check (source in ('form','email','manual')),
  source_ref        text unique,            -- id of the forwarded email (stops duplicates)
  couple_name       text,
  email             text,
  phone             text,
  wedding_date      date,
  venue             text,
  guest_count       int,
  budget            text,
  message           text,
  original_email    text,                   -- full forwarded email, for reference
  status            text not null default 'new' check (status in (
                      'new','replied','follow_up','call_booked','booked','lost')),
  value_pence       int check (value_pence is null or value_pence >= 0),
  -- secret code put in the reply-to address so we can match the couple's reply
  reply_token       text not null unique default replace(gen_random_uuid()::text, '-', ''),
  sequence_active   boolean not null default true,  -- false = follow-ups stopped
  consent_basis     text not null default 'couple_enquired',  -- PECR: why we may email them
  needs_attention   text,                    -- a note for a human, e.g. "no email address"
  received_at       timestamptz not null default now(),
  first_reply_at    timestamptz,
  couple_replied_at timestamptz,
  status_changed_at timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (id, client_id)
);
create index enquiries_client_idx on public.enquiries(client_id, received_at desc);
create trigger enquiries_updated_at before update on public.enquiries
  for each row execute function public.set_updated_at();

-- ---------- messages ----------
create table public.messages (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references public.clients(id) on delete cascade,
  enquiry_id    uuid not null,
  direction     text not null check (direction in ('outbound','inbound')),
  kind          text not null check (kind in (
                  'initial_reply','follow_up','closing','couple_reply','manual')),
  step          int not null default 0,     -- 0 = first reply, 1..n = follow-ups
  status        text not null check (status in (
                  'scheduled','pending_approval','approved','sending','sent',
                  'failed','rejected','cancelled','received')),
  scheduled_for timestamptz,
  to_email      text,
  subject       text,
  body          text,
  ai_flags      text[] not null default '{}',  -- warnings from the safety checker
  approved_by   uuid,
  approved_at   timestamptz,
  sent_at       timestamptz,
  provider_id   text unique,                   -- Resend's email id
  error         text,
  attempts      int not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- this pair guarantees a message can only point at an enquiry of the SAME client
  foreign key (enquiry_id, client_id) references public.enquiries(id, client_id) on delete cascade
);
create index messages_due_idx on public.messages(status, scheduled_for);
create index messages_enquiry_idx on public.messages(enquiry_id, created_at);
create index messages_to_sent_idx on public.messages(lower(to_email), sent_at);
create trigger messages_updated_at before update on public.messages
  for each row execute function public.set_updated_at();

-- ---------- unsubscribes (PECR) ----------
create table public.suppressions (
  client_id  uuid not null references public.clients(id) on delete cascade,
  email      text not null check (email = lower(email)),
  reason     text not null default 'unsubscribed',
  created_at timestamptz not null default now(),
  primary key (client_id, email)
);

-- ---------- audit log (UK GDPR: who sent what and when) ----------
create table public.audit_log (
  id          bigint generated always as identity primary key,
  client_id   uuid references public.clients(id) on delete cascade,
  enquiry_id  uuid,          -- no foreign key: entry survives if the enquiry is deleted
  actor       text not null, -- 'system', 'admin:<email>', 'supplier:<email>', 'couple'
  action      text not null,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index audit_log_client_idx on public.audit_log(client_id, created_at desc);

-- ---------- system events (errors for the Logs page) ----------
create table public.system_events (
  id          bigint generated always as identity primary key,
  client_id   uuid references public.clients(id) on delete cascade,
  level       text not null check (level in ('info','warning','error')),
  source      text not null,
  message     text not null,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index system_events_created_idx on public.system_events(created_at desc);

-- =============================================================================
-- Access helpers used by the security rules
-- (security definer = they can read the membership tables even though those
--  tables have their own rules; search_path is pinned for safety)
-- =============================================================================
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

create or replace function public.is_member(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.client_users
                 where client_id = cid and user_id = auth.uid());
$$;

create or replace function public.can_access(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or public.is_member(cid);
$$;

-- Suppliers may edit their own details, but NOT these admin-only fields.
create or replace function public.protect_client_admin_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.slug is distinct from old.slug
       or new.automations_paused is distinct from old.automations_paused
       or new.plan is distinct from old.plan
       or new.login_email is distinct from old.login_email then
      raise exception 'Only an admin can change slug, plan, login email or pause status';
    end if;
  end if;
  return new;
end $$;
create trigger clients_protect_admin_fields before update on public.clients
  for each row execute function public.protect_client_admin_fields();

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table public.admin_users   enable row level security;
alter table public.clients       enable row level security;
alter table public.client_users  enable row level security;
alter table public.enquiries     enable row level security;
alter table public.messages      enable row level security;
alter table public.suppressions  enable row level security;
alter table public.audit_log     enable row level security;
alter table public.system_events enable row level security;

-- admin_users: you can see your own row; nobody can write (server only)
create policy admin_users_select on public.admin_users for select to authenticated
  using (user_id = auth.uid());

-- client_users: see your own memberships; admin manages them
create policy client_users_select on public.client_users for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy client_users_admin_write on public.client_users for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- clients
create policy clients_select on public.clients for select to authenticated
  using (public.can_access(id));
create policy clients_update on public.clients for update to authenticated
  using (public.can_access(id)) with check (public.can_access(id));
create policy clients_insert on public.clients for insert to authenticated
  with check (public.is_admin());
create policy clients_delete on public.clients for delete to authenticated
  using (public.is_admin());

-- enquiries
create policy enquiries_select on public.enquiries for select to authenticated
  using (public.can_access(client_id));
create policy enquiries_insert on public.enquiries for insert to authenticated
  with check (public.can_access(client_id));
create policy enquiries_update on public.enquiries for update to authenticated
  using (public.can_access(client_id)) with check (public.can_access(client_id));
create policy enquiries_delete on public.enquiries for delete to authenticated
  using (public.is_admin());

-- messages
create policy messages_select on public.messages for select to authenticated
  using (public.can_access(client_id));
create policy messages_insert on public.messages for insert to authenticated
  with check (public.can_access(client_id));
create policy messages_update on public.messages for update to authenticated
  using (public.can_access(client_id)) with check (public.can_access(client_id));

-- suppressions: can view and add; only admin can remove
create policy suppressions_select on public.suppressions for select to authenticated
  using (public.can_access(client_id));
create policy suppressions_insert on public.suppressions for insert to authenticated
  with check (public.can_access(client_id));
create policy suppressions_delete on public.suppressions for delete to authenticated
  using (public.is_admin());

-- audit_log + system_events: read-only (written by the server)
create policy audit_log_select on public.audit_log for select to authenticated
  using (public.can_access(client_id) or (client_id is null and public.is_admin()));
create policy system_events_select on public.system_events for select to authenticated
  using (public.is_admin() or (client_id is not null and public.is_member(client_id)));

-- Safety net: never create two automatic emails for the same step of one enquiry.
create unique index messages_one_per_step on public.messages(enquiry_id, step)
  where direction = 'outbound' and kind <> 'manual';

-- ===== 20261216000002_reviews_reports.sql =====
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

-- ===== 20261216000003_billing.sql =====
-- =============================================================================
-- Nettrack Phase 3: billing (Stripe) and demo requests from the landing page
--
--   * clients gets billing columns (filled in by Stripe webhooks; card details
--     are NEVER stored here: Stripe keeps those)
--   * stripe_events  = Stripe events we've already handled (so a repeat is ignored)
--   * demo_requests  = "Book a free demo" form submissions from the landing page
-- =============================================================================

alter table public.clients
  add column stripe_customer_id     text unique,
  add column stripe_subscription_id text unique,
  -- Stripe's subscription status: active, trialing, past_due, unpaid, canceled, ...
  -- null = never subscribed (e.g. a client you look after for free, or set up by hand)
  add column subscription_status    text,
  add column billing_interval       text check (billing_interval in ('month','year')),
  add column current_period_end     timestamptz,
  add column cancel_at_period_end   boolean not null default false,
  -- why automations are paused: 'admin' (you pressed Pause) or 'billing' (they cancelled/didn't pay)
  add column paused_reason          text check (paused_reason in ('admin','billing'));

alter table public.clients add constraint clients_plan_check check (plan in ('starter','pro'));

-- Suppliers may edit their own details, but NOT admin-only or billing fields.
create or replace function public.protect_client_admin_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.slug is distinct from old.slug
       or new.automations_paused is distinct from old.automations_paused
       or new.paused_reason is distinct from old.paused_reason
       or new.plan is distinct from old.plan
       or new.login_email is distinct from old.login_email
       or new.stripe_customer_id is distinct from old.stripe_customer_id
       or new.stripe_subscription_id is distinct from old.stripe_subscription_id
       or new.subscription_status is distinct from old.subscription_status
       or new.billing_interval is distinct from old.billing_interval
       or new.current_period_end is distinct from old.current_period_end
       or new.cancel_at_period_end is distinct from old.cancel_at_period_end then
      raise exception 'Only an admin can change slug, plan, billing, login email or pause status';
    end if;
  end if;
  return new;
end $$;

-- ---------- Stripe events already handled ----------
create table public.stripe_events (
  id           text primary key,          -- Stripe's event id, e.g. evt_123
  type         text not null,
  received_at  timestamptz not null default now()
);
alter table public.stripe_events enable row level security;
-- No policies: only the server can read or write it.

-- ---------- Demo requests (landing page) ----------
create table public.demo_requests (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  business_name  text not null,
  business_type  text,
  email          text not null,
  phone          text,
  message        text,
  handled        boolean not null default false,
  created_at     timestamptz not null default now()
);
create index demo_requests_created_idx on public.demo_requests(created_at desc);
alter table public.demo_requests enable row level security;
-- Only the admin can see and tick them off; the server saves new ones.
create policy demo_requests_admin_select on public.demo_requests for select to authenticated
  using (public.is_admin());
create policy demo_requests_admin_update on public.demo_requests for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy demo_requests_admin_delete on public.demo_requests for delete to authenticated
  using (public.is_admin());

-- ===== 20261216000004_health.sql =====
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

-- ===== 20261216000005_sms_calls_ideas.sql =====
-- =============================================================================
-- Nettrack Phase 4: text messages (Twilio), missed-call text-back, and
-- monthly social content ideas. All three are Pro-plan features.
--
--   * clients gets: sms_enabled, twilio_number, forward_to_phone, missed_call_text
--   * enquiries gets: mobile (the phone number tidied into +447... form,
--     worked out automatically) and two new sources: 'phone' and 'sms'
--   * texts          = every text in and out (like messages, but for SMS)
--   * sms_optouts    = couples who replied STOP (respected permanently)
--   * content_ideas  = the monthly social media ideas for each client
-- =============================================================================

-- ---------- tidy a UK mobile number into +447xxxxxxxxx (or null) ----------
-- "07700 900123", "+44 7700 900123", "+44 (0)7700 900123", "0044..." all become "+447700900123".
-- Landlines and foreign numbers give null (we only text UK mobiles).
create or replace function public.uk_mobile(p text)
returns text language sql immutable as $$
  select case
    when d ~ '^07[0-9]{9}$'      then '+44' || substr(d, 2)
    when d ~ '^\+447[0-9]{9}$'   then d
    when d ~ '^447[0-9]{9}$'     then '+' || d
    when d ~ '^00447[0-9]{9}$'   then '+' || substr(d, 3)
    when d ~ '^\+4407[0-9]{9}$'  then '+44' || substr(d, 5)
    else null
  end
  from (select regexp_replace(coalesce(p, ''), '[^0-9+]', '', 'g') as d) x
$$;

-- ---------- clients: text and call settings ----------
alter table public.clients
  -- Texts and missed-call text-back switched on (admin only; Pro plan)
  add column sms_enabled      boolean not null default false,
  -- The UK number you bought in Twilio for this supplier, e.g. +447700900123
  add column twilio_number    text unique check (twilio_number is null or twilio_number ~ '^\+44[0-9]{10}$'),
  -- Optional: the supplier's own phone. If set, calls to the Twilio number ring
  -- this phone first and only count as "missed" if they don't answer.
  add column forward_to_phone text check (forward_to_phone is null or forward_to_phone ~ '^\+44[0-9]{9,10}$'),
  -- Optional: their own wording for the missed-call text (otherwise a friendly default)
  add column missed_call_text text check (missed_call_text is null or char_length(missed_call_text) <= 320);

-- Suppliers still can't change admin-only fields (now including the phone setup).
create or replace function public.protect_client_admin_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.slug is distinct from old.slug
       or new.automations_paused is distinct from old.automations_paused
       or new.paused_reason is distinct from old.paused_reason
       or new.plan is distinct from old.plan
       or new.login_email is distinct from old.login_email
       or new.stripe_customer_id is distinct from old.stripe_customer_id
       or new.stripe_subscription_id is distinct from old.stripe_subscription_id
       or new.subscription_status is distinct from old.subscription_status
       or new.billing_interval is distinct from old.billing_interval
       or new.current_period_end is distinct from old.current_period_end
       or new.cancel_at_period_end is distinct from old.cancel_at_period_end
       or new.sms_enabled is distinct from old.sms_enabled
       or new.twilio_number is distinct from old.twilio_number
       or new.forward_to_phone is distinct from old.forward_to_phone then
      raise exception 'Only an admin can change slug, plan, billing, login email, phone setup or pause status';
    end if;
  end if;
  return new;
end $$;

-- ---------- enquiries: mobile number and new sources ----------
alter table public.enquiries drop constraint enquiries_source_check;
alter table public.enquiries add constraint enquiries_source_check
  check (source in ('form','email','manual','phone','sms'));
-- Worked out by the database from "phone", so it's always in step.
alter table public.enquiries add column mobile text generated always as (public.uk_mobile(phone)) stored;
create index enquiries_mobile_idx on public.enquiries(client_id, mobile, received_at desc) where mobile is not null;

-- ---------- texts ----------
create table public.texts (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references public.clients(id) on delete cascade,
  enquiry_id    uuid not null,
  direction     text not null check (direction in ('outbound','inbound')),
  -- reply      = goes with the first reply email
  -- follow_up  = goes with a follow-up email
  -- missed_call= "sorry I missed your call"
  -- manual     = typed by the supplier on the enquiry page
  -- couple_text= a text the couple sent us
  kind          text not null check (kind in ('reply','follow_up','missed_call','manual','couple_text')),
  status        text not null check (status in ('scheduled','sending','sent','failed','cancelled','received')),
  scheduled_for timestamptz,
  to_phone      text,
  from_phone    text,
  body          text not null check (char_length(body) between 1 and 1000),
  sent_at       timestamptz,
  provider_id   text unique,           -- Twilio's message id (stops duplicates)
  sent_by       text,                  -- who sent a manual text, for the audit trail
  error         text,
  attempts      int not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- a text can only point at an enquiry of the SAME client
  foreign key (enquiry_id, client_id) references public.enquiries(id, client_id) on delete cascade
);
create index texts_due_idx on public.texts(status, scheduled_for);
create index texts_enquiry_idx on public.texts(enquiry_id, created_at);
create index texts_to_sent_idx on public.texts(to_phone, sent_at);
create trigger texts_updated_at before update on public.texts
  for each row execute function public.set_updated_at();

alter table public.texts enable row level security;
-- Suppliers can read their own texts; only the server sends or changes them.
create policy texts_select on public.texts for select to authenticated
  using (public.can_access(client_id));

-- ---------- STOP replies (PECR: respected permanently) ----------
create table public.sms_optouts (
  client_id  uuid not null references public.clients(id) on delete cascade,
  phone      text not null check (phone ~ '^\+44[0-9]{10}$'),
  created_at timestamptz not null default now(),
  primary key (client_id, phone)
);
alter table public.sms_optouts enable row level security;
create policy sms_optouts_select on public.sms_optouts for select to authenticated
  using (public.can_access(client_id));

-- ---------- monthly social content ideas ----------
create table public.content_ideas (
  client_id    uuid not null references public.clients(id) on delete cascade,
  month        date not null check (extract(day from month) = 1),
  status       text not null check (status in ('generating','ready','failed')),
  ideas        jsonb not null default '[]'::jsonb,
  generations  int not null default 0,   -- how many times made this month (limits AI cost)
  batch_id     text,                      -- the AI job writing them (they take a few minutes)
  emailed_at   timestamptz,
  attempts     int not null default 0,
  error        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  primary key (client_id, month)
);
create trigger content_ideas_updated_at before update on public.content_ideas
  for each row execute function public.set_updated_at();
alter table public.content_ideas enable row level security;
create policy content_ideas_select on public.content_ideas for select to authenticated
  using (public.can_access(client_id));

-- ---------- missed calls ----------
-- One row per missed call (Twilio's call id stops the same call being handled
-- twice). Counted in the monthly report: "missed calls texted back".
create table public.missed_calls (
  call_sid    text primary key,          -- Twilio's call id
  client_id   uuid not null references public.clients(id) on delete cascade,
  enquiry_id  uuid,                      -- the enquiry it was linked to (if any)
  from_phone  text,                      -- null if the number was withheld
  texted_back boolean not null default false,
  created_at  timestamptz not null default now()
);
create index missed_calls_client_idx on public.missed_calls(client_id, created_at desc);
alter table public.missed_calls enable row level security;
create policy missed_calls_select on public.missed_calls for select to authenticated
  using (public.can_access(client_id));

-- At most ONE automatic "reply" text and ONE "follow_up" text per enquiry
-- (a safety net: texting at every follow-up would be pushy).
create unique index texts_one_auto_per_kind on public.texts(enquiry_id, kind)
  where kind in ('reply','follow_up');
