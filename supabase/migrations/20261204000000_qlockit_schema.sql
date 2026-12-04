-- Qlockit backend: tables, security (row level security) and order logic.
-- Customers and vendors use the same Supabase project. Money moves only inside
-- the SECURITY DEFINER functions below; the app can never write balances itself.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Milliseconds since 1970, the same unit the app uses for times.
create or replace function private.now_ms() returns bigint
language sql stable as $$ select (extract(epoch from now()) * 1000)::bigint $$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'customer' check (role in ('customer', 'vendor', 'admin')),
  name text not null default '',
  phone text not null default '',
  email text,
  wallet_balance numeric(10, 2) not null default 0 check (wallet_balance >= 0),
  created_at timestamptz not null default now()
);

create table public.restaurants (
  id text primary key,
  owner_id uuid references public.profiles (id) on delete set null,
  name text not null,
  cuisine text not null default '',
  pure_veg boolean not null default false,
  area text not null default '',
  address text not null default '',
  phone text not null default '',
  latitude double precision,
  longitude double precision,
  opens text not null default '09:00',
  closes text not null default '22:00',
  is_active boolean not null default true,
  is_approved boolean not null default false,
  prep_mins int not null default 15,
  color text not null default '#1B2166',
  emoji text not null default '🍽️',
  rating numeric(2, 1) not null default 0,
  rating_count text not null default '0',
  offer text,
  -- Store & Slot Settings
  slot_booking boolean not null default true,
  slot_minutes int not null default 15 check (slot_minutes in (15, 30, 45, 60)),
  slot_capacity int not null default 10 check (slot_capacity between 1 and 500),
  -- Reward Card
  reward_text text not null default '',
  reward_valid_days int not null default 30 check (reward_valid_days between 1 and 365),
  -- Wallet & Payouts
  vendor_wallet numeric(12, 2) not null default 0 check (vendor_wallet >= 0),
  -- Partner referral program
  referral_code text unique default ('VENDOR-' || upper(substr(md5(gen_random_uuid()::text), 1, 5))),
  referred_by text references public.restaurants (id) on delete set null,
  referral_rewarded boolean not null default false,
  created_at timestamptz not null default now()
);
create index restaurants_owner_idx on public.restaurants (owner_id);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text not null references public.restaurants (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  price numeric(10, 2) not null check (price >= 0),
  mrp numeric(10, 2) check (mrp is null or mrp >= 0),
  veg boolean not null default true,
  category text not null default 'Other',
  emoji text not null default '🍽️',
  bestseller boolean not null default false,
  description text not null default '',
  custom jsonb not null default '[]'::jsonb, -- add-on groups: [{id,title,max,options:[{id,name,price,veg}]}]
  available boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index menu_items_restaurant_idx on public.menu_items (restaurant_id);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text references public.restaurants (id) on delete cascade, -- null = Qlockit coupon
  code text not null check (code ~ '^[A-Za-z0-9_-]{3,20}$'),
  title text not null default '',
  type text not null check (type in ('flat', 'percent')),
  value numeric(10, 2) not null check (value > 0),
  max_discount numeric(10, 2),
  min_order numeric(10, 2) not null default 0,
  usage_limit int check (usage_limit is null or usage_limit > 0),
  per_customer int default 1 check (per_customer is null or per_customer > 0),
  used_count int not null default 0,
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (type <> 'percent' or value <= 100)
);
create unique index coupons_code_idx on public.coupons (coalesce(restaurant_id, ''), upper(code));

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  token text not null,
  restaurant_id text not null references public.restaurants (id),
  restaurant_name text not null,
  restaurant_emoji text not null default '🍽️',
  customer_id uuid not null references public.profiles (id),
  customer_name text not null default 'Customer',
  customer_phone text not null default '',
  lines jsonb not null,
  note text not null default '',
  bill jsonb not null,
  coupon_id uuid references public.coupons (id) on delete set null,
  coupon_code text,
  slot jsonb,
  pay_method text not null default 'UPI',
  order_type text not null default 'takeaway',
  status text not null check (status in
    ('pending_payment', 'unpaid', 'placed', 'accepted', 'preparing', 'ready', 'completed', 'cancelled', 'rejected', 'expired')),
  placed_at bigint not null default private.now_ms(),
  accepted_at bigint,
  prep_minutes int,
  history jsonb not null default '[]'::jsonb,
  customer_collected boolean not null default false,
  vendor_handed_over boolean not null default false,
  refund jsonb,
  reject_reason text,
  reject_note text,
  payment jsonb not null default '{}'::jsonb, -- Razorpay payment link: {link_id, url, status, payment_id}
  rating int check (rating between 1 and 5),
  review text,
  rated_at timestamptz,
  created_at timestamptz not null default now()
);
create index orders_customer_idx on public.orders (customer_id, created_at desc);
create index orders_restaurant_idx on public.orders (restaurant_id, created_at desc);
create index orders_status_idx on public.orders (status);

