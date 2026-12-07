-- Qlockit Cash replaces the Qlockit Wallet (owner decision, docs/qlockit-cash.md).
--
-- Qlockit Cash is a promotional reward that only the Qlockit team (admin) can issue.
-- Customers cannot add money, withdraw it or send it to anyone, and every reward
-- can expire. My Coupons stays a separate feature.
--
-- What this migration changes:
--   * New tables: app_settings, rewards, user_rewards, reward_redemptions,
--     reward_notifications, reward_audit_logs, user_coupons, coupon_redemptions,
--     payment_refunds. profiles.username for username + password sign-in.
--   * place_order takes p_use_cash / p_cash_amount instead of p_use_wallet. Cash is
--     HELD when the order is created and CONFIRMED only when the order is paid (or
--     straight away when nothing is left to pay). It is RELEASED when payment is not
--     finished and RESTORED when the order is cancelled, declined or not accepted.
--   * Money a customer paid online is refunded to the original payment method
--     (payment_refunds queue, processed by the refund-payment Edge Function), not to
--     a wallet. Wallet top-ups are switched off.
--   * Old wallet balances and history stay in the database untouched (nothing is
--     deleted); the app no longer offers them. Orders placed with wallet money before
--     this migration still give that wallet money back if they are cancelled.
--   * RBI: until the owner confirms the regulatory position, a platform-wide reward
--     can be used at ONE restaurant only (it locks to the first restaurant it is used
--     at). Setting qlockit_cash_multi_restaurant = true lifts that lock.

-- ---------------------------------------------------------------------------
-- Settings
-- ---------------------------------------------------------------------------

create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);

insert into public.app_settings (key, value) values
  ('qlockit_cash_multi_restaurant', 'false'),
  ('welcome_cash', '{"enabled": true, "amount": 50, "valid_days": 30}'),
  ('referral_cash', '{"amount": 2000, "valid_days": 365}'),
  ('cash_restore_grace_days', '7');

create or replace function private.setting(p_key text) returns jsonb
language sql stable security definer set search_path = public as $$
  select value from app_settings where key = p_key
$$;

-- ---------------------------------------------------------------------------
-- Username sign-in
-- ---------------------------------------------------------------------------

alter table public.profiles add column username text;
alter table public.profiles add constraint profiles_username_format
  check (username is null or username ~ '^[a-z0-9_.]{3,20}$');
create unique index profiles_username_idx on public.profiles (username);

-- Anyone may check whether a username is free before signing up.
create or replace function public.username_available(p_username text) returns boolean
language sql stable security definer set search_path = public as $$
  select lower(trim(p_username)) ~ '^[a-z0-9_.]{3,20}$'
     and not exists (select 1 from profiles where username = lower(trim(p_username)))
$$;

-- ---------------------------------------------------------------------------
-- Qlockit Cash tables
-- ---------------------------------------------------------------------------

-- One issue made by the Qlockit team (to one, several or all customers).
create table public.rewards (
  id uuid primary key default gen_random_uuid(),
  amount numeric(10, 2) not null check (amount > 0 and amount <= 10000),
  reason text not null check (reason in ('welcome', 'referral', 'festival', 'compensation', 'other')),
  note text not null default '',
  restaurant_id text references public.restaurants (id) on delete cascade, -- null = usable at Qlockit restaurants
  expires_at timestamptz not null,
  audience text not null default 'selected' check (audience in ('selected', 'all', 'system')),
  recipients int not null default 0,
  created_by uuid references public.profiles (id) on delete set null, -- null = issued automatically
  created_at timestamptz not null default now()
);

