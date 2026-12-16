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