create table public.wallet_txns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('credit', 'debit')),
  amount numeric(10, 2) not null check (amount > 0),
  label text not null,
  order_id uuid references public.orders (id) on delete set null,
  payment_ref text unique, -- Razorpay payment id for top-ups (stops double credit)
  created_at timestamptz not null default now()
);
create index wallet_txns_user_idx on public.wallet_txns (user_id, created_at desc);

-- Customer "Refer a Restaurant" program.
create table public.restaurant_referrals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  your_name text not null,
  your_phone text not null,
  restaurant_name text not null,
  owner_name text not null default '',
  restaurant_phone text not null default '',
  location text not null default '',
  notes text not null default '',
  status text not null default 'submitted' check (status in ('submitted', 'contacted', 'onboarding', 'onboarded')),
  reward numeric(10, 2) not null default 0,
  created_at timestamptz not null default now()
);

create table public.push_tokens (
  token text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform text not null default '',
  updated_at timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens (user_id);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text not null references public.restaurants (id) on delete cascade,
  title text not null check (char_length(title) between 3 and 80),
  category text not null default 'Special Offer / Discount',
  description text not null check (char_length(description) between 5 and 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create table public.outlet_photos (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text not null references public.restaurants (id) on delete cascade,
  path text not null unique,
  created_at timestamptz not null default now()
);

create table public.vendor_ledger (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text not null references public.restaurants (id) on delete cascade,
  kind text not null check (kind in ('credit', 'debit', 'payout')),
  amount numeric(12, 2) not null check (amount > 0),
  label text not null,
  order_id uuid references public.orders (id) on delete set null,
  status text not null default 'completed' check (status in ('pending', 'completed', 'failed')),
  created_at timestamptz not null default now()
);
create index vendor_ledger_restaurant_idx on public.vendor_ledger (restaurant_id, created_at desc);

create table public.payout_accounts (
  restaurant_id text primary key references public.restaurants (id) on delete cascade,
  holder_name text not null default '',
  account_number text not null default '',
  ifsc text not null default '',
  upi_id text not null default '',
  updated_at timestamptz not null default now(),
  check (upi_id <> '' or (account_number <> '' and ifsc <> ''))
);

create table public.merchant_recommendations (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text not null references public.restaurants (id) on delete cascade,
  merchant_name text not null,
  owner_name text not null default '',
  phone text not null,
  area text not null default '',
  status text not null default 'submitted',
  created_at timestamptz not null default now()
);

create table public.reward_visits (
  restaurant_id text not null references public.restaurants (id) on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  visits int not null default 0,
  primary key (restaurant_id, customer_id)
);

create table public.issued_rewards (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text not null references public.restaurants (id) on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  customer_name text not null default 'Customer',
  customer_phone text not null default '',
  reward text not null,
  status text not null default 'active' check (status in ('active', 'redeemed')),
  expires_at timestamptz not null,
  redeemed_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin')
$$;

create or replace function public.is_owner(p_restaurant text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from restaurants where id = p_restaurant and owner_id = auth.uid())
$$;

-- New sign-up -> profile row.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'name', ''))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function private.wallet_credit(p_user uuid, p_amount numeric, p_label text, p_order uuid, p_ref text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_amount is null or p_amount <= 0 then return; end if;
  update profiles set wallet_balance = wallet_balance + p_amount where id = p_user;
  insert into wallet_txns (user_id, type, amount, label, order_id, payment_ref)
  values (p_user, 'credit', p_amount, p_label, p_order, p_ref);
end $$;

create or replace function private.wallet_debit(p_user uuid, p_amount numeric, p_label text, p_order uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_amount is null or p_amount <= 0 then return; end if;
  update profiles set wallet_balance = wallet_balance - p_amount where id = p_user;
  insert into wallet_txns (user_id, type, amount, label, order_id) values (p_user, 'debit', p_amount, p_label, p_order);
end $$;

-- End an order that will not be fulfilled: set the status, refund to the wallet and free the coupon.
create or replace function private.end_order(p_order orders, p_status text, p_refund numeric, p_label text, p_reason text, p_note text)
returns orders language plpgsql security definer set search_path = public as $$
declare v orders;
begin
  perform private.wallet_credit(p_order.customer_id, p_refund, p_label, p_order.id);
  if p_order.coupon_id is not null then
    update coupons set used_count = greatest(used_count - 1, 0) where id = p_order.coupon_id;
  end if;
  update orders set
    status = p_status,
    refund = case when p_refund > 0 then jsonb_build_object('wallet', p_refund, 'source', 0) else null end,
    reject_reason = p_reason,
    reject_note = nullif(p_note, ''),
    history = history || jsonb_build_array(jsonb_build_object('status', p_status, 'at', private.now_ms()))
  where id = p_order.id
  returning * into v;
  return v;
end $$;

-- ---------------------------------------------------------------------------
-- Customer: place an order. The bill is worked out here from the menu prices,
-- never trusted from the phone. Platform Fee = 2% gateway charge + 18% GST on it.
-- ---------------------------------------------------------------------------

create or replace function public.place_order(
  p_restaurant_id text, p_lines jsonb, p_coupon_code text, p_use_wallet boolean,
  p_slot jsonb, p_note text, p_pay_method text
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
  v_used int;
  v_discount numeric := 0;
  v_food numeric; v_gw numeric; v_gst numeric; v_fee numeric; v_total numeric;
  v_wallet numeric := 0;
  v_payable numeric;
  v_status text;
  v_order orders;
begin
  if v_uid is null then raise exception 'Please sign in to place an order'; end if;
  select * into v_prof from profiles where id = v_uid for update;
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
  if p_use_wallet then v_wallet := least(v_prof.wallet_balance, v_total); end if;
  v_payable := round(v_total - v_wallet, 2);
  -- Razorpay needs at least ₹1 online.
  if v_payable > 0 and v_payable < 1 then
    v_wallet := round(v_total - 1, 2);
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
      'gatewayCharge', v_gw, 'gatewayGst', v_gst, 'total', v_total, 'walletUsed', v_wallet, 'payable', v_payable),
    v_coupon.id, case when v_coupon.id is not null then upper(v_coupon.code) end,
    p_slot,
    case when v_payable = 0 then 'Qlockit Wallet' when v_wallet > 0 then 'Wallet + ' || coalesce(p_pay_method, 'UPI') else coalesce(p_pay_method, 'UPI') end,
    v_status,
    jsonb_build_array(jsonb_build_object('status', v_status, 'at', private.now_ms()))
  ) returning * into v_order;

  perform private.wallet_debit(v_uid, v_wallet, 'Paid for order ' || v_order.token, v_order.id);
  return v_order;
end $$;

-- Customer cancels before preparation starts: full refund to the Qlockit Wallet.
create or replace function public.cancel_order(p_order uuid) returns orders
language plpgsql security definer set search_path = public as $$
declare v orders;
begin
  select * into v from orders where id = p_order and customer_id = auth.uid() for update;
  if not found then raise exception 'Order not found'; end if;
  if v.status = 'pending_payment' then
    return private.end_order(v, 'unpaid', (v.bill ->> 'walletUsed')::numeric, 'Refund: order ' || v.token || ' not paid', 'Payment was not completed', null);
  end if;
  if v.status not in ('placed', 'accepted') then raise exception 'This order can no longer be cancelled'; end if;
  return private.end_order(v, 'cancelled', (v.bill ->> 'total')::numeric, 'Refund: you cancelled ' || v.token, null, null);
end $$;

-- Customer collected the food.
create or replace function public.complete_order(p_order uuid) returns orders
language plpgsql security definer set search_path = public as $$
declare v orders;
begin
  update orders set status = 'completed', customer_collected = true, vendor_handed_over = true,
    history = history || jsonb_build_array(jsonb_build_object('status', 'completed', 'at', private.now_ms()))
  where id = p_order and customer_id = auth.uid() and status = 'ready'
  returning * into v;
  if not found then raise exception 'This order is not ready yet'; end if;
  return v;
end $$;

create or replace function public.rate_order(p_order uuid, p_rating int, p_review text) returns orders
language plpgsql security definer set search_path = public as $$
declare v orders; v_avg numeric; v_n int;
begin
  if p_rating < 1 or p_rating > 5 then raise exception 'Rating must be 1 to 5'; end if;
  update orders set rating = p_rating, review = nullif(left(trim(coalesce(p_review, '')), 500), ''), rated_at = now()
  where id = p_order and customer_id = auth.uid() and status = 'completed' and rating is null
  returning * into v;
  if not found then raise exception 'This order cannot be rated'; end if;
  select avg(rating), count(*) into v_avg, v_n from orders where restaurant_id = v.restaurant_id and rating is not null;
  update restaurants set rating = round(v_avg, 1), rating_count = v_n::text where id = v.restaurant_id;
  return v;
end $$;

-- ---------------------------------------------------------------------------
-- Vendor order actions (only the restaurant's owner).
-- ---------------------------------------------------------------------------

create or replace function public.vendor_accept(p_order uuid, p_prep int) returns orders
language plpgsql security definer set search_path = public as $$
declare v orders;
begin
  if p_prep not in (10, 15, 20, 30, 45, 60) then raise exception 'Pick a preparation time'; end if;
  update orders set status = 'accepted', accepted_at = private.now_ms(), prep_minutes = p_prep,
    history = history || jsonb_build_array(jsonb_build_object('status', 'accepted', 'at', private.now_ms()))
  where id = p_order and status = 'placed' and public.is_owner(restaurant_id)
  returning * into v;
  if not found then raise exception 'This order can no longer be accepted'; end if;
  return v;
end $$;

create or replace function public.vendor_reject(p_order uuid, p_reason text, p_note text) returns orders
language plpgsql security definer set search_path = public as $$
declare v orders;
begin
  select * into v from orders where id = p_order and public.is_owner(restaurant_id) for update;
  if not found then raise exception 'Order not found'; end if;
  if v.status not in ('placed', 'accepted') then raise exception 'This order can no longer be rejected'; end if;
  return private.end_order(v, 'rejected', (v.bill ->> 'total')::numeric, 'Refund: restaurant declined ' || v.token,
    coalesce(nullif(trim(p_reason), ''), 'Declined by the restaurant'), left(coalesce(p_note, ''), 200));
end $$;

create or replace function public.vendor_ready(p_order uuid) returns orders
language plpgsql security definer set search_path = public as $$
declare v orders;
begin
  update orders set status = 'ready', vendor_handed_over = true,
    history = history || jsonb_build_array(jsonb_build_object('status', 'ready', 'at', private.now_ms()))
  where id = p_order and status in ('accepted', 'preparing') and public.is_owner(restaurant_id)
  returning * into v;
  if not found then raise exception 'This order cannot be marked ready'; end if;
  return v;
end $$;

create or replace function public.vendor_redeem_reward(p_reward uuid) returns issued_rewards
language plpgsql security definer set search_path = public as $$
declare v issued_rewards;
begin
  update issued_rewards set status = 'redeemed', redeemed_at = now()
  where id = p_reward and status = 'active' and expires_at > now() and public.is_owner(restaurant_id)
  returning * into v;
  if not found then raise exception 'This reward cannot be redeemed'; end if;
  return v;
end $$;

-- Request settlement of the vendor wallet to the linked bank/UPI account.
create or replace function public.vendor_request_payout(p_restaurant text, p_amount numeric) returns vendor_ledger
language plpgsql security definer set search_path = public as $$
declare v_rest restaurants; v vendor_ledger;
begin
  select * into v_rest from restaurants where id = p_restaurant and owner_id = auth.uid() for update;
  if not found then raise exception 'Restaurant not found'; end if;
  if not exists (select 1 from payout_accounts where restaurant_id = p_restaurant) then
    raise exception 'Add your bank or UPI details first';
  end if;
  if p_amount is null or p_amount < 100 then raise exception 'Minimum settlement is ₹100'; end if;
  if p_amount > v_rest.vendor_wallet then raise exception 'Amount is more than your wallet balance'; end if;
  update restaurants set vendor_wallet = vendor_wallet - p_amount where id = p_restaurant;
  insert into vendor_ledger (restaurant_id, kind, amount, label, status)
  values (p_restaurant, 'payout', round(p_amount, 2), 'Settlement request', 'pending') returning * into v;
  return v;
end $$;

create or replace function public.vendor_referral_stats(p_restaurant text)
returns table (active_referrals int, in_progress int, total_rewards numeric)
language sql stable security definer set search_path = public as $$
  select
    (select count(*)::int from restaurants where referred_by = p_restaurant and referral_rewarded),
    (select count(*)::int from restaurants where referred_by = p_restaurant and not referral_rewarded),
    (select coalesce(sum(amount), 0) from vendor_ledger where restaurant_id = p_restaurant and label like 'Partner referral%')
  where public.is_owner(p_restaurant)
$$;

-- ---------------------------------------------------------------------------
-- Qlockit team (admin): move a customer's restaurant referral along.
-- ---------------------------------------------------------------------------

create or replace function public.admin_advance_referral(p_referral uuid) returns restaurant_referrals
language plpgsql security definer set search_path = public as $$
declare v restaurant_referrals; v_next text;
begin
  if not public.is_admin() then raise exception 'Only the Qlockit team can do this'; end if;
  select * into v from restaurant_referrals where id = p_referral for update;
  if not found then raise exception 'Referral not found'; end if;
  v_next := case v.status when 'submitted' then 'contacted' when 'contacted' then 'onboarding' when 'onboarding' then 'onboarded' end;
  if v_next is null then return v; end if;
  if v_next = 'onboarded' then
    perform private.wallet_credit(v.user_id, 2000, 'Referral reward: ' || v.restaurant_name || ' onboarded', null);
  end if;
  update restaurant_referrals set status = v_next, reward = reward + case when v_next = 'onboarded' then 2000 else 0 end
  where id = p_referral returning * into v;
  return v;
end $$;

-- ---------------------------------------------------------------------------
-- Payments (called only by the razorpay-webhook Edge Function with the service key).
-- ---------------------------------------------------------------------------

create or replace function public.mark_order_paid(p_order uuid, p_payment_id text, p_link_id text, p_amount numeric)
returns orders language plpgsql security definer set search_path = public as $$
declare v orders;
begin
  select * into v from orders where id = p_order for update;
  if not found then raise exception 'Order not found'; end if;
  if v.payment ->> 'payment_id' = p_payment_id then return v; end if; -- already handled
  if v.status = 'pending_payment' and p_amount >= (v.bill ->> 'payable')::numeric then
    update orders set status = 'placed', placed_at = private.now_ms(),
      payment = payment || jsonb_build_object('status', 'paid', 'payment_id', p_payment_id, 'link_id', p_link_id),
      history = history || jsonb_build_array(jsonb_build_object('status', 'placed', 'at', private.now_ms()))
    where id = p_order returning * into v;
  else
    -- Paid too late (order already closed): give the money back as wallet balance.
    perform private.wallet_credit(v.customer_id, p_amount, 'Refund: late payment for ' || v.token, v.id, p_payment_id);
    update orders set payment = payment || jsonb_build_object('status', 'refunded_to_wallet', 'payment_id', p_payment_id)
    where id = p_order returning * into v;
  end if;
  return v;
end $$;

create or replace function public.wallet_topup_paid(p_user uuid, p_amount numeric, p_payment_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from wallet_txns where payment_ref = p_payment_id) then return; end if;
  perform private.wallet_credit(p_user, p_amount, 'Wallet top-up', null, p_payment_id);
end $$;

-- ---------------------------------------------------------------------------
-- Timers (run by pg_cron every 15 seconds)
-- ---------------------------------------------------------------------------

create or replace function public.expire_orders() returns void
language plpgsql security definer set search_path = public as $$
declare v orders;
begin
  -- Not accepted within 10 minutes: full refund to the wallet.
  for v in select * from orders where status = 'placed' and placed_at < private.now_ms() - 600000 for update skip locked loop
    perform private.end_order(v, 'expired', (v.bill ->> 'total')::numeric,
      'Refund: order ' || v.token || ' not accepted in 10 min', 'The restaurant did not respond in time', null);
  end loop;
  -- Accepted -> Preparing automatically.
  update orders set status = 'preparing',
    history = history || jsonb_build_array(jsonb_build_object('status', 'preparing', 'at', private.now_ms()))
  where status = 'accepted' and accepted_at < private.now_ms() - 5000;
  -- Payment not finished within 30 minutes: give back any wallet money used.
  for v in select * from orders where status = 'pending_payment' and created_at < now() - interval '30 minutes' for update skip locked loop
    perform private.end_order(v, 'unpaid', (v.bill ->> 'walletUsed')::numeric,
      'Refund: order ' || v.token || ' not paid', 'Payment was not completed', null);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Push notifications (Expo push service -> Firebase on Android, APNs on iPhone)
-- ---------------------------------------------------------------------------

create or replace function private.send_push(p_user uuid, p_title text, p_body text, p_data jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_msgs jsonb;
begin
  select jsonb_agg(jsonb_build_object(
    'to', token, 'title', p_title, 'body', p_body, 'data', p_data,
    'sound', 'default', 'channelId', 'orders', 'priority', 'high'))
  into v_msgs from push_tokens where user_id = p_user;
  if v_msgs is null then return; end if;
  perform net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    body := v_msgs,
    headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
  );
exception when others then
  raise warning 'push failed: %', sqlerrm; -- never block an order because of a notification
end $$;

create or replace function private.on_order_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_owner uuid;
  v_rest restaurants;
  v_visits int;
  v_done int;
  v_items int;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then return new; end if;
  select * into v_rest from restaurants where id = new.restaurant_id;
  v_owner := v_rest.owner_id;

  if new.status = 'placed' and v_owner is not null then
    select coalesce(sum((l ->> 'qty')::int), 0) into v_items from jsonb_array_elements(new.lines) l;
    perform private.send_push(v_owner, '🔔 New order ' || new.token,
      v_items || ' item(s) · ₹' || (new.bill ->> 'total') || ' · tap to accept',
      jsonb_build_object('orderId', new.id, 'url', '/partner'));
  elsif new.status = 'accepted' then
    perform private.send_push(new.customer_id, 'Order accepted ✅',
      new.restaurant_name || ' accepted ' || new.token || '. Ready in about ' || coalesce(new.prep_minutes, 15) || ' min.',
      jsonb_build_object('orderId', new.id, 'url', '/order/' || new.id));
  elsif new.status = 'ready' then
    perform private.send_push(new.customer_id, '🎉 Your Order Is Ready!',
      'Show token ' || new.token || ' at ' || new.restaurant_name,
      jsonb_build_object('orderId', new.id, 'url', '/order/' || new.id));
  elsif new.status in ('rejected', 'expired') then
    perform private.send_push(new.customer_id, 'Order ' || new.token || ' was not accepted',
      'Your refund of ₹' || (new.bill ->> 'total') || ' is in your Qlockit Wallet.',
      jsonb_build_object('orderId', new.id, 'url', '/order/' || new.id));
  elsif new.status = 'completed' then
    -- Vendor earnings: the food bill (the Platform Fee stays with Qlockit for gateway charges).
    update restaurants set vendor_wallet = vendor_wallet + (new.bill ->> 'foodBill')::numeric where id = new.restaurant_id;
    insert into vendor_ledger (restaurant_id, kind, amount, label, order_id)
    select new.restaurant_id, 'credit', (new.bill ->> 'foodBill')::numeric, 'Order ' || new.token, new.id
    where (new.bill ->> 'foodBill')::numeric > 0;

    -- Reward Card: every completed order is a visit; the 5th visit earns the reward.
    insert into reward_visits (restaurant_id, customer_id, visits) values (new.restaurant_id, new.customer_id, 1)
    on conflict (restaurant_id, customer_id) do update set visits = reward_visits.visits + 1
    returning visits into v_visits;
    if v_visits >= 5 then
      update reward_visits set visits = 0 where restaurant_id = new.restaurant_id and customer_id = new.customer_id;
      insert into issued_rewards (restaurant_id, customer_id, customer_name, customer_phone, reward, expires_at)
      values (new.restaurant_id, new.customer_id, new.customer_name, new.customer_phone,
        coalesce(nullif(v_rest.reward_text, ''), 'A special reward from ' || v_rest.name),
        now() + make_interval(days => v_rest.reward_valid_days));
      perform private.send_push(new.customer_id, '🎁 You earned a reward!',
        coalesce(nullif(v_rest.reward_text, ''), 'A special reward from ' || v_rest.name) || ' · show it at ' || v_rest.name,
        jsonb_build_object('url', '/profile'));
    end if;

    -- Partner referral: ₹500 to the referring merchant when this store reaches 10 fulfilled orders.
    if v_rest.referred_by is not null and not v_rest.referral_rewarded then
      select count(*) into v_done from orders where restaurant_id = new.restaurant_id and status = 'completed';
      if v_done >= 10 then
        update restaurants set referral_rewarded = true where id = new.restaurant_id;
        update restaurants set vendor_wallet = vendor_wallet + 500 where id = v_rest.referred_by;
        insert into vendor_ledger (restaurant_id, kind, amount, label)
        values (v_rest.referred_by, 'credit', 500, 'Partner referral: ' || v_rest.name);
      end if;
    end if;
  end if;
  return new;
end $$;

create trigger orders_status_change after insert or update of status on public.orders
for each row execute function private.on_order_change();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.restaurants enable row level security;
alter table public.menu_items enable row level security;
alter table public.coupons enable row level security;
alter table public.orders enable row level security;
alter table public.wallet_txns enable row level security;
alter table public.restaurant_referrals enable row level security;
alter table public.push_tokens enable row level security;
alter table public.announcements enable row level security;
alter table public.outlet_photos enable row level security;
alter table public.vendor_ledger enable row level security;
alter table public.payout_accounts enable row level security;
alter table public.merchant_recommendations enable row level security;
alter table public.reward_visits enable row level security;
alter table public.issued_rewards enable row level security;

-- Writes go through the functions above unless a column is granted back below.
revoke insert, update, delete on all tables in schema public from anon, authenticated;

create policy "profiles: read own" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy "profiles: edit own" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
grant update (name, phone) on public.profiles to authenticated;

create policy "restaurants: public list" on public.restaurants for select to anon, authenticated
  using ((is_active and is_approved) or owner_id = auth.uid() or public.is_admin());
create policy "restaurants: owner edits" on public.restaurants for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
grant update (name, phone, address, opens, closes, is_active, prep_mins, slot_booking, slot_minutes,
  slot_capacity, reward_text, reward_valid_days) on public.restaurants to authenticated;

create policy "menu: public read" on public.menu_items for select to anon, authenticated
  using (exists (select 1 from public.restaurants r where r.id = restaurant_id));
create policy "menu: owner insert" on public.menu_items for insert to authenticated
  with check (public.is_owner(restaurant_id));
create policy "menu: owner update" on public.menu_items for update to authenticated
  using (public.is_owner(restaurant_id)) with check (public.is_owner(restaurant_id));
create policy "menu: owner delete" on public.menu_items for delete to authenticated
  using (public.is_owner(restaurant_id));
grant insert (restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, available, sort),
  update (name, price, mrp, veg, category, emoji, bestseller, description, custom, available, sort),
  delete on public.menu_items to authenticated;

create policy "coupons: read" on public.coupons for select to anon, authenticated
  using ((active and (restaurant_id is null or exists (select 1 from public.restaurants r where r.id = restaurant_id)))
    or public.is_owner(restaurant_id));
create policy "coupons: owner insert" on public.coupons for insert to authenticated
  with check (restaurant_id is not null and public.is_owner(restaurant_id));
create policy "coupons: owner update" on public.coupons for update to authenticated
  using (public.is_owner(restaurant_id)) with check (public.is_owner(restaurant_id));
create policy "coupons: owner delete" on public.coupons for delete to authenticated
  using (public.is_owner(restaurant_id));
grant insert (restaurant_id, code, title, type, value, max_discount, min_order, usage_limit, per_customer, starts_at, ends_at, active),
  update (code, title, type, value, max_discount, min_order, usage_limit, per_customer, starts_at, ends_at, active),
  delete on public.coupons to authenticated;

create policy "orders: customer or restaurant" on public.orders for select to authenticated
  using (customer_id = auth.uid() or (public.is_owner(restaurant_id) and status <> 'pending_payment') or public.is_admin());

create policy "wallet: read own" on public.wallet_txns for select to authenticated using (user_id = auth.uid());

create policy "referrals: read own" on public.restaurant_referrals for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "referrals: add own" on public.restaurant_referrals for insert to authenticated
  with check (user_id = auth.uid());
grant insert (user_id, your_name, your_phone, restaurant_name, owner_name, restaurant_phone, location, notes)
  on public.restaurant_referrals to authenticated;

create policy "push: own tokens" on public.push_tokens for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant insert, update, delete on public.push_tokens to authenticated;

create policy "announcements: read" on public.announcements for select to anon, authenticated
  using (status = 'approved' or public.is_owner(restaurant_id) or public.is_admin());
create policy "announcements: owner insert" on public.announcements for insert to authenticated
  with check (public.is_owner(restaurant_id));
create policy "announcements: owner delete" on public.announcements for delete to authenticated
  using (public.is_owner(restaurant_id));
create policy "announcements: admin review" on public.announcements for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant insert (restaurant_id, title, category, description), delete on public.announcements to authenticated;
grant update (status) on public.announcements to authenticated;

create policy "photos: public read" on public.outlet_photos for select to anon, authenticated using (true);
create policy "photos: owner insert" on public.outlet_photos for insert to authenticated
  with check (public.is_owner(restaurant_id));
create policy "photos: owner delete" on public.outlet_photos for delete to authenticated
  using (public.is_owner(restaurant_id));
grant insert (restaurant_id, path), delete on public.outlet_photos to authenticated;

create policy "ledger: owner read" on public.vendor_ledger for select to authenticated
  using (public.is_owner(restaurant_id));

create policy "payout account: owner" on public.payout_accounts for all to authenticated
  using (public.is_owner(restaurant_id)) with check (public.is_owner(restaurant_id));
grant insert (restaurant_id, holder_name, account_number, ifsc, upi_id),
  update (holder_name, account_number, ifsc, upi_id, updated_at) on public.payout_accounts to authenticated;

create policy "recommendations: owner" on public.merchant_recommendations for select to authenticated
  using (public.is_owner(restaurant_id));
create policy "recommendations: owner insert" on public.merchant_recommendations for insert to authenticated
  with check (public.is_owner(restaurant_id));
grant insert (restaurant_id, merchant_name, owner_name, phone, area) on public.merchant_recommendations to authenticated;

create policy "visits: owner or customer" on public.reward_visits for select to authenticated
  using (customer_id = auth.uid() or public.is_owner(restaurant_id));
create policy "rewards: owner or customer" on public.issued_rewards for select to authenticated
  using (customer_id = auth.uid() or public.is_owner(restaurant_id));

-- ---------------------------------------------------------------------------
-- Function permissions
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon;
revoke execute on function public.mark_order_paid(uuid, text, text, numeric) from authenticated;
revoke execute on function public.wallet_topup_paid(uuid, numeric, text) from authenticated;
revoke execute on function public.expire_orders() from authenticated;
revoke execute on function public.handle_new_user() from authenticated;
grant execute on function public.mark_order_paid(uuid, text, text, numeric) to service_role;
grant execute on function public.wallet_topup_paid(uuid, numeric, text) to service_role;
grant execute on function public.expire_orders() to service_role;
grant execute on function public.is_owner(text) to anon;
grant execute on function public.is_admin() to anon;

-- ---------------------------------------------------------------------------
-- Live updates, photo storage and the timer job
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.orders, public.profiles;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('outlet-photos', 'outlet-photos', true, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "outlet photos: owner upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'outlet-photos' and public.is_owner((storage.foldername(name))[1]));
create policy "outlet photos: owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'outlet-photos' and public.is_owner((storage.foldername(name))[1]));

select cron.schedule('qlockit-order-timers', '15 seconds', $$select public.expire_orders()$$);

-- Qlockit coupons (valid at every restaurant).
insert into public.coupons (restaurant_id, code, title, type, value, max_discount, min_order, per_customer) values
  (null, 'QLOCK50', '₹50 off on orders above ₹249', 'flat', 50, null, 249, null),
  (null, 'SKIPQ20', '20% off up to ₹100', 'percent', 20, 100, 149, null),
  (null, 'STREAK30', '₹30 off your streak order', 'flat', 30, null, 99, null);