-- One customer's credit from an issue.
create table public.user_rewards (
  id uuid primary key default gen_random_uuid(),
  reward_id uuid not null references public.rewards (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount numeric(10, 2) not null check (amount > 0),
  remaining numeric(10, 2) not null check (remaining >= 0), -- what can still be used
  held numeric(10, 2) not null default 0 check (held >= 0), -- waiting for an order's payment
  redeemed numeric(10, 2) not null default 0 check (redeemed >= 0),
  expired_amount numeric(10, 2) not null default 0 check (expired_amount >= 0),
  cancelled_amount numeric(10, 2) not null default 0 check (cancelled_amount >= 0),
  status text not null default 'active' check (status in ('active', 'used', 'expired', 'cancelled')),
  restaurant_id text references public.restaurants (id) on delete set null, -- from the issue
  locked_restaurant_id text references public.restaurants (id) on delete set null, -- RBI lock (see top)
  reason text not null,
  note text not null default '',
  expires_at timestamptz not null,
  seen boolean not null default false, -- drives the NEW badge
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (reward_id, user_id),
  check (remaining + held + redeemed + expired_amount + cancelled_amount = amount)
);
create index user_rewards_user_idx on public.user_rewards (user_id, created_at desc);
create index user_rewards_expiry_idx on public.user_rewards (expires_at) where status = 'active';

-- Cash used on an order. One row per order per reward, so it can never be used twice.
create table public.reward_redemptions (
  id uuid primary key default gen_random_uuid(),
  user_reward_id uuid not null references public.user_rewards (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  order_id uuid not null references public.orders (id) on delete cascade,
  restaurant_id text not null references public.restaurants (id),
  amount numeric(10, 2) not null check (amount > 0),
  status text not null check (status in ('held', 'confirmed', 'released', 'restored')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (order_id, user_reward_id)
);
create index reward_redemptions_user_idx on public.reward_redemptions (user_id, created_at desc);

-- "Congratulations! ₹50 Qlockit Cash has been added to your account." and coupon notices.
create table public.reward_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('cash', 'coupon', 'cash_restored', 'cash_expiring')),
  title text not null,
  body text not null,
  amount numeric(10, 2),
  user_reward_id uuid references public.user_rewards (id) on delete cascade,
  user_coupon_id uuid,
  seen_at timestamptz,
  created_at timestamptz not null default now()
);
create index reward_notifications_user_idx on public.reward_notifications (user_id, created_at desc);

-- Every admin action and every system credit.
create table public.reward_audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null, -- null = system
  action text not null,
  reward_id uuid,
  user_reward_id uuid,
  user_id uuid,
  user_coupon_id uuid,
  amount numeric(10, 2),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index reward_audit_logs_created_idx on public.reward_audit_logs (created_at desc);

-- ---------------------------------------------------------------------------
-- My Coupons
-- ---------------------------------------------------------------------------

-- issued_only coupons work only for customers they were given to (My Coupons).
alter table public.coupons add column issued_only boolean not null default false;

create table public.user_coupons (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'available' check (status in ('available', 'used', 'expired', 'cancelled')),
  order_id uuid references public.orders (id) on delete set null,
  seen boolean not null default false,
  issued_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  used_at timestamptz,
  unique (coupon_id, user_id)
);
create index user_coupons_user_idx on public.user_coupons (user_id, created_at desc);
alter table public.reward_notifications
  add constraint reward_notifications_user_coupon_fk foreign key (user_coupon_id) references public.user_coupons (id) on delete cascade;

-- A coupon used on an order (one per order).
create table public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons (id) on delete cascade,
  user_coupon_id uuid references public.user_coupons (id) on delete set null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  order_id uuid not null unique references public.orders (id) on delete cascade,
  discount numeric(10, 2) not null check (discount >= 0),
  status text not null check (status in ('held', 'confirmed', 'released')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Refunds to the original payment method (replaces refunds to the wallet)
-- ---------------------------------------------------------------------------

create table public.payment_refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  payment_id text not null,
  amount numeric(10, 2) not null check (amount > 0),
  reason text not null,
  status text not null default 'pending' check (status in ('pending', 'processing', 'processed', 'failed')),
  razorpay_refund_id text,
  error text,
  attempts int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (payment_id) -- one refund per payment
);
create index payment_refunds_status_idx on public.payment_refunds (status, created_at);

-- ---------------------------------------------------------------------------
-- Cash helpers (private: only the functions below move Qlockit Cash)
-- ---------------------------------------------------------------------------

create or replace function private.rupees(p numeric) returns text
language sql immutable as $$ select '₹' || trim(to_char(p, 'FM999999990.##')) $$;

create or replace function private.reason_label(p_reason text) returns text
language sql immutable as $$
  select case p_reason
    when 'welcome' then 'Welcome Bonus' when 'referral' then 'Referral Reward'
    when 'festival' then 'Festival Offer' when 'compensation' then 'Compensation'
    else 'Qlockit Reward' end
$$;

create or replace function private.audit(p_actor uuid, p_action text, p_reward uuid, p_user_reward uuid,
  p_user uuid, p_amount numeric, p_details jsonb default '{}'::jsonb, p_user_coupon uuid default null)
returns void language sql security definer set search_path = public as $$
  insert into reward_audit_logs (actor_id, action, reward_id, user_reward_id, user_id, amount, details, user_coupon_id)
  values (p_actor, p_action, p_reward, p_user_reward, p_user, p_amount, coalesce(p_details, '{}'::jsonb), p_user_coupon)
$$;

-- Expire what is past its date. Called by the timer and before any balance is used.
create or replace function private.expire_cash(p_user uuid default null) returns int
language plpgsql security definer set search_path = public as $$
declare r user_rewards; n int := 0;
begin
  for r in select * from user_rewards
    where status = 'active' and expires_at <= now() and (p_user is null or user_id = p_user)
    for update skip locked
  loop
    -- Cash held by an unpaid order stays held; it expires when it is released.
    update user_rewards set
      expired_amount = expired_amount + remaining, remaining = 0,
      status = case when held > 0 then 'active' else 'expired' end,
      updated_at = now()
    where id = r.id;
    if r.remaining > 0 then
      perform private.audit(null, 'expire', r.reward_id, r.id, r.user_id, r.remaining);
    end if;
    n := n + 1;
  end loop;
  -- Rewards with only held cash left that are past their date.
  update user_rewards set status = 'expired', updated_at = now()
  where status = 'active' and held = 0 and remaining = 0 and expires_at <= now()
    and (p_user is null or user_id = p_user);
  return n;
end $$;

-- Credit one customer. Returns the new user_rewards row.
create or replace function private.credit_cash(p_reward rewards, p_user uuid, p_actor uuid)
returns user_rewards language plpgsql security definer set search_path = public as $$
declare v user_rewards; v_title text;
begin
  insert into user_rewards (reward_id, user_id, amount, remaining, restaurant_id, reason, note, expires_at)
  values (p_reward.id, p_user, p_reward.amount, p_reward.amount, p_reward.restaurant_id, p_reward.reason, p_reward.note, p_reward.expires_at)
  on conflict (reward_id, user_id) do nothing
  returning * into v;
  if v.id is null then return null; end if;
  v_title := 'Congratulations! ' || private.rupees(p_reward.amount) || ' Qlockit Cash has been added to your account.';
  insert into reward_notifications (user_id, kind, title, body, amount, user_reward_id)
  values (p_user, 'cash', v_title,
    private.reason_label(p_reward.reason) || ' · use it before ' || to_char(p_reward.expires_at at time zone 'Asia/Kolkata', 'DD Mon YYYY'),
    p_reward.amount, v.id);
  perform private.audit(p_actor, 'issue', p_reward.id, v.id, p_user, p_reward.amount,
    jsonb_build_object('reason', p_reward.reason, 'expires_at', p_reward.expires_at));
  perform private.send_push(p_user, '🎉 Qlockit Cash added', v_title, jsonb_build_object('url', '/qlockit-cash'));
  return v;
end $$;

-- Issue a new reward to a list of customers (system or admin).
create or replace function private.issue_cash(p_users uuid[], p_amount numeric, p_reason text, p_note text,
  p_expires_at timestamptz, p_restaurant text, p_audience text, p_actor uuid)
returns rewards language plpgsql security definer set search_path = public as $$
declare v rewards; u uuid; n int := 0; c user_rewards;
begin
  insert into rewards (amount, reason, note, restaurant_id, expires_at, audience, created_by)
  values (round(p_amount, 2), p_reason, left(coalesce(p_note, ''), 200), p_restaurant, p_expires_at, p_audience, p_actor)
  returning * into v;
  foreach u in array coalesce(p_users, '{}') loop
    c := private.credit_cash(v, u, p_actor);
    if c.id is not null then n := n + 1; end if;
  end loop;
  update rewards set recipients = n where id = v.id returning * into v;
  return v;
end $$;

-- What a customer can use at a restaurant, soonest expiry first.
create or replace function private.usable_cash(p_user uuid, p_restaurant text)
returns setof user_rewards language sql stable security definer set search_path = public as $$
  select * from user_rewards
  where user_id = p_user and status = 'active' and remaining > 0 and expires_at > now()
    and (restaurant_id is null or restaurant_id = p_restaurant)
    and (coalesce((private.setting('qlockit_cash_multi_restaurant'))::boolean, false)
         or restaurant_id is not null
         or locked_restaurant_id is null or locked_restaurant_id = p_restaurant)
  order by expires_at, created_at
$$;

-- Hold up to p_amount of cash for an order. Returns the amount held.
create or replace function private.hold_cash(p_order orders, p_amount numeric)
returns numeric language plpgsql security definer set search_path = public as $$
declare r user_rewards; v_left numeric := round(p_amount, 2); v_take numeric; v_multi boolean;
begin
  if v_left <= 0 then return 0; end if;
  v_multi := coalesce((private.setting('qlockit_cash_multi_restaurant'))::boolean, false);
  for r in select * from user_rewards where id in (select id from private.usable_cash(p_order.customer_id, p_order.restaurant_id))
    order by expires_at, created_at for update
  loop
    exit when v_left <= 0;
    v_take := least(r.remaining, v_left);
    update user_rewards set remaining = remaining - v_take, held = held + v_take,
      locked_restaurant_id = case when not v_multi and restaurant_id is null then p_order.restaurant_id else locked_restaurant_id end,
      updated_at = now()
    where id = r.id;
    insert into reward_redemptions (user_reward_id, user_id, order_id, restaurant_id, amount, status)
    values (r.id, p_order.customer_id, p_order.id, p_order.restaurant_id, v_take, 'held');
    v_left := v_left - v_take;
  end loop;
  return round(p_amount - v_left, 2);
end $$;

-- Payment done (or nothing to pay): the held cash is spent.
create or replace function private.confirm_cash(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare x reward_redemptions;
begin
  for x in select * from reward_redemptions where order_id = p_order and status = 'held' for update loop
    update user_rewards set held = held - x.amount, redeemed = redeemed + x.amount,
      status = case when remaining = 0 and held - x.amount = 0
        then case when expired_amount > 0 then 'expired' else 'used' end else status end,
      updated_at = now()
    where id = x.user_reward_id;
    update reward_redemptions set status = 'confirmed', updated_at = now() where id = x.id;
    perform private.audit(null, 'redeem', null, x.user_reward_id, x.user_id, x.amount, jsonb_build_object('order_id', p_order));
  end loop;
  update coupon_redemptions set status = 'confirmed', updated_at = now() where order_id = p_order and status = 'held';
end $$;

-- Order closed: give the cash back. Held cash is released; spent cash is restored.
-- Cash that has expired (or expires within a day) gets a few days of grace so the customer can use it.
create or replace function private.return_cash(p_order uuid) returns numeric
language plpgsql security definer set search_path = public as $$
declare x reward_redemptions; v_total numeric := 0; v_grace int; v_user uuid;
begin
  v_grace := coalesce((private.setting('cash_restore_grace_days'))::int, 7);
  for x in select * from reward_redemptions where order_id = p_order and status in ('held', 'confirmed') for update loop
    update user_rewards set
      held = held - case when x.status = 'held' then x.amount else 0 end,
      redeemed = redeemed - case when x.status = 'confirmed' then x.amount else 0 end,
      remaining = remaining + x.amount,
      expires_at = case when expires_at <= now() + interval '1 day' then now() + make_interval(days => v_grace) else expires_at end,
      status = 'active',
      -- RBI lock: free the restaurant again if nothing of this reward is spent anywhere else.
      locked_restaurant_id = case when restaurant_id is null and not exists (
          select 1 from reward_redemptions o where o.user_reward_id = x.user_reward_id and o.id <> x.id and o.status in ('held', 'confirmed'))
        then null else locked_restaurant_id end,
      updated_at = now()
    where id = x.user_reward_id;
    update reward_redemptions set status = case when x.status = 'held' then 'released' else 'restored' end, updated_at = now()
    where id = x.id;
    perform private.audit(null, case when x.status = 'held' then 'release' else 'restore' end,
      null, x.user_reward_id, x.user_id, x.amount, jsonb_build_object('order_id', p_order));
    v_total := v_total + x.amount;
    v_user := x.user_id;
  end loop;
  if v_total > 0 then
    insert into reward_notifications (user_id, kind, title, body, amount)
    values (v_user, 'cash_restored', private.rupees(v_total) || ' Qlockit Cash is back in your account',
      'The order did not go ahead, so the Qlockit Cash you used has been returned.', v_total);
  end if;
  return v_total;
end $$;

-- Order closed: free its coupon.
create or replace function private.return_coupon(p_order orders) returns void
language plpgsql security definer set search_path = public as $$
declare x coupon_redemptions;
begin
  if p_order.coupon_id is not null then
    update coupons set used_count = greatest(used_count - 1, 0) where id = p_order.coupon_id;
  end if;
  select * into x from coupon_redemptions where order_id = p_order.id and status in ('held', 'confirmed') for update;
  if found then
    update coupon_redemptions set status = 'released', updated_at = now() where id = x.id;
    if x.user_coupon_id is not null then
      update user_coupons set status = 'available', order_id = null, used_at = null
      where id = x.user_coupon_id and status = 'used';
    end if;
  end if;
end $$;

-- Queue a refund of money paid online to the original payment method.
create or replace function private.queue_refund(p_order orders, p_amount numeric, p_reason text, p_payment_id text default null)
returns numeric language plpgsql security definer set search_path = public as $$
declare v_pay text := coalesce(p_payment_id, p_order.payment ->> 'payment_id');
begin
  if p_amount is null or p_amount <= 0 or v_pay is null then return 0; end if;
  insert into payment_refunds (order_id, user_id, payment_id, amount, reason)
  values (p_order.id, p_order.customer_id, v_pay, round(p_amount, 2), p_reason)
  on conflict (payment_id) do nothing;
  return round(p_amount, 2);
end $$;

-- ---------------------------------------------------------------------------
-- Orders: end an order (replaces the wallet version)
-- ---------------------------------------------------------------------------

-- p_refund is no longer used for the amount: everything paid comes back the way it was paid.
create or replace function private.end_order(p_order orders, p_status text, p_refund numeric, p_label text, p_reason text, p_note text)
returns orders language plpgsql security definer set search_path = public as $$
declare v orders; v_cash numeric; v_source numeric := 0; v_legacy numeric;
begin
  v_cash := private.return_cash(p_order.id);
  perform private.return_coupon(p_order);
  -- Money paid online (only when the payment went through).
  if p_order.payment ->> 'status' = 'paid' then
    v_source := private.queue_refund(p_order, (p_order.bill ->> 'payable')::numeric, coalesce(p_label, p_status));
  end if;
  -- Orders placed with the old wallet before Qlockit Cash: return that wallet money.
  v_legacy := coalesce((p_order.bill ->> 'walletUsed')::numeric, 0);
  if v_legacy > 0 then
    perform private.wallet_credit(p_order.customer_id, v_legacy, coalesce(p_label, 'Refund'), p_order.id);
  end if;
  update orders set
    status = p_status,
    refund = case when v_cash > 0 or v_source > 0 or v_legacy > 0 then jsonb_build_object(
      'cash', v_cash, 'source', v_source, 'wallet', v_legacy,
      'sourceStatus', case when v_source > 0 then 'pending' end) end,
    reject_reason = p_reason,
    reject_note = nullif(p_note, ''),
    history = history || jsonb_build_array(jsonb_build_object('status', p_status, 'at', private.now_ms()))
  where id = p_order.id
  returning * into v;
  return v;
end $$;

-- ---------------------------------------------------------------------------
-- Customer: place an order with Qlockit Cash and/or a coupon
-- ---------------------------------------------------------------------------

drop function public.place_order(text, jsonb, text, boolean, jsonb, text, text);

create or replace function public.place_order(
  p_restaurant_id text, p_lines jsonb, p_coupon_code text, p_use_cash boolean,
  p_slot jsonb, p_note text, p_pay_method text, p_cash_amount numeric default null
) returns orders
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_prof profiles;
  v_rest restaurants;
  v_line jsonb;
  v_item menu_items;
  v_qty int;
  v_choice text;
  v_opt jsonb;
  v_choices jsonb;
  v_extra numeric;
  v_unit numeric;
  v_lines jsonb := '[]'::jsonb;
  v_item_total numeric := 0;
  v_mrp_total numeric := 0;
  v_coupon coupons;
  v_ucoupon user_coupons;
  v_used int;
  v_discount numeric := 0;
  v_food numeric; v_gw numeric; v_gst numeric; v_fee numeric; v_total numeric;
  v_avail numeric := 0;
  v_want numeric := 0;
  v_cash numeric := 0;
  v_payable numeric;
  v_status text;
  v_order orders;
begin
  if v_uid is null then raise exception 'Please sign in to place an order'; end if;
  select * into v_prof from profiles where id = v_uid for update; -- one checkout at a time per customer
  select * into v_rest from restaurants where id = p_restaurant_id and is_active and is_approved;
  if not found then raise exception 'This restaurant is not taking orders right now'; end if;
  if jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'Your cart is empty';
  end if;
  if jsonb_array_length(p_lines) > 30 then raise exception 'Too many items in one order'; end if;

  for v_line in select value from jsonb_array_elements(p_lines) loop
    v_qty := (v_line ->> 'qty')::int;
    if v_qty is null or v_qty < 1 or v_qty > 50 then raise exception 'Invalid quantity'; end if;
    select * into v_item from menu_items
      where id::text = (v_line ->> 'itemId') and restaurant_id = p_restaurant_id and available;
    if not found then raise exception 'An item in your cart is no longer available. Please refresh the menu.'; end if;

    v_choices := '[]'::jsonb;
    v_extra := 0;
    for v_choice in select value from jsonb_array_elements_text(coalesce(v_line -> 'choiceIds', '[]'::jsonb)) loop
      select o into v_opt
        from jsonb_array_elements(v_item.custom) g, jsonb_array_elements(g -> 'options') o
        where o ->> 'id' = v_choice limit 1;
      if v_opt is null then raise exception 'An add-on in your cart is no longer available'; end if;
      v_choices := v_choices || jsonb_build_array(jsonb_build_object(
        'id', v_opt ->> 'id', 'name', v_opt ->> 'name', 'price', (v_opt ->> 'price')::numeric));
      v_extra := v_extra + (v_opt ->> 'price')::numeric;
    end loop;

    v_unit := v_item.price + v_extra;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'key', coalesce(v_line ->> 'key', gen_random_uuid()::text),
      'itemId', v_item.id, 'name', v_item.name, 'emoji', v_item.emoji, 'veg', v_item.veg,
      'choices', v_choices, 'unitPrice', v_unit,
      'mrp', case when v_item.mrp is not null then v_item.mrp + v_extra end,
      'qty', v_qty));
    v_item_total := v_item_total + v_unit * v_qty;
    v_mrp_total := v_mrp_total + coalesce(v_item.mrp + v_extra, v_unit) * v_qty;
  end loop;
  v_item_total := round(v_item_total, 2);
  v_mrp_total := round(v_mrp_total, 2);

  -- Coupon (public code, or one from My Coupons).
  if coalesce(trim(p_coupon_code), '') <> '' then
    select * into v_coupon from coupons
      where upper(code) = upper(trim(p_coupon_code)) and active
        and (restaurant_id is null or restaurant_id = p_restaurant_id)
        and (starts_at is null or starts_at <= now())
        and (ends_at is null or ends_at >= now())
      order by restaurant_id nulls last limit 1 for update;
    if not found then raise exception 'This coupon is not valid for this restaurant'; end if;
    if v_coupon.usage_limit is not null and v_coupon.used_count >= v_coupon.usage_limit then
      raise exception 'This coupon has been fully used';
    end if;
    select * into v_ucoupon from user_coupons
      where coupon_id = v_coupon.id and user_id = v_uid and status = 'available' for update;
    if v_coupon.issued_only and v_ucoupon.id is null then
      raise exception 'This coupon is not in My Coupons';
    end if;
    if v_coupon.per_customer is not null then
      select count(*) into v_used from orders
        where customer_id = v_uid and coupon_id = v_coupon.id
          and status not in ('cancelled', 'rejected', 'expired', 'unpaid');
      if v_used >= v_coupon.per_customer then raise exception 'You have already used this coupon'; end if;
    end if;
    if v_item_total < v_coupon.min_order then
      raise exception 'Add items worth ₹% or more to use this coupon', v_coupon.min_order;
    end if;
    if v_coupon.type = 'flat' then
      v_discount := least(v_coupon.value, v_item_total);
    else
      v_discount := least(round(v_item_total * v_coupon.value / 100, 2), coalesce(v_coupon.max_discount, v_item_total));
    end if;
    update coupons set used_count = used_count + 1 where id = v_coupon.id;
  end if;

  v_food := round(v_item_total - v_discount, 2);
  v_gw := round(v_food * 0.02, 2);
  v_gst := round(v_gw * 0.18, 2);
  v_fee := round(v_gw + v_gst, 2);
  v_total := round(v_food + v_fee, 2);

  -- Qlockit Cash: what the customer asked for, never more than they have or the bill.
  if p_use_cash then
    perform private.expire_cash(v_uid);
    select coalesce(sum(remaining), 0) into v_avail from private.usable_cash(v_uid, p_restaurant_id);
    v_want := least(v_avail, v_total, coalesce(nullif(greatest(p_cash_amount, 0), 0), v_total));
    if p_cash_amount is not null and p_cash_amount < 0 then raise exception 'Invalid Qlockit Cash amount'; end if;
    v_want := round(v_want, 2);
  end if;
  v_payable := round(v_total - v_want, 2);
  -- Razorpay needs at least ₹1 online.
  if v_payable > 0 and v_payable < 1 then
    v_want := round(v_total - 1, 2);
    v_payable := 1;
  end if;
  v_status := case when v_payable = 0 then 'placed' else 'pending_payment' end;

  insert into orders (
    token, restaurant_id, restaurant_name, restaurant_emoji, customer_id, customer_name, customer_phone,
    lines, note, bill, coupon_id, coupon_code, slot, pay_method, status, history
  ) values (
    'QL-' || (1000 + floor(random() * 9000))::int,
    v_rest.id, v_rest.name, v_rest.emoji, v_uid,
    coalesce(nullif(v_prof.name, ''), 'Customer'), v_prof.phone,
    v_lines, left(coalesce(p_note, ''), 300),
    jsonb_build_object(
      'itemTotal', v_item_total, 'savedOnMenu', greatest(0, v_mrp_total - v_item_total),
      'discount', v_discount, 'foodBill', v_food, 'platformFee', v_fee, 'platformFeeIncludesTax', true,
      'gatewayCharge', v_gw, 'gatewayGst', v_gst, 'total', v_total, 'cashUsed', 0, 'payable', v_payable),
    v_coupon.id, case when v_coupon.id is not null then upper(v_coupon.code) end,
    p_slot,
    case when v_payable = 0 then 'Qlockit Cash' when v_want > 0 then 'Qlockit Cash + ' || coalesce(p_pay_method, 'UPI') else coalesce(p_pay_method, 'UPI') end,
    'pending_payment', -- set below, once the cash is held
    '[]'::jsonb
  ) returning * into v_order;

  v_cash := private.hold_cash(v_order, v_want);
  if v_cash <> v_want then raise exception 'Your Qlockit Cash changed. Please try again.'; end if;

  if v_coupon.id is not null then
    insert into coupon_redemptions (coupon_id, user_coupon_id, user_id, order_id, discount, status)
    values (v_coupon.id, v_ucoupon.id, v_uid, v_order.id, v_discount, 'held');
    if v_ucoupon.id is not null then
      update user_coupons set status = 'used', order_id = v_order.id, used_at = now() where id = v_ucoupon.id;
    end if;
  end if;

  update orders set
    bill = bill || jsonb_build_object('cashUsed', v_cash),
    status = v_status,
    history = jsonb_build_array(jsonb_build_object('status', v_status, 'at', private.now_ms()))
  where id = v_order.id returning * into v_order;

  if v_status = 'placed' then perform private.confirm_cash(v_order.id); end if;
  return v_order;
