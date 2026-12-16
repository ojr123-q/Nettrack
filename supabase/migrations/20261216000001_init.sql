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
