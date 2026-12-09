// Qlockit Cash: promotional rewards issued by the Qlockit team (replaces the Wallet).
//
// Customers cannot add money, withdraw it or send it to anyone; every reward can expire.
// In LIVE mode the Supabase functions do all of this (supabase/migrations/
// 20261208000000_qlockit_cash.sql) and the app only shows the result. In DEMO mode
// the same rules run here on the phone, so both modes behave alike:
//   - cash is HELD when an order is placed and CONFIRMED once it is paid,
//   - it is RESTORED when the order is cancelled, declined or not accepted,
//   - soonest-expiring rewards are used first,
//   - until the owner confirms the RBI position, a Qlockit-wide reward can be used at
//     one restaurant only (it locks to the first restaurant it is used at).

export const REASONS = {
  welcome: 'Welcome Bonus',
  referral: 'Referral Reward',
  festival: 'Festival Offer',
  compensation: 'Compensation',
  other: 'Qlockit Reward',
};
export const ADMIN_REASONS = ['welcome', 'referral', 'festival', 'compensation', 'other'];
export const WELCOME_CASH = 50;
export const WELCOME_VALID_DAYS = 30;
export const RESTORE_GRACE_DAYS = 7;
export const WELCOME_PROMO = 'Register Now & Get Up to ₹50 in Qlockit Cash!';
const DAY = 24 * 60 * 60 * 1000;

export const emptyCash = { rewards: [], redemptions: [], notifications: [] };

const round2 = (n) => Math.round(n * 100) / 100;
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const rupee = (n) => `₹${Number.isInteger(round2(n)) ? round2(n) : round2(n).toFixed(2)}`;

export function creditMessage(amount) {
  return `Congratulations! ${rupee(amount)} Qlockit Cash has been added to your account.`;
}