end $$;

-- Customer cancels: before payment -> unpaid (cash released); before preparation -> cancelled
-- (cash restored, online payment refunded to the original method).
create or replace function public.cancel_order(p_order uuid) returns orders
language plpgsql security definer set search_path = public as $$
declare v orders;
begin
  select * into v from orders where id = p_order and customer_id = auth.uid() for update;
  if not found then raise exception 'Order not found'; end if;
  if v.status = 'pending_payment' then
    return private.end_order(v, 'unpaid', 0, 'Order ' || v.token || ' not paid', 'Payment was not completed', null);
  end if;
  if v.status not in ('placed', 'accepted') then raise exception 'This order can no longer be cancelled'; end if;
  return private.end_order(v, 'cancelled', 0, 'You cancelled ' || v.token, null, null);
end $$;

create or replace function public.vendor_reject(p_order uuid, p_reason text, p_note text) returns orders
language plpgsql security definer set search_path = public as $$
declare v orders;
begin
  select * into v from orders where id = p_order and public.is_owner(restaurant_id) for update;
  if not found then raise exception 'Order not found'; end if;
  if v.status not in ('placed', 'accepted') then raise exception 'This order can no longer be rejected'; end if;
  return private.end_order(v, 'rejected', 0, 'Restaurant declined ' || v.token,
    coalesce(nullif(trim(p_reason), ''), 'Declined by the restaurant'), left(coalesce(p_note, ''), 200));
