import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getRestaurant, setRestaurants } from '../data/restaurants';
import * as api from '../lib/backend';
import * as cashLib from '../lib/cash';
import { coupons as sampleCoupons } from '../lib/pricing';
import { forgetPushToken, registerPushToken } from '../lib/push';
import { isBackend, supabase } from '../lib/supabase';

// One store for the cart, orders, Qlockit Cash, My Coupons, referrals and profile.
// DEMO mode (no Supabase keys): everything lives on this phone, and the vendor
// dashboard shows the same phone's orders. Qlockit Cash follows the same rules as
// the server (src/lib/cash.js).
// LIVE mode (Supabase keys in .env.local): restaurants, orders, Qlockit Cash, coupons
// and referrals come from the Qlockit backend with live updates; only the cart stays
// on the phone.

const STORAGE_KEY = isBackend ? 'qlockit-live-v1' : 'qlockit-state-v2';
export const ACCEPT_TIMEOUT_MS = 10 * 60 * 1000; // qlockit.in "10-minute protection"
export const AUTO_PREPARE_MS = 5 * 1000; // Accepted -> Preparing happens automatically
export const REFERRAL_REWARD = 2000; // "up to ₹2,000" per onboarded restaurant

export const ORDER_STEPS = ['placed', 'accepted', 'preparing', 'ready', 'completed'];
export const STATUS_LABEL = {
  placed: 'Waiting for restaurant',
  accepted: 'Accepted',
  preparing: 'Preparing',
  ready: 'Ready for pickup',
  completed: 'Completed',
  cancelled: 'Cancelled by you',
  pending_payment: 'Waiting for payment',
  unpaid: 'Payment not completed',
  rejected: 'Declined by restaurant',
  expired: 'Not accepted in time',
};
export const REFERRAL_STEPS = ['submitted', 'contacted', 'onboarding', 'onboarded'];
export const REFERRAL_LABEL = {
  submitted: 'Submitted',
  contacted: 'Team contacted them',
  onboarding: 'Onboarding',
  onboarded: 'Onboarded · Qlockit Cash credited',
};
const DAY = 24 * 60 * 60 * 1000;

const initialState = {
  cart: { restaurantId: null, lines: [], note: '' },
  orders: [],
  cash: cashLib.emptyCash,
  myCoupons: [],
  cashMultiRestaurant: false, // RBI switch (admin setting qlockit_cash_multi_restaurant)
  welcomeDone: false, // demo: welcome Qlockit Cash + coupon given on first launch
  referrals: [],
  profile: { name: '', phone: '' },
  username: '',
};

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const round2 = (n) => Math.round(n * 100) / 100;

// Demo: an order did not go ahead. Qlockit Cash comes back, the coupon is freed and
// anything paid online is refunded to the original payment method.
function closeOrder(state, order, status, extra = {}) {
  const { cash, total } = cashLib.giveBack(state.cash, order.id);
  const myCoupons = state.myCoupons.map((c) => (c.orderId === order.id && c.status === 'used' ? { ...c, status: 'available', orderId: null, usedAt: null } : c));
  const source = order.status === 'pending_payment' ? 0 : order.bill.payable;
  const next = updateOrder({ ...state, cash, myCoupons }, order.id, (x) =>
    withStatus(x, status, { ...extra, refund: total > 0 || source > 0 ? { cash: total, source, sourceStatus: source > 0 ? 'pending' : null } : null })
  );
  return next;
}

function withStatus(order, status, extra = {}) {
  return { ...order, ...extra, status, history: [...order.history, { status, at: Date.now() }] };
}

// Move orders along on time: close orders the restaurant did not accept in time
// (everything returned), Accepted -> Preparing automatically, and expire old cash.
function advanceTimers(state, now) {
  let next = state;
  for (const o of state.orders) {
    if (o.status === 'placed' && now - o.placedAt >= ACCEPT_TIMEOUT_MS) {
      next = closeOrder(next, o, 'expired', { rejectReason: 'The restaurant did not respond in time' });
    }
    if (o.status === 'accepted' && now - o.acceptedAt >= AUTO_PREPARE_MS) {
      next = updateOrder(next, o.id, (x) => withStatus(x, 'preparing'));
    }
  }
  const cash = cashLib.expire(next.cash, now);
  return cash === next.cash ? next : { ...next, cash };
}

