import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { errorText, supabase } from './supabase';

// Talks to the Qlockit Supabase backend and turns database rows into the same
// shapes the screens already use (so demo mode and live mode look the same).

const num = (v) => (v === null || v === undefined ? null : Number(v));
const ms = (t) => (t ? Date.parse(t) : null);

function check({ data, error }) {
  if (error) throw new Error(errorText(error));
  return data;
}

export function photoUrl(path) {
  return supabase.storage.from('outlet-photos').getPublicUrl(path).data.publicUrl;
}

// ----- Rows -> app objects -----

export function menuItemFromRow(m) {
  return {
    id: m.id,
    name: m.name,
    price: Number(m.price),
    mrp: num(m.mrp) ?? undefined,
    veg: m.veg,
    category: m.category,
    emoji: m.emoji,
    bestseller: m.bestseller,
    desc: m.description,
    custom: Array.isArray(m.custom) && m.custom.length ? m.custom : undefined,
    available: m.available,
    sort: m.sort,
  };
}

export function restaurantFromRow(r, menu = [], photos = [], announcements = []) {
  return {
    restaurant_id: r.id,
    restaurant_name: r.name,
    cuisine: r.cuisine,
    pureVeg: r.pure_veg,
    area: r.area,
    address: r.address,
    phone: r.phone,
    latitude: num(r.latitude),
    longitude: num(r.longitude),
    opens: r.opens,
    closes: r.closes,
    is_active: r.is_active,
    is_approved: r.is_approved,
    prepMins: r.prep_mins,
    color: r.color,
    emoji: r.emoji,
    rating: Number(r.rating),
    ratingCount: r.rating_count,
    offer: r.offer,
    menu,
    photos,
    announcements,
    slotBooking: r.slot_booking,
    slotMinutes: r.slot_minutes,
    slotCapacity: r.slot_capacity,
    rewardText: r.reward_text,
    rewardValidDays: r.reward_valid_days,
    vendorWallet: Number(r.vendor_wallet ?? 0),
    referralCode: r.referral_code,
  };
}

export function orderFromRow(o) {
  return {
    id: o.id,
    token: o.token,
    restaurantId: o.restaurant_id,
    restaurantName: o.restaurant_name,
    restaurantEmoji: o.restaurant_emoji,
    lines: o.lines ?? [],
    note: o.note ?? '',
    bill: o.bill,
    couponCode: o.coupon_code,
    slot: o.slot,
    payMethod: o.pay_method,
    orderType: o.order_type,
    status: o.status,
    placedAt: Number(o.placed_at),
    acceptedAt: num(o.accepted_at),
    prepMinutes: o.prep_minutes,
    history: o.history ?? [],
    customerCollected: o.customer_collected,
    vendorHandedOver: o.vendor_handed_over,
    refund: o.refund,
    rejectReason: o.reject_reason,
    rejectNote: o.reject_note,
    customerName: o.customer_name,
    customerPhone: o.customer_phone,
    payment: o.payment ?? {},
    rating: o.rating,
    review: o.review,
  };
}

const referralFromRow = (r) => ({
  id: r.id,
  yourName: r.your_name,
  yourPhone: r.your_phone,
  restaurantName: r.restaurant_name,
  ownerName: r.owner_name,
  restaurantPhone: r.restaurant_phone,
  location: r.location,
  notes: r.notes,
  status: r.status,
  reward: Number(r.reward),
  at: ms(r.created_at),
});

// ----- Loading -----

export async function loadCatalog() {
  const [rs, items, photos, news] = await Promise.all([
    supabase.from('restaurants').select('*').order('id'),
    supabase.from('menu_items').select('*').eq('available', true).order('sort').order('created_at'),
    supabase.from('outlet_photos').select('restaurant_id, path').order('created_at'),
    supabase.from('announcements').select('id, restaurant_id, title, category, description').eq('status', 'approved').order('created_at', { ascending: false }),
  ]).then((all) => all.map(check));
  return rs.map((r) =>
    restaurantFromRow(
      r,
      items.filter((m) => m.restaurant_id === r.id).map(menuItemFromRow),
      photos.filter((p) => p.restaurant_id === r.id).map((p) => photoUrl(p.path)),
      news.filter((a) => a.restaurant_id === r.id)
    )
  );
}