end $$;

-- Razorpay webhook (service key only).
create or replace function public.mark_order_paid(p_order uuid, p_payment_id text, p_link_id text, p_amount numeric)
returns orders language plpgsql security definer set search_path = public as $$
declare v orders;
begin
  select * into v from orders where id = p_order for update;
  if not found then raise exception 'Order not found'; end if;
  if v.payment ->> 'payment_id' = p_payment_id then return v; end if; -- already handled
  if exists (select 1 from payment_refunds where payment_id = p_payment_id) then return v; end if;
  if v.status = 'pending_payment' and p_amount >= (v.bill ->> 'payable')::numeric then
    update orders set status = 'placed', placed_at = private.now_ms(),
      payment = payment || jsonb_build_object('status', 'paid', 'payment_id', p_payment_id, 'link_id', p_link_id),
      history = history || jsonb_build_array(jsonb_build_object('status', 'placed', 'at', private.now_ms()))
    where id = p_order returning * into v;
    perform private.confirm_cash(v.id);
  else
    -- Paid too late (order already closed): refund to the original payment method.
    perform private.queue_refund(v, p_amount, 'Late payment for ' || v.token, p_payment_id);
    update orders set payment = payment || jsonb_build_object('status', 'refund_pending', 'payment_id', p_payment_id)
    where id = p_order returning * into v;
  end if;
  return v;
