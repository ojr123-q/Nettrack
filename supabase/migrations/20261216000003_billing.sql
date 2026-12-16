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