// ----- Qlockit Cash and My Coupons rows -> app objects (same shapes as lib/cash.js) -----

export const userRewardFromRow = (r) => ({
  id: r.id,
  rewardId: r.reward_id,
  userId: r.user_id,
  amount: Number(r.amount),
  remaining: Number(r.remaining),
  held: Number(r.held),
  redeemed: Number(r.redeemed),
  expiredAmount: Number(r.expired_amount),
  cancelledAmount: Number(r.cancelled_amount),
  status: r.status,
  reason: r.reason,
  note: r.note,
  expiresAt: ms(r.expires_at),
  restaurantId: r.restaurant_id,
  lockedRestaurantId: r.locked_restaurant_id,
  createdAt: ms(r.created_at),
  updatedAt: ms(r.updated_at),
});

const redemptionFromRow = (x) => ({
  id: x.id,
  rewardId: x.user_reward_id,
  orderId: x.order_id,
  restaurantId: x.restaurant_id,
  amount: Number(x.amount),
  status: x.status,
  at: ms(x.created_at),
  updatedAt: ms(x.updated_at),
});

const noticeFromRow = (n) => ({
  id: n.id, kind: n.kind, title: n.title, body: n.body, amount: num(n.amount), at: ms(n.created_at), seenAt: ms(n.seen_at),
});

export function couponFromRow(c) {
  return {
    code: c.code.toUpperCase(),
    title: c.title || (c.type === 'flat' ? `₹${Number(c.value)} off` : `${Number(c.value)}% off`),
    type: c.type,
    value: Number(c.value),
    maxDiscount: num(c.max_discount) ?? undefined,
    minOrder: Number(c.min_order),
    restaurantId: c.restaurant_id,
    endsAt: ms(c.ends_at),
  };
}

const userCouponFromRow = (u) => ({
  id: u.id,
  ...couponFromRow(u.coupons),
  status: u.status === 'available' && u.coupons.ends_at && Date.parse(u.coupons.ends_at) < Date.now() ? 'expired' : u.status,
  seen: u.seen,
  orderId: u.order_id,
  at: ms(u.created_at),
  usedAt: ms(u.used_at),
});

export async function loadCustomer(uid) {
  const [profile, orders, referrals, rewards, redemptions, notices, myCoupons, settings] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
    supabase.from('orders').select('*').eq('customer_id', uid).order('created_at', { ascending: false }).limit(50),
    supabase.from('restaurant_referrals').select('*').order('created_at', { ascending: false }).limit(100),
    supabase.from('user_rewards').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(200),
    supabase.from('reward_redemptions').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(200),
    supabase.from('reward_notifications').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(50),
    supabase.from('user_coupons').select('*, coupons(*)').eq('user_id', uid).order('created_at', { ascending: false }).limit(100),
    supabase.from('app_settings').select('key, value'),
  ]).then((all) => all.map(check));
  const setting = (k) => settings.find((x) => x.key === k)?.value;
  return {
    role: profile?.role ?? 'customer',
    email: profile?.email ?? '',
    username: profile?.username ?? '',
    profile: { name: profile?.name ?? '', phone: profile?.phone ?? '' },
    cash: {
      rewards: rewards.map(userRewardFromRow),
      redemptions: redemptions.map(redemptionFromRow),
      notifications: notices.map(noticeFromRow),
    },
    myCoupons: myCoupons.filter((u) => u.coupons).map(userCouponFromRow),
    cashMultiRestaurant: setting('qlockit_cash_multi_restaurant') === true,
    orders: orders.map(orderFromRow),
    referrals: referrals.map(referralFromRow),
  };
}

export async function loadVendor(uid) {
  const store = check(await supabase.from('restaurants').select('*').eq('owner_id', uid).order('id').limit(1).maybeSingle());
  if (!store) return { store: null, orders: [] };
  const orders = check(
    await supabase.from('orders').select('*').eq('restaurant_id', store.id).order('created_at', { ascending: false }).limit(200)
  );
  return { store: restaurantFromRow(store), orders: orders.map(orderFromRow) };
}