end $$;

-- Wallet top-ups are switched off (customers cannot add money to Qlockit Cash).
drop function public.wallet_topup_paid(uuid, numeric, text);

-- Timers: orders (as before, without the wallet) and Qlockit Cash expiry.
create or replace function public.expire_orders() returns void
language plpgsql security definer set search_path = public as $$
declare v orders;
begin
  for v in select * from orders where status = 'placed' and placed_at < private.now_ms() - 600000 for update skip locked loop
    perform private.end_order(v, 'expired', 0,
      'Order ' || v.token || ' not accepted in 10 min', 'The restaurant did not respond in time', null);
  end loop;
  update orders set status = 'preparing',
    history = history || jsonb_build_array(jsonb_build_object('status', 'preparing', 'at', private.now_ms()))
  where status = 'accepted' and accepted_at < private.now_ms() - 5000;
  for v in select * from orders where status = 'pending_payment' and created_at < now() - interval '30 minutes' for update skip locked loop
    perform private.end_order(v, 'unpaid', 0,
      'Order ' || v.token || ' not paid', 'Payment was not completed', null);
  end loop;
  perform private.expire_cash(null);
  update user_coupons uc set status = 'expired'
  from coupons c where c.id = uc.coupon_id and uc.status = 'available' and c.ends_at is not null and c.ends_at < now();