function updateOrder(state, id, fn) {
  return { ...state, orders: state.orders.map((o) => (o.id === id ? fn(o) : o)) };
}

// Completed when both sides are done: the restaurant marked it Ready (food handed over
// at the counter against the token) and the customer confirmed they collected it.
function completeIfBoth(o) {
  return o.customerCollected && o.vendorHandedOver && o.status === 'ready' ? withStatus(o, 'completed') : o;
}

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [state, setState] = useState(initialState);
  const [hydrated, setHydrated] = useState(false);
  // Live mode only:
  const [catalog, setCatalog] = useState({ ready: !isBackend, version: 0, error: null });
  const [auth, setAuth] = useState({ ready: !isBackend, user: null });
  const [account, setAccount] = useState({ role: 'customer', email: '' });
  const [vendor, setVendor] = useState({ loaded: !isBackend, store: null, orders: [] });
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  const userId = auth.user?.id ?? null;

  const refreshCatalog = useCallback(async () => {
    if (!isBackend) return;
    try {
      setRestaurants(await api.loadCatalog());
      setCatalog((c) => ({ ready: true, version: c.version + 1, error: null }));
    } catch (e) {
      setCatalog((c) => ({ ...c, ready: true, error: e.message }));
    }
  }, []);

  const refreshCustomer = useCallback(async () => {
    if (!isBackend || !userId) return;
    try {
      const data = await api.loadCustomer(userId);
      setAccount({ role: data.role, email: data.email });
      setState((s) => ({
        ...s, profile: data.profile, username: data.username, cash: data.cash, myCoupons: data.myCoupons,
        cashMultiRestaurant: data.cashMultiRestaurant, orders: data.orders, referrals: data.referrals,
      }));
    } catch {
      // Keep what is on screen; the next live update retries.
    }
  }, [userId]);

  const refreshVendor = useCallback(async () => {
    if (!isBackend || !userId) return;
    try {
      const data = await api.loadVendor(userId);
      setVendor({ loaded: true, ...data });
    } catch {
      setVendor((v) => ({ ...v, loaded: true }));
    }
  }, [userId]);

  // Live: restaurants + login session.
  useEffect(() => {
    if (!isBackend) return undefined;
    refreshCatalog();
    supabase.auth.getSession().then(({ data }) => setAuth({ ready: true, user: data.session?.user ?? null }));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user ?? null;
      setAuth((a) => (a.user?.id === user?.id && a.ready ? a : { ready: true, user }));
      if (!user) {
        // Signed out: forget this account's data on the phone.
        setState((s) => ({
          ...s, orders: [], cash: initialState.cash, myCoupons: [], referrals: [], profile: initialState.profile, username: '',
        }));
        setVendor({ loaded: true, store: null, orders: [] });
        setAccount({ role: 'customer', email: '' });
      }
    });
    return () => data.subscription.unsubscribe();
  }, [refreshCatalog]);

  // Live: load this user's data and follow changes as they happen.
  useEffect(() => {
    if (!isBackend || !userId) return undefined;
    refreshCustomer();
    refreshVendor();
    registerPushToken(userId);
    return api.watchCustomer(userId, refreshCustomer);
  }, [userId, refreshCustomer, refreshVendor]);

  const storeId = vendor.store?.restaurant_id;
  useEffect(() => {
    if (!isBackend || !storeId) return undefined;
    return api.watchRestaurantOrders(storeId, refreshVendor);
  }, [storeId, refreshVendor]);

  // Load saved data once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_KEY);
        if (!cancelled && saved) {
          const data = JSON.parse(saved);
          setState((s) => (isBackend ? { ...s, cart: data.cart ?? s.cart } : { ...initialState, ...data }));
        }
      } catch {
        // Start fresh if saved data is unreadable.
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Save after every change.
  useEffect(() => {
    if (hydrated) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(isBackend ? { cart: state.cart } : state)).catch(() => {});
  }, [state, hydrated]);

  // Demo: a new customer gets the welcome Qlockit Cash and the first-order coupon once.
  useEffect(() => {
    if (isBackend || !hydrated) return;
    setState((s) => {
      if (s.welcomeDone) return s;
      const now = Date.now();
      const cash = cashLib.issue(s.cash, {
        amount: cashLib.WELCOME_CASH, reason: 'welcome', note: 'Welcome to Qlockit', expiresAt: now + cashLib.WELCOME_VALID_DAYS * DAY,
      }, now);
      const first = sampleCoupons[0];
      const coupon = { id: uid(), ...first, status: 'available', seen: false, orderId: null, at: now };
      return {
        ...s, cash, welcomeDone: true, myCoupons: [coupon, ...s.myCoupons],
      };
    });
  }, [hydrated]);

  // Order timers (demo only; the backend runs its own every 15 seconds).
  useEffect(() => {
    if (isBackend) return undefined;
    const timer = setInterval(() => setState((s) => advanceTimers(s, Date.now())), 1000);
    return () => clearInterval(timer);
  }, []);

  const actions = useMemo(() => {
    const set = (fn) => setState((s) => fn(s));

    return {
      // ----- Cart -----
      addToCart(restaurant, item, choices = [], qty = 1) {
        set((s) => {
          const sameRestaurant = s.cart.restaurantId === restaurant.restaurant_id;
          const lines = sameRestaurant ? [...s.cart.lines] : [];
          const key = `${item.id}|${choices.map((c) => c.id).sort().join(',')}`;
          const extras = choices.reduce((sum, c) => sum + c.price, 0);
          const i = lines.findIndex((l) => l.key === key);
          if (i >= 0) lines[i] = { ...lines[i], qty: lines[i].qty + qty };
          else {
            lines.push({
              key,
              itemId: item.id,
              name: item.name,
              emoji: item.emoji,
              veg: item.veg,
              choices: choices.map(({ id, name, price }) => ({ id, name, price })),
              unitPrice: item.price + extras,
              mrp: item.mrp ? item.mrp + extras : null,
              qty,
            });
          }
          return {
            ...s,
            cart: { restaurantId: restaurant.restaurant_id, lines, note: sameRestaurant ? s.cart.note : '' },
          };
        });
      },
      changeLineQty(key, delta) {
        set((s) => {
          const lines = s.cart.lines
            .map((l) => (l.key === key ? { ...l, qty: l.qty + delta } : l))
            .filter((l) => l.qty > 0);
          return { ...s, cart: lines.length ? { ...s.cart, lines } : { restaurantId: null, lines: [], note: '' } };
        });
      },
      // Menu "−" button: remove one of the most recently added version of this dish.
      removeOneOfItem(itemId) {
        set((s) => {
          const idx = [...s.cart.lines].reverse().findIndex((l) => l.itemId === itemId);
          if (idx < 0) return s;
          const key = s.cart.lines[s.cart.lines.length - 1 - idx].key;
          const lines = s.cart.lines
            .map((l) => (l.key === key ? { ...l, qty: l.qty - 1 } : l))
            .filter((l) => l.qty > 0);
          return { ...s, cart: lines.length ? { ...s.cart, lines } : { restaurantId: null, lines: [], note: '' } };
        });
      },
      setCartNote(note) {
        set((s) => ({ ...s, cart: { ...s.cart, note } }));
      },
      clearCart() {
        set((s) => ({ ...s, cart: { restaurantId: null, lines: [], note: '' } }));
      },

      // ----- Orders (customer side) -----
      // Demo orders need no online payment, so the Qlockit Cash is held and confirmed at once.
      placeOrder({ restaurant, bill, couponCode, slot, payMethod }) {
        const order = {
          id: uid(),
          token: `QL-${Math.floor(1000 + Math.random() * 9000)}`,
          restaurantId: restaurant.restaurant_id,
          restaurantName: restaurant.restaurant_name,
          restaurantEmoji: restaurant.emoji,
          lines: [],
          note: '',
          bill,
          couponCode: couponCode ?? null,
          slot,
          payMethod,
          status: 'placed',
          placedAt: Date.now(),
          acceptedAt: null,
          history: [{ status: 'placed', at: Date.now() }],
          customerCollected: false,
          vendorHandedOver: false,
          refund: null,
        };
        set((s) => {
          const placed = {
            ...order,
            lines: s.cart.lines,
            note: s.cart.note,
            orderType: 'takeaway',
            customerName: s.profile.name || 'Customer',
            customerPhone: s.profile.phone || '',
          };
          const held = cashLib.hold(s.cash, { orderId: order.id, restaurantId: restaurant.restaurant_id }, bill.cashUsed ?? 0, s.cashMultiRestaurant);
          const cash = cashLib.confirm(held.cash, order.id);
          const code = couponCode?.toUpperCase();
          let usedOne = false;
          const myCoupons = s.myCoupons.map((c) => {
            if (usedOne || !code || c.code !== code || c.status !== 'available') return c;
            usedOne = true;
            return { ...c, status: 'used', orderId: order.id, usedAt: Date.now() };
          });
          const finalBill = { ...bill, cashUsed: held.held, payable: round2(bill.total - held.held) };
          return {
            ...s, orders: [{ ...placed, bill: finalBill }, ...s.orders], cash, myCoupons, cart: { restaurantId: null, lines: [], note: '' },
          };
        });
        return order;
      },
      // Allowed only before preparation starts (qlockit.in refund policy 1.1).
      cancelOrder(id) {
        set((s) => {
          const o = s.orders.find((x) => x.id === id);
          if (!o || !['placed', 'accepted'].includes(o.status)) return s;
          return closeOrder(s, o, 'cancelled');
        });
      },
      confirmCollected(id) {
        // Ready already means the restaurant handed it over (also covers orders saved before that rule).
        set((s) => updateOrder(s, id, (o) => (o.status === 'ready' ? completeIfBoth({ ...o, customerCollected: true, vendorHandedOver: true }) : o)));
      },

      // ----- Orders (restaurant side, demo dashboard) -----
      // Vendor picks a preparation time (10–60 min) when accepting, like qlockit.in.
      vendorAccept(id, prepMinutes = 15) {
        set((s) =>
          updateOrder(s, id, (o) => (o.status === 'placed' ? withStatus(o, 'accepted', { acceptedAt: Date.now(), prepMinutes }) : o))
        );
      },
      // Vendor declines: Qlockit Cash back to the customer, money back to the original payment method.
      vendorReject(id, reason = 'Declined by the restaurant', note = '') {
        set((s) => {
          const o = s.orders.find((x) => x.id === id);
          if (!o || !['placed', 'accepted'].includes(o.status)) return s;
          return closeOrder(s, o, 'rejected', { rejectReason: reason, rejectNote: note });
        });
      },
      // "Mark as Ready" is the restaurant's last step: the food waits at the counter for the token.
      vendorReady(id) {
        set((s) => updateOrder(s, id, (o) => (o.status === 'preparing' ? withStatus(o, 'ready', { vendorHandedOver: true }) : o)));
      },
      vendorHandOver(id) {
        set((s) => updateOrder(s, id, (o) => (o.status === 'ready' ? completeIfBoth({ ...o, vendorHandedOver: true }) : o)));
      },

      // ----- Qlockit Cash and My Coupons -----
      async markRewardsSeen() {
        set((s) => {
          const cash = cashLib.markSeen(s.cash);
          const unseen = s.myCoupons.some((c) => !c.seen);
          if (cash === s.cash && !unseen) return s;
          return { ...s, cash, myCoupons: unseen ? s.myCoupons.map((c) => ({ ...c, seen: true })) : s.myCoupons };
        });
      },
      // Demo Qlockit Cash Management: the only customer in demo mode is this phone.
      async adminSearchCustomers(query) {
        const s = stateRef.current;
        const me = { id: 'me', name: s.profile.name || 'You (this phone)', phone: s.profile.phone, email: '', username: s.username, cash: cashLib.summary(s.cash).available };
        const q = String(query ?? '').trim().toLowerCase();
        return !q || `${me.name} ${me.phone} ${me.username}`.toLowerCase().includes(q) ? [me] : [];
      },
      async adminIssueCash({ amount, reason, note, expiresAt }) {
        set((s) => ({ ...s, cash: cashLib.issue(s.cash, { amount, reason, note, expiresAt }) }));
        return { recipients: 1 };
      },
      async adminCancelReward(id) {
        set((s) => ({ ...s, cash: cashLib.cancelReward(s.cash, id) }));
      },
      async adminIssueCoupon({ code }) {
        const c = sampleCoupons.find((x) => x.code === String(code).trim().toUpperCase());
        if (!c) throw new Error('Coupon not found or not active');
        let added = 0;
        set((s) => {
          if (s.myCoupons.some((x) => x.code === c.code)) return s;
          added = 1;
          const notice = { id: uid(), kind: 'coupon', title: `New coupon: ${c.code}`, body: c.title, amount: null, at: Date.now(), seenAt: null };
          return {
            ...s,
            myCoupons: [{ id: uid(), ...c, status: 'available', seen: false, orderId: null, at: Date.now() }, ...s.myCoupons],
            cash: { ...s.cash, notifications: [notice, ...s.cash.notifications] },
          };
        });
        return added;
      },
      async adminCashSummary() {
        const sum = cashLib.summary(stateRef.current.cash);
        return { issued: sum.totalReceived, redeemed: sum.redeemed, held: sum.held, expired: sum.expired, cancelled: sum.cancelled, available: sum.available, customers_with_cash: sum.available > 0 ? 1 : 0 };
      },
      async adminCustomerCash() {
        return stateRef.current.cash;
      },
      async adminSetSetting(key, value) {
        if (key === 'qlockit_cash_multi_restaurant') set((s) => ({ ...s, cashMultiRestaurant: value === true }));
      },
      async adminRecentIssues() {
        return stateRef.current.cash.rewards.map((r) => ({ id: r.id, amount: r.amount, reason: r.reason, note: r.note, audience: 'selected', recipients: 1, expiresAt: r.expiresAt, at: r.createdAt }));
      },

      // ----- Refer a Restaurant -----
      submitReferral(form) {
        set((s) => ({
          ...s,
          referrals: [{ id: uid(), ...form, status: 'submitted', reward: 0, at: Date.now() }, ...s.referrals],
          profile: { name: s.profile.name || form.yourName, phone: s.profile.phone || form.yourPhone },
        }));
      },
      // Done by the Qlockit onboarding team; available in the demo dashboard.
      advanceReferral(id) {
        set((s) => {
          const r = s.referrals.find((x) => x.id === id);
          if (!r) return s;
          const next = REFERRAL_STEPS[REFERRAL_STEPS.indexOf(r.status) + 1];
          if (!next) return s;
          const reward = next === 'onboarded' ? REFERRAL_REWARD : 0;
          const cash = reward
            ? cashLib.issue(s.cash, { amount: reward, reason: 'referral', note: `${r.restaurantName} onboarded`, expiresAt: Date.now() + 365 * DAY })
            : s.cash;
          return {
            ...s,
            cash,
            referrals: s.referrals.map((x) => (x.id === id ? { ...x, status: next, reward: x.reward + reward } : x)),
          };
        });
      },

      // ----- Profile -----
      setProfile(profile) {
        set((s) => ({ ...s, profile: { ...s.profile, ...profile } }));
      },
    };
  }, []);

  // Live versions of the actions. They return promises and throw with a readable message.
  const live = useMemo(() => {
    const needUser = () => {
      if (!userId) throw new Error('Please sign in first');
      return userId;
    };
    const emptyCart = { restaurantId: null, lines: [], note: '' };
    return {
      async placeOrder({ restaurant, couponCode, useCash, cashAmount, slot, payMethod }) {
        needUser();
        const { cart } = stateRef.current;
        const order = await api.placeOrder({
          restaurantId: restaurant.restaurant_id, lines: cart.lines, note: cart.note, couponCode, useCash, cashAmount, slot, payMethod,
        });
        setState((s) => ({ ...s, cart: emptyCart, orders: [order, ...s.orders.filter((o) => o.id !== order.id)] }));
        refreshCustomer();
        return order;
      },
      async payOrder(id) {
        needUser();
        await api.payOrder(id);
        refreshCustomer();
      },
      async cancelOrder(id) {
        await api.cancelOrder(id);
        await refreshCustomer();
      },
      async confirmCollected(id) {
        await api.completeOrder(id);
        await refreshCustomer();
      },
      async rateOrder(id, rating, review) {
        await api.rateOrder(id, rating, review);
        await refreshCustomer();
      },
      async vendorAccept(id, prepMinutes = 15) {
        await api.vendorAccept(id, prepMinutes);
        await refreshVendor();
      },
      async vendorReject(id, reason, note) {
        await api.vendorReject(id, reason, note);
        await refreshVendor();
      },
      async vendorReady(id) {
        await api.vendorReady(id);
        await refreshVendor();
      },
      async markRewardsSeen() {
        if (!userId) return;
        const { cash, myCoupons } = stateRef.current;
        if (!cash.notifications.some((n) => !n.seenAt) && !myCoupons.some((c) => !c.seen)) return;
        await api.markRewardsSeen();
        await refreshCustomer();
      },
      async adminIssueCash(input) {
        const out = await api.adminIssueCash(input);
        await refreshCustomer();
        return out;
      },
      async adminCancelReward(id, note) {
        await api.adminCancelReward(id, note);
        await refreshCustomer();
      },
      async adminSetSetting(key, value) {
        await api.adminSetSetting(key, value);
        await refreshCustomer();
      },
      adminSearchCustomers: api.adminSearchCustomers,
      adminIssueCoupon: api.adminIssueCoupon,
      adminCashSummary: api.adminCashSummary,
      adminCustomerCash: api.adminCustomerCash,
      adminRecentIssues: api.adminRecentIssues,
      adminSendRefunds: api.adminSendRefunds,
      async setUsername(username) {
        await api.setUsername(needUser(), username);
        await refreshCustomer();
      },
      async submitReferral(form) {
        const me = needUser();
        await api.submitReferral(me, form);
        const { profile } = stateRef.current;
        if (!profile.name || !profile.phone) {
          await api.saveProfile(me, { name: profile.name || form.yourName, phone: profile.phone || form.yourPhone });
        }
        await refreshCustomer();
      },
      async advanceReferral(id) {
        await api.advanceReferral(id);
        await refreshCustomer();
      },
      async setProfile(profile) {
        const me = needUser();
        setState((s) => ({ ...s, profile: { ...s.profile, ...profile } }));
        await api.saveProfile(me, profile);
      },
      async signOut() {
        await forgetPushToken();
        await supabase.auth.signOut();
      },
      refreshCatalog,
      refreshVendor,
    };
  }, [userId, refreshCustomer, refreshVendor, refreshCatalog]);

  const value = useMemo(() => {
    const itemCount = state.cart.lines.reduce((n, l) => n + l.qty, 0);
    const cartTotal = round2(state.cart.lines.reduce((n, l) => n + l.qty * l.unitPrice, 0));
    const cashSummary = cashLib.summary(state.cash);
    const usableCash = (restaurantId) => cashLib.usableTotal(state.cash, restaurantId, state.cashMultiRestaurant);
    const newRewards = cashSummary.newCount + state.myCoupons.filter((c) => !c.seen && c.status === 'available').length;
    const shared = {
      ...state, hydrated, itemCount, cartTotal, isBackend, catalogVersion: catalog.version, catalogError: catalog.error,
      cashSummary, usableCash, newRewards,
    };
    if (!isBackend) {
      // Demo: the vendor dashboard shows this phone's orders, for the restaurant of the latest order.
      const store = getRestaurant(state.orders[0]?.restaurantId) ?? getRestaurant('r08');
      return {
        ...shared, ...actions, user: null, role: 'admin', authReady: true,
        vendorLoaded: true, vendorStore: store, vendorOrders: state.orders,
        refreshCatalog: async () => {}, refreshVendor: async () => {}, signOut: async () => {},
        payOrder: async () => {}, rateOrder: async () => {},
      };
    }
    return {
      ...shared, ...actions, ...live,
      user: auth.user, role: account.role, email: account.email || auth.user?.email || '', authReady: auth.ready,
      vendorLoaded: vendor.loaded, vendorStore: vendor.store, vendorOrders: vendor.orders,
    };
  }, [state, hydrated, actions, live, auth, account, vendor, catalog]);

  // Live: wait for the restaurant list before showing screens (the splash screen covers this).
  if (!catalog.ready || !auth.ready) return null;

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
