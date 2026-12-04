import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getRestaurant, setRestaurants } from '../data/restaurants';
import * as api from '../lib/backend';
import { forgetPushToken, registerPushToken } from '../lib/push';
import { isBackend, supabase } from '../lib/supabase';

// One store for the cart, orders, wallet, referrals and profile.
// DEMO mode (no Supabase keys): everything lives on this phone, and the vendor
// dashboard shows the same phone's orders.
// LIVE mode (Supabase keys in .env.local): restaurants, orders, wallet and referrals
// come from the Qlockit backend with live updates; only the cart stays on the phone.

const STORAGE_KEY = isBackend ? 'qlockit-live-v1' : 'qlockit-state-v1';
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
  onboarded: 'Onboarded · reward credited',
};

const initialState = {
  cart: { restaurantId: null, lines: [], note: '' },
  orders: [],
  wallet: { balance: 0, txns: [] },
  referrals: [],
  profile: { name: '', phone: '' },
};

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const round2 = (n) => Math.round(n * 100) / 100;

function credit(wallet, amount, label) {
  if (amount <= 0) return wallet;
  return {
    balance: round2(wallet.balance + amount),
    txns: [{ id: uid(), type: 'credit', amount, label, at: Date.now() }, ...wallet.txns],
  };
}

function debit(wallet, amount, label) {
  if (amount <= 0) return wallet;
  return {
    balance: round2(wallet.balance - amount),
    txns: [{ id: uid(), type: 'debit', amount, label, at: Date.now() }, ...wallet.txns],
  };
}

function withStatus(order, status, extra = {}) {
  return { ...order, ...extra, status, history: [...order.history, { status, at: Date.now() }] };
}

// Move orders along on time: auto-cancel after 10 minutes without acceptance
// (full refund to wallet), and Accepted -> Preparing automatically.
function advanceTimers(state, now) {
  let wallet = state.wallet;
  let changed = false;
  const orders = state.orders.map((o) => {
    if (o.status === 'placed' && now - o.placedAt >= ACCEPT_TIMEOUT_MS) {
      changed = true;
      wallet = credit(wallet, o.bill.total, `Refund: order ${o.token} not accepted in 10 min`);
      return withStatus(o, 'expired', {
        refund: { wallet: o.bill.total, source: 0 },
        rejectReason: 'The restaurant did not respond in time',
      });
    }
    if (o.status === 'accepted' && now - o.acceptedAt >= AUTO_PREPARE_MS) {
      changed = true;
      return withStatus(o, 'preparing');
    }
    return o;
  });
  return changed ? { ...state, orders, wallet } : state;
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
      setState((s) => ({ ...s, profile: data.profile, wallet: data.wallet, orders: data.orders, referrals: data.referrals }));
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
        setState((s) => ({ ...s, orders: [], wallet: initialState.wallet, referrals: [], profile: initialState.profile }));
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
          const wallet = debit(s.wallet, bill.walletUsed, `Paid for order ${order.token}`);
          return { ...s, orders: [placed, ...s.orders], wallet, cart: { restaurantId: null, lines: [], note: '' } };
        });
        return order;
      },
      // Allowed only before preparation starts (qlockit.in refund policy 1.1).
      cancelOrder(id) {
        set((s) => {
          const o = s.orders.find((x) => x.id === id);
          if (!o || !['placed', 'accepted'].includes(o.status)) return s;
          const wallet = credit(s.wallet, o.bill.walletUsed, `Refund: you cancelled ${o.token}`);
          const next = updateOrder(s, id, (x) =>
            withStatus(x, 'cancelled', { refund: { wallet: x.bill.walletUsed, source: x.bill.payable } })
          );
          return { ...next, wallet };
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
      // Vendor cancels: 100% refund, credited instantly to the Qlockit Wallet.
      vendorReject(id, reason = 'Declined by the restaurant', note = '') {
        set((s) => {
          const o = s.orders.find((x) => x.id === id);
          if (!o || !['placed', 'accepted'].includes(o.status)) return s;
          const wallet = credit(s.wallet, o.bill.total, `Refund: restaurant declined ${o.token}`);
          const next = updateOrder(s, id, (x) => withStatus(x, 'rejected', { refund: { wallet: x.bill.total, source: 0 }, rejectReason: reason, rejectNote: note }));
          return { ...next, wallet };
        });
      },
      // "Mark as Ready" is the restaurant's last step: the food waits at the counter for the token.
      vendorReady(id) {
        set((s) => updateOrder(s, id, (o) => (o.status === 'preparing' ? withStatus(o, 'ready', { vendorHandedOver: true }) : o)));
      },
      vendorHandOver(id) {
        set((s) => updateOrder(s, id, (o) => (o.status === 'ready' ? completeIfBoth({ ...o, vendorHandedOver: true }) : o)));
      },

      // ----- Wallet -----
      topUp(amount, method) {
        set((s) => ({ ...s, wallet: credit(s.wallet, amount, `Wallet top-up via ${method} (test)`) }));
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
          const wallet = credit(s.wallet, reward, `Referral reward: ${r.restaurantName} onboarded`);
          return {
            ...s,
            wallet,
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
      async placeOrder({ restaurant, couponCode, useWallet, slot, payMethod }) {
        needUser();
        const { cart } = stateRef.current;
        const order = await api.placeOrder({
          restaurantId: restaurant.restaurant_id, lines: cart.lines, note: cart.note, couponCode, useWallet, slot, payMethod,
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
      async topUp(amount) {
        needUser();
        await api.topUpWallet(amount);
        refreshCustomer();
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
    const shared = { ...state, hydrated, itemCount, cartTotal, isBackend, catalogVersion: catalog.version, catalogError: catalog.error };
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