end $$;

-- Push text: refunds no longer go to a wallet.
create or replace function private.refund_text(p orders) returns text
language sql stable as $$
  select concat_ws(' ',
    case when coalesce((p.refund ->> 'source')::numeric, 0) > 0
      then private.rupees((p.refund ->> 'source')::numeric) || ' will be refunded to your original payment method.' end,
    case when coalesce((p.refund ->> 'cash')::numeric, 0) > 0
      then private.rupees((p.refund ->> 'cash')::numeric) || ' Qlockit Cash is back in your account.' end,
    case when coalesce((p.refund ->> 'wallet')::numeric, 0) > 0
      then private.rupees((p.refund ->> 'wallet')::numeric) || ' old balance returned.' end)
$$;

-- The status trigger runs before end_order sets refund (same UPDATE), so the push for
-- declined/expired orders is sent from a second trigger on the refund column.
create or replace function private.on_order_refund() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status in ('rejected', 'expired', 'cancelled') and new.refund is not null and old.refund is null then
    perform private.send_push(new.customer_id,
      case new.status when 'cancelled' then 'Order ' || new.token || ' cancelled' else 'Order ' || new.token || ' was not accepted' end,
      coalesce(nullif(private.refund_text(new), ''), 'Nothing was charged.'),
      jsonb_build_object('orderId', new.id, 'url', '/order/' || new.id));
  end if;
  return new;
end $$;

create trigger orders_refund_push after update of refund on public.orders
for each row execute function private.on_order_refund();

-- The original trigger said "is in your Qlockit Wallet": keep everything else the same,
-- but leave the declined/expired message to the refund trigger above.
do $$
declare v_src text;
begin
  select pg_get_functiondef('private.on_order_change()'::regprocedure) into v_src;
  v_src := replace(v_src,
    $q$elsif new.status in ('rejected', 'expired') then
    perform private.send_push(new.customer_id, 'Order ' || new.token || ' was not accepted',
      'Your refund of ₹' || (new.bill ->> 'total') || ' is in your Qlockit Wallet.',
      jsonb_build_object('orderId', new.id, 'url', '/order/' || new.id));
  $q$, '');
  if v_src like '%Qlockit Wallet%' then raise exception 'on_order_change: wallet text not found to replace'; end if;
  execute v_src;
end $$;

-- ---------------------------------------------------------------------------
-- Automatic credits: Welcome Bonus and Referral Reward
-- ---------------------------------------------------------------------------

create or replace function private.welcome_cash() returns trigger
language plpgsql security definer set search_path = public as $$
declare s jsonb := private.setting('welcome_cash');
begin
  if new.role = 'customer' and coalesce((s ->> 'enabled')::boolean, false) and coalesce((s ->> 'amount')::numeric, 0) > 0 then
    perform private.issue_cash(array[new.id], (s ->> 'amount')::numeric, 'welcome', 'Welcome to Qlockit',
      now() + make_interval(days => coalesce((s ->> 'valid_days')::int, 30)), null, 'system', null);
  end if;
  return new;
end $$;

create trigger profiles_welcome_cash after insert on public.profiles
for each row execute function private.welcome_cash();

-- New sign-ups can pick a username (stored lower-case).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_user text := nullif(lower(trim(new.raw_user_meta_data ->> 'username')), '');
begin
  if v_user is not null and not public.username_available(v_user) then
    raise exception 'This username is taken or not allowed';
  end if;
  insert into public.profiles (id, email, name, username)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'name', ''), v_user)
  on conflict (id) do nothing;
  return new;
end $$;

-- Customer referral: the reward is now Qlockit Cash (reason Referral).
create or replace function public.admin_advance_referral(p_referral uuid) returns restaurant_referrals
language plpgsql security definer set search_path = public as $$
declare v restaurant_referrals; v_next text; s jsonb := private.setting('referral_cash'); v_amt numeric;
begin
  if not public.is_admin() then raise exception 'Only the Qlockit team can do this'; end if;
  select * into v from restaurant_referrals where id = p_referral for update;
  if not found then raise exception 'Referral not found'; end if;
  v_next := case v.status when 'submitted' then 'contacted' when 'contacted' then 'onboarding' when 'onboarding' then 'onboarded' end;
  if v_next is null then return v; end if;
  v_amt := case when v_next = 'onboarded' then coalesce((s ->> 'amount')::numeric, 2000) else 0 end;
  if v_amt > 0 then
    perform private.issue_cash(array[v.user_id], v_amt, 'referral', v.restaurant_name || ' onboarded',
      now() + make_interval(days => coalesce((s ->> 'valid_days')::int, 365)), null, 'system', auth.uid());
  end if;
  update restaurant_referrals set status = v_next, reward = reward + v_amt where id = p_referral returning * into v;
  return v;
end $$;

-- ---------------------------------------------------------------------------
-- Customer functions
-- ---------------------------------------------------------------------------