export function expiryText(at) {
  return new Date(at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

// Mark everything past its date as expired (held cash waits for its order).
export function expire(cash, now = Date.now()) {
  let changed = false;
  const rewards = cash.rewards.map((r) => {
    if (r.status !== 'active' || r.expiresAt > now) return r;
    if (r.remaining === 0 && r.held > 0) return r;
    changed = true;
    return {
      ...r,
      expiredAmount: round2(r.expiredAmount + r.remaining),
      remaining: 0,
      status: r.held > 0 ? 'active' : 'expired',
    };
  });
  return changed ? { ...cash, rewards } : cash;
}

export function usable(cash, restaurantId, multiRestaurant = false, now = Date.now()) {
  return cash.rewards
    .filter(
      (r) =>
        r.status === 'active' &&
        r.remaining > 0 &&
        r.expiresAt > now &&
        (!r.restaurantId || r.restaurantId === restaurantId) &&
        (multiRestaurant || r.restaurantId || !r.lockedRestaurantId || r.lockedRestaurantId === restaurantId)
    )
    .sort((a, b) => a.expiresAt - b.expiresAt || a.createdAt - b.createdAt);
}

export const usableTotal = (cash, restaurantId, multi, now) =>
  round2(usable(cash, restaurantId, multi, now).reduce((s, r) => s + r.remaining, 0));

export function summary(cash, now = Date.now()) {
  const live = cash.rewards.filter((r) => r.status === 'active' && r.remaining > 0 && r.expiresAt > now);
  const nextExpiry = live.length ? Math.min(...live.map((r) => r.expiresAt)) : null;
  const sum = (list, k) => round2(list.reduce((s, r) => s + (r[k] ?? 0), 0));
  return {
    available: sum(live, 'remaining'),
    held: sum(cash.rewards, 'held'),
    totalReceived: sum(cash.rewards, 'amount'),
    redeemed: sum(cash.rewards, 'redeemed'),
    expired: sum(cash.rewards, 'expiredAmount'),
    cancelled: sum(cash.rewards, 'cancelledAmount'),
    newCount: cash.notifications.filter((n) => !n.seenAt).length,
    nextExpiry,
    nextExpiryAmount: nextExpiry ? sum(live.filter((r) => r.expiresAt === nextExpiry), 'remaining') : 0,
  };
}

// Admin (or the system) credits this customer.
export function issue(cash, { amount, reason, note = '', expiresAt, restaurantId = null }, now = Date.now()) {
  const value = round2(amount);
  const reward = {
    id: uid(),
    amount: value,
    remaining: value,
    held: 0,
    redeemed: 0,
    expiredAmount: 0,
    cancelledAmount: 0,
    status: 'active',
    reason,
    note,
    expiresAt,
    restaurantId,
    lockedRestaurantId: null,
    createdAt: now,
  };
  const notice = {
    id: uid(),
    kind: 'cash',
    title: creditMessage(value),
    body: `${REASONS[reason] ?? REASONS.other} · use it before ${expiryText(expiresAt)}`,
    amount: value,
    at: now,
    seenAt: null,
  };
  return { ...cash, rewards: [reward, ...cash.rewards], notifications: [notice, ...cash.notifications] };
}

// Hold up to `amount` for an order, soonest expiry first.
export function hold(cash, { orderId, restaurantId }, amount, multi = false, now = Date.now()) {
  let left = round2(amount);
  const take = {};
  for (const r of usable(cash, restaurantId, multi, now)) {
    if (left <= 0) break;
    take[r.id] = round2(Math.min(r.remaining, left));
    left = round2(left - take[r.id]);
  }
  const rewards = cash.rewards.map((r) =>
    take[r.id]
      ? {
          ...r,
          remaining: round2(r.remaining - take[r.id]),
          held: round2(r.held + take[r.id]),
          lockedRestaurantId: !multi && !r.restaurantId ? restaurantId : r.lockedRestaurantId,
        }
      : r
  );
  const redemptions = Object.entries(take).map(([rewardId, value]) => ({
    id: uid(), rewardId, orderId, restaurantId, amount: value, status: 'held', at: now,
  }));
  return { cash: { ...cash, rewards, redemptions: [...redemptions, ...cash.redemptions] }, held: round2(amount - left) };
}

// The order was paid (or nothing was left to pay): the held cash is spent.
export function confirm(cash, orderId) {
  const mine = cash.redemptions.filter((x) => x.orderId === orderId && x.status === 'held');
  if (!mine.length) return cash;
  const by = Object.fromEntries(mine.map((x) => [x.rewardId, x.amount]));
  return {
    ...cash,
    rewards: cash.rewards.map((r) => {
      if (!by[r.id]) return r;
      const held = round2(r.held - by[r.id]);
      const done = r.remaining === 0 && held === 0;
      return { ...r, held, redeemed: round2(r.redeemed + by[r.id]), status: done ? (r.expiredAmount > 0 ? 'expired' : 'used') : r.status };
    }),
    redemptions: cash.redemptions.map((x) => (by[x.rewardId] && x.orderId === orderId && x.status === 'held' ? { ...x, status: 'confirmed' } : x)),
  };
}

// The order did not go ahead: give the cash back (with a few days' grace if it has expired).
export function giveBack(cash, orderId, now = Date.now()) {
  const mine = cash.redemptions.filter((x) => x.orderId === orderId && (x.status === 'held' || x.status === 'confirmed'));
  if (!mine.length) return { cash, total: 0 };
  const total = round2(mine.reduce((s, x) => s + x.amount, 0));
  const ids = new Set(mine.map((x) => x.id));
  const redemptions = cash.redemptions.map((x) => (ids.has(x.id) ? { ...x, status: x.status === 'held' ? 'released' : 'restored', updatedAt: now } : x));
  const rewards = cash.rewards.map((r) => {
    const parts = mine.filter((x) => x.rewardId === r.id);
    if (!parts.length) return r;
    const held = parts.filter((x) => x.status === 'held').reduce((s, x) => s + x.amount, 0);
    const spent = parts.filter((x) => x.status === 'confirmed').reduce((s, x) => s + x.amount, 0);
    const stillUsed = redemptions.some((x) => x.rewardId === r.id && (x.status === 'held' || x.status === 'confirmed'));
    return {
      ...r,
      held: round2(r.held - held),
      redeemed: round2(r.redeemed - spent),
      remaining: round2(r.remaining + held + spent),
      expiresAt: r.expiresAt <= now + DAY ? now + RESTORE_GRACE_DAYS * DAY : r.expiresAt,
      status: 'active',
      lockedRestaurantId: !r.restaurantId && !stillUsed ? null : r.lockedRestaurantId,
    };
  });
  const notice = {
    id: uid(),
    kind: 'cash_restored',
    title: `${rupee(total)} Qlockit Cash is back in your account`,
    body: 'The order did not go ahead, so the Qlockit Cash you used has been returned.',
    amount: total,
    at: now,
    seenAt: null,
  };
  return { cash: { ...cash, rewards, redemptions, notifications: [notice, ...cash.notifications] }, total };
}

// Admin: cancel what is still unused of a reward.
export function cancelReward(cash, rewardId) {
  return {
    ...cash,
    rewards: cash.rewards.map((r) =>
      r.id === rewardId && r.remaining > 0
        ? { ...r, cancelledAmount: round2(r.cancelledAmount + r.remaining), remaining: 0, status: r.held > 0 ? 'active' : 'cancelled' }
        : r
    ),
  };
}

export function markSeen(cash, now = Date.now()) {
  if (!cash.notifications.some((n) => !n.seenAt)) return cash;
  return { ...cash, notifications: cash.notifications.map((n) => (n.seenAt ? n : { ...n, seenAt: now })) };
}

// History lines for My Qlockit Cash: credits, uses, returns and expiry, newest first.
export function history(cash) {
  const label = (r) => REASONS[r.reason] ?? REASONS.other;
  const rows = [];
  for (const r of cash.rewards) {
    rows.push({ id: `c${r.id}`, type: 'credit', amount: r.amount, label: label(r), note: r.note, at: r.createdAt, expiresAt: r.expiresAt });
    if (r.expiredAmount > 0) rows.push({ id: `e${r.id}`, type: 'expired', amount: r.expiredAmount, label: `${label(r)} expired`, at: r.expiresAt });
    if (r.cancelledAmount > 0) rows.push({ id: `x${r.id}`, type: 'cancelled', amount: r.cancelledAmount, label: `${label(r)} withdrawn by Qlockit`, at: r.updatedAt ?? r.createdAt });
  }
  for (const x of cash.redemptions) {
    rows.push({ id: `r${x.id}`, type: 'debit', amount: x.amount, label: x.status === 'held' ? 'Held for an order (waiting for payment)' : 'Used on an order', orderId: x.orderId, at: x.at });
    if (x.status === 'released' || x.status === 'restored') {
      rows.push({ id: `b${x.id}`, type: 'returned', amount: x.amount, label: x.status === 'released' ? 'Order not paid · returned' : 'Order did not go ahead · returned', orderId: x.orderId, at: x.updatedAt ?? x.at });
    }
  }
  return rows.sort((a, b) => b.at - a.at);
}