// ----- Live updates -----

// Calls onChange whenever one of the user's orders, Qlockit Cash rewards or coupons changes.
export function watchCustomer(uid, onChange) {
  const ch = supabase
    .channel(`customer-${uid}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `customer_id=eq.${uid}` }, onChange)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${uid}` }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'reward_notifications', filter: `user_id=eq.${uid}` }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'user_rewards', filter: `user_id=eq.${uid}` }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'user_coupons', filter: `user_id=eq.${uid}` }, onChange)
    .subscribe();
  return () => supabase.removeChannel(ch);
}

export function watchRestaurantOrders(restaurantId, onChange) {
  const ch = supabase
    .channel(`vendor-${restaurantId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `restaurant_id=eq.${restaurantId}` }, onChange)
    .subscribe();
  return () => supabase.removeChannel(ch);
}

// ----- Actions -----

const rpc = async (name, args) => check(await supabase.rpc(name, args));

// Qlockit Cash is held by the server and only spent once the order is paid.
export async function placeOrder({ restaurantId, lines, note, couponCode, useCash, cashAmount, slot, payMethod }) {
  const row = await rpc('place_order', {
    p_restaurant_id: restaurantId,
    p_lines: lines.map((l) => ({ key: l.key, itemId: l.itemId, qty: l.qty, choiceIds: l.choices.map((c) => c.id) })),
    p_coupon_code: couponCode ?? null,
    p_use_cash: !!useCash,
    p_slot: slot ?? null,
    p_note: note ?? '',
    p_pay_method: payMethod ?? 'UPI',
    p_cash_amount: cashAmount ?? null,
  });
  return orderFromRow(row);
}

export const cancelOrder = (id) => rpc('cancel_order', { p_order: id });
export const completeOrder = (id) => rpc('complete_order', { p_order: id });
export const rateOrder = (id, rating, review) => rpc('rate_order', { p_order: id, p_rating: rating, p_review: review ?? '' });
export const vendorAccept = (id, prep) => rpc('vendor_accept', { p_order: id, p_prep: prep });
export const vendorReject = (id, reason, note) => rpc('vendor_reject', { p_order: id, p_reason: reason, p_note: note ?? '' });
export const vendorReady = (id) => rpc('vendor_ready', { p_order: id });
export const advanceReferral = (id) => rpc('admin_advance_referral', { p_referral: id });

async function invoke(name, body) {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    let msg = error.message;
    try {
      msg = (await error.context.json()).error ?? msg; // the function's own message
    } catch {
      // keep the general message
    }
    throw new Error(msg);
  }
  return data;
}

// Opens a Razorpay payment page. In the app it opens in an in-app browser that
// closes by itself when Razorpay sends the customer back.
async function openPayment(url, returnUrl) {
  if (Platform.OS === 'web') {
    window.location.assign(url);
    return;
  }
  await WebBrowser.openAuthSessionAsync(url, returnUrl);
}

export async function payOrder(orderId) {
  const returnUrl = Linking.createURL(`order/${orderId}`);
  const { url } = await invoke('create-payment', { orderId, returnUrl });
  await openPayment(url, returnUrl);
}

// ----- Qlockit Cash -----

export const markRewardsSeen = () => rpc('mark_rewards_seen', { p_ids: null });

// ----- Qlockit Cash Management (admin; every function checks the admin role on the server) -----

export async function adminSearchCustomers(query) {
  const rows = await rpc('admin_search_customers', { p_query: query ?? '', p_limit: 50 });
  return rows.map((r) => ({
    id: r.id, name: r.name || 'Customer', phone: r.phone, email: r.email, username: r.username,
    cash: Number(r.cash_available), at: ms(r.created_at),
  }));
}

export async function adminIssueCash({ userIds, all, amount, reason, note, expiresAt, restaurantId }) {
  const row = await rpc('admin_issue_cash', {
    p_users: all ? null : userIds, p_all: !!all, p_amount: amount, p_reason: reason, p_note: note ?? '',
    p_expires_at: new Date(expiresAt).toISOString(), p_restaurant_id: restaurantId ?? null,
  });
  return { id: row.id, recipients: row.recipients };
}

export const adminCancelReward = (id, note) => rpc('admin_cancel_reward', { p_user_reward: id, p_note: note ?? '' });
export const adminIssueCoupon = ({ code, userIds, all }) => rpc('admin_issue_coupon', { p_code: code, p_users: all ? null : userIds, p_all: !!all });
export const adminSetSetting = (key, value) => rpc('admin_set_setting', { p_key: key, p_value: value });

export async function adminCashSummary() {
  const [row] = await rpc('admin_cash_summary', {});
  return Object.fromEntries(Object.entries(row ?? {}).map(([k, v]) => [k, Number(v ?? 0)]));
}

export async function adminCustomerCash(userId) {
  const [rewards, redemptions] = await Promise.all([
    supabase.from('user_rewards').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(200),
    supabase.from('reward_redemptions').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(200),
  ]).then((all) => all.map(check));
  return { rewards: rewards.map(userRewardFromRow), redemptions: redemptions.map(redemptionFromRow), notifications: [] };
}

export async function adminRecentIssues() {
  const rows = check(await supabase.from('rewards').select('*').order('created_at', { ascending: false }).limit(30));
  return rows.map((r) => ({
    id: r.id, amount: Number(r.amount), reason: r.reason, note: r.note, audience: r.audience,
    recipients: r.recipients, expiresAt: ms(r.expires_at), at: ms(r.created_at),
  }));
}

// Sends queued refunds to customers' original payment methods (also runs on a timer).
export const adminSendRefunds = () => invoke('refund-payment', {});

// ----- Username + password sign-in -----

export const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;
export const cleanUsername = (u) => String(u ?? '').trim().toLowerCase();
// Accounts created with only a username get this private sign-in address.
export const usernameEmail = (u) => `${cleanUsername(u)}@users.qlockit.in`;

export const usernameAvailable = (u) => rpc('username_available', { p_username: cleanUsername(u) });

export async function signInWithUsername(username, password) {
  const tokens = await invoke('username-login', { username: cleanUsername(username), password });
  const { error } = await supabase.auth.setSession(tokens);
  if (error) throw new Error(errorText(error));
}

// New account with a username (no email needed). With an email, use the normal sign-up.
export async function signUpWithUsername({ username, password, name }) {
  const tokens = await invoke('username-login', { create: true, username: cleanUsername(username), password, name });
  const { error } = await supabase.auth.setSession(tokens);
  if (error) throw new Error(errorText(error));
}

export async function setUsername(uid, username) {
  check(await supabase.from('profiles').update({ username: cleanUsername(username) }).eq('id', uid));
}

export async function submitReferral(uid, form) {
  check(
    await supabase.from('restaurant_referrals').insert({
      user_id: uid,
      your_name: form.yourName,
      your_phone: form.yourPhone,
      restaurant_name: form.restaurantName,
      owner_name: form.ownerName ?? '',
      restaurant_phone: form.restaurantPhone ?? '',
      location: form.location ?? '',
      notes: form.notes ?? '',
    })
  );
}

export async function saveProfile(uid, profile) {
  check(await supabase.from('profiles').update(profile).eq('id', uid));
}

// Public coupons for this restaurant (coupons given to one customer are in My Coupons).
export async function availableCoupons(restaurantId) {
  const rows = check(
    await supabase
      .from('coupons')
      .select('code, title, type, value, max_discount, min_order, restaurant_id, ends_at, usage_limit, used_count, issued_only')
      .eq('active', true)
      .eq('issued_only', false)
      .or(`restaurant_id.is.null,restaurant_id.eq.${restaurantId}`)
  );
  const now = Date.now();
  return rows
    .filter((c) => (!c.ends_at || Date.parse(c.ends_at) >= now) && (c.usage_limit == null || c.used_count < c.usage_limit))
    .map(couponFromRow);
}