-- Balance summary for the home card and My Qlockit Cash.
create or replace function public.my_qlockit_cash()
returns table (available numeric, held numeric, total_received numeric, redeemed numeric, expired numeric,
  new_count int, next_expiry timestamptz, next_expiry_amount numeric)
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Please sign in'; end if;
  perform private.expire_cash(v_uid);
  return query
  select
    coalesce(sum(r.remaining) filter (where r.status = 'active' and r.expires_at > now()), 0),
    coalesce(sum(r.held), 0),
    coalesce(sum(r.amount), 0),
    coalesce(sum(r.redeemed), 0),
    coalesce(sum(r.expired_amount), 0),
    (select count(*)::int from reward_notifications n where n.user_id = v_uid and n.seen_at is null),
    min(r.expires_at) filter (where r.status = 'active' and r.remaining > 0 and r.expires_at > now()),
    (select coalesce(sum(x.remaining), 0) from user_rewards x where x.user_id = v_uid and x.status = 'active'
      and x.remaining > 0 and x.expires_at = (select min(y.expires_at) from user_rewards y
        where y.user_id = v_uid and y.status = 'active' and y.remaining > 0 and y.expires_at > now()))
  from user_rewards r where r.user_id = v_uid;
end $$;

-- How much cash can be used at this restaurant right now (checkout).
create or replace function public.usable_qlockit_cash(p_restaurant_id text) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(sum(remaining), 0) from private.usable_cash(auth.uid(), p_restaurant_id)
$$;

-- Clears the NEW badge (all, or just some notifications).
create or replace function public.mark_rewards_seen(p_ids uuid[] default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  update reward_notifications set seen_at = now()
  where user_id = auth.uid() and seen_at is null and (p_ids is null or id = any (p_ids));
  if p_ids is null then
    update user_rewards set seen = true where user_id = auth.uid() and not seen;
    update user_coupons set seen = true where user_id = auth.uid() and not seen;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Qlockit Cash Management (admin only)
-- ---------------------------------------------------------------------------

create or replace function private.need_admin() returns uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only the Qlockit team can do this'; end if;
  return auth.uid();
end $$;

create or replace function public.admin_search_customers(p_query text, p_limit int default 30)
returns table (id uuid, name text, phone text, email text, username text, cash_available numeric, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare q text := '%' || lower(trim(coalesce(p_query, ''))) || '%';
begin
  perform private.need_admin();
  return query
  select p.id, p.name, p.phone, p.email, p.username,
    coalesce((select sum(r.remaining) from user_rewards r where r.user_id = p.id and r.status = 'active' and r.expires_at > now()), 0),
    p.created_at
  from profiles p
  where p.role = 'customer'
    and (lower(p.name) like q or p.phone like q or lower(coalesce(p.email, '')) like q or coalesce(p.username, '') like q)
  order by p.created_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 200);
end $$;

-- Issue Qlockit Cash. p_all = every customer; otherwise the customers in p_users.
create or replace function public.admin_issue_cash(p_users uuid[], p_all boolean, p_amount numeric, p_reason text,
  p_note text, p_expires_at timestamptz, p_restaurant_id text default null)
returns rewards language plpgsql security definer set search_path = public as $$
declare v_me uuid := private.need_admin(); v_users uuid[];
begin
  if p_amount is null or p_amount <= 0 or p_amount > 10000 then raise exception 'Enter an amount between ₹1 and ₹10,000'; end if;
  if p_reason not in ('welcome', 'referral', 'festival', 'compensation', 'other') then raise exception 'Pick a reason'; end if;
  if p_expires_at is null or p_expires_at <= now() + interval '1 hour' then raise exception 'Pick an expiry date in the future'; end if;
  if p_expires_at > now() + interval '2 years' then raise exception 'Expiry can be at most 2 years away'; end if;
  if p_restaurant_id is not null and not exists (select 1 from restaurants where id = p_restaurant_id) then
    raise exception 'Restaurant not found';
  end if;
  if p_all then
    select array_agg(id) into v_users from profiles where role = 'customer';
  else
    select array_agg(distinct p.id) into v_users from profiles p where p.id = any (coalesce(p_users, '{}')) and p.role = 'customer';
  end if;
  if coalesce(array_length(v_users, 1), 0) = 0 then raise exception 'Select at least one customer'; end if;
  return private.issue_cash(v_users, p_amount, p_reason, p_note, p_expires_at, p_restaurant_id,
    case when p_all then 'all' else 'selected' end, v_me);
end $$;

-- Cancel what is still unused of a customer's reward (cash held by an unpaid order is left alone).
create or replace function public.admin_cancel_reward(p_user_reward uuid, p_note text default '')
returns user_rewards language plpgsql security definer set search_path = public as $$
declare v_me uuid := private.need_admin(); v user_rewards; v_amt numeric;
begin
  select * into v from user_rewards where id = p_user_reward for update;
  if not found then raise exception 'Reward not found'; end if;
  if v.remaining <= 0 then raise exception 'Nothing left to cancel on this reward'; end if;
  v_amt := v.remaining;
  update user_rewards set cancelled_amount = cancelled_amount + remaining, remaining = 0,
    status = case when held > 0 then 'active' else 'cancelled' end, updated_at = now()
  where id = p_user_reward returning * into v;
  perform private.audit(v_me, 'cancel', v.reward_id, v.id, v.user_id, v_amt, jsonb_build_object('note', left(coalesce(p_note, ''), 200)));
  return v;
end $$;

-- Cancel the unused part of a whole issue (every customer who got it).
create or replace function public.admin_cancel_issue(p_reward uuid, p_note text default '') returns int
language plpgsql security definer set search_path = public as $$
declare v_me uuid := private.need_admin(); r user_rewards; n int := 0;
begin
  for r in select * from user_rewards where reward_id = p_reward and remaining > 0 for update loop
    perform public.admin_cancel_reward(r.id, p_note);
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.admin_cash_summary()
returns table (issued numeric, redeemed numeric, held numeric, expired numeric, cancelled numeric, available numeric,
  customers_with_cash int, issues int)
language plpgsql security definer set search_path = public as $$
begin
  perform private.need_admin();
  perform private.expire_cash(null);
  return query
  select coalesce(sum(amount), 0), coalesce(sum(r.redeemed), 0), coalesce(sum(r.held), 0),
    coalesce(sum(expired_amount), 0), coalesce(sum(cancelled_amount), 0),
    coalesce(sum(remaining) filter (where status = 'active' and expires_at > now()), 0),
    (select count(distinct user_id)::int from user_rewards where status = 'active' and remaining > 0 and expires_at > now()),
    (select count(*)::int from rewards)
  from user_rewards r;
end $$;

-- Give a coupon to customers (it appears in My Coupons with a NEW badge).
create or replace function public.admin_issue_coupon(p_code text, p_users uuid[], p_all boolean)
returns int language plpgsql security definer set search_path = public as $$
declare v_me uuid := private.need_admin(); c coupons; u uuid; v user_coupons; n int := 0; v_users uuid[];
begin
  select * into c from coupons where upper(code) = upper(trim(p_code)) and active
    order by restaurant_id nulls first limit 1;
  if not found then raise exception 'Coupon not found or not active'; end if;
  if c.ends_at is not null and c.ends_at < now() then raise exception 'This coupon has ended'; end if;
  if p_all then
    select array_agg(id) into v_users from profiles where role = 'customer';
  else
    select array_agg(distinct p.id) into v_users from profiles p where p.id = any (coalesce(p_users, '{}')) and p.role = 'customer';
  end if;
  if coalesce(array_length(v_users, 1), 0) = 0 then raise exception 'Select at least one customer'; end if;
  foreach u in array v_users loop
    insert into user_coupons (coupon_id, user_id, issued_by) values (c.id, u, v_me)
    on conflict (coupon_id, user_id) do nothing returning * into v;
    if v.id is not null then
      insert into reward_notifications (user_id, kind, title, body, user_coupon_id)
      values (u, 'coupon', 'New coupon: ' || upper(c.code),
        coalesce(nullif(c.title, ''), case when c.type = 'flat' then private.rupees(c.value) || ' off' else c.value || '% off' end)
          || case when c.min_order > 0 then ' on orders above ' || private.rupees(c.min_order) else '' end, v.id);
      perform private.audit(v_me, 'issue_coupon', null, null, u, null, jsonb_build_object('code', upper(c.code)), v.id);
      perform private.send_push(u, '🎟️ New coupon in My Coupons', upper(c.code) || ' · ' || coalesce(nullif(c.title, ''), 'tap to see'),
        jsonb_build_object('url', '/my-coupons'));
      n := n + 1;
      v := null;
    end if;
  end loop;
  return n;
end $$;

-- Change a setting (for example the RBI switch, once the owner has confirmed it).
create or replace function public.admin_set_setting(p_key text, p_value jsonb) returns app_settings
language plpgsql security definer set search_path = public as $$
declare v_me uuid := private.need_admin(); v app_settings; v_old jsonb;
begin
  select value into v_old from app_settings where key = p_key for update;
  if not found then raise exception 'Unknown setting'; end if;
  update app_settings set value = p_value, updated_at = now(), updated_by = v_me where key = p_key returning * into v;
  perform private.audit(v_me, 'setting', null, null, null, null, jsonb_build_object('key', p_key, 'from', v_old, 'to', p_value));
  return v;
end $$;

-- Refunds to the original payment method: the refund-payment Edge Function claims a
-- batch, calls Razorpay, then reports back. Service key only.
create or replace function public.claim_refunds(p_limit int default 10) returns setof payment_refunds
language sql security definer set search_path = public as $$
  update payment_refunds set status = 'processing', attempts = attempts + 1, updated_at = now()
  where id in (select id from payment_refunds
    where status = 'pending' or (status = 'failed' and attempts < 5)
       or (status = 'processing' and updated_at < now() - interval '10 minutes')
    order by created_at limit p_limit for update skip locked)
  returning *
$$;

create or replace function public.finish_refund(p_id uuid, p_ok boolean, p_refund_id text, p_error text)
returns payment_refunds language plpgsql security definer set search_path = public as $$
declare v payment_refunds;
begin
  update payment_refunds set status = case when p_ok then 'processed' else 'failed' end,
    razorpay_refund_id = coalesce(p_refund_id, razorpay_refund_id), error = left(p_error, 500), updated_at = now()
  where id = p_id returning * into v;
  if p_ok then
    update orders set refund = refund || jsonb_build_object('sourceStatus', 'processed') where id = v.order_id and refund is not null;
    update orders set payment = payment || jsonb_build_object('status', 'refunded') where id = v.order_id and payment ->> 'status' = 'refund_pending';
  end if;
  return v;
end $$;

-- ---------------------------------------------------------------------------
-- Row level security: customers only read their own rows; nobody writes directly.
-- ---------------------------------------------------------------------------

alter table public.app_settings enable row level security;
alter table public.rewards enable row level security;
alter table public.user_rewards enable row level security;
alter table public.reward_redemptions enable row level security;
alter table public.reward_notifications enable row level security;
alter table public.reward_audit_logs enable row level security;
alter table public.user_coupons enable row level security;
alter table public.coupon_redemptions enable row level security;
alter table public.payment_refunds enable row level security;

revoke insert, update, delete on public.app_settings, public.rewards, public.user_rewards, public.reward_redemptions,
  public.reward_notifications, public.reward_audit_logs, public.user_coupons, public.coupon_redemptions,
  public.payment_refunds from anon, authenticated;

create policy "settings: read" on public.app_settings for select to anon, authenticated using (true);
create policy "rewards: admin" on public.rewards for select to authenticated using (public.is_admin());
create policy "user rewards: own or admin" on public.user_rewards for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "redemptions: own or admin" on public.reward_redemptions for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "reward notices: own" on public.reward_notifications for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "audit: admin" on public.reward_audit_logs for select to authenticated using (public.is_admin());
create policy "user coupons: own or admin" on public.user_coupons for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "coupon redemptions: own or admin" on public.coupon_redemptions for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "refunds: own or admin" on public.payment_refunds for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Customers can read their own (old) wallet history; admin can read everyone's.
drop policy "wallet: read own" on public.wallet_txns;
create policy "wallet: read own" on public.wallet_txns for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Customers may set their username once it is free (checked by the unique index).
grant update (username) on public.profiles to authenticated;

-- Function permissions: every new public function starts closed.
revoke execute on all functions in schema public from public, anon;
grant execute on function public.is_owner(text) to anon;
grant execute on function public.is_admin() to anon;
grant execute on function public.username_available(text) to anon, authenticated;
revoke execute on function public.mark_order_paid(uuid, text, text, numeric) from authenticated;
revoke execute on function public.expire_orders() from authenticated;
revoke execute on function public.handle_new_user() from authenticated;
revoke execute on function public.claim_refunds(int) from authenticated;
revoke execute on function public.finish_refund(uuid, boolean, text, text) from authenticated;
grant execute on function public.claim_refunds(int) to service_role;
grant execute on function public.finish_refund(uuid, boolean, text, text) to service_role;

alter publication supabase_realtime add table public.reward_notifications, public.user_rewards, public.user_coupons;

-- Refunds are sent every minute by the refund-payment Edge Function (see BACKEND_SETUP.md);
-- cash expiry runs with the order timers above.
