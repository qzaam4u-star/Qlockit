import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { getRestaurant } from '../data/restaurants';
import { enableNotifications } from '../lib/alerts';
import { platformFeeOf } from '../lib/pricing';
import { ACCEPT_TIMEOUT_MS, REFERRAL_LABEL, REFERRAL_STEPS, useApp } from '../state/AppStore';
import { colors, font, rupees } from '../theme';
import AnnouncementsSection from '../components/vendor/AnnouncementsSection';
import CouponsSection from '../components/vendor/CouponsSection';
import GuidelinesSection from '../components/vendor/GuidelinesSection';
import MenuSection from '../components/vendor/MenuSection';
import PhotosSection from '../components/vendor/PhotosSection';
import QrSection from '../components/vendor/QrSection';
import ReferSection from '../components/vendor/ReferSection';
import ReviewsSection from '../components/vendor/ReviewsSection';
import RewardSection from '../components/vendor/RewardSection';
import SettingsSection from '../components/vendor/SettingsSection';
import WalletSection from '../components/vendor/WalletSection';

// Dashboard sections. Most need the live backend (store data in Supabase);
// the ones in WORKS_IN_DEMO also work without it.
const WORKS_IN_DEMO = ['qr', 'reviews'];
const SECTIONS = {
  qr: QrSection,
  settings: SettingsSection,
  reviews: ReviewsSection,
  menu: MenuSection,
  photos: PhotosSection,
  announcements: AnnouncementsSection,
  wallet: WalletSection,
  refer: ReferSection,
  coupons: CouponsSection,
  reward: RewardSection,
};

// Vendor dashboard, following the qlockit.in Vendor Portal ("Live Orders Management"):
// header bar + side menu, stat cards, new-order banner, search, status tabs and order cards.
// Order actions: Accept Order (with prep time) / Reject (with reason) and Mark as Ready.
// Preparing starts automatically after accepting. The customer taps "Mark as Completed".
// LIVE: the signed-in owner's restaurant and its orders from the Qlockit backend, with live updates.
// DEMO (no backend keys): runs on the same phone as the customer app.

const PREP_TIMES = [10, 15, 20, 30, 45, 60];
const REJECT_REASONS = [
  { id: 'item_unavailable', label: 'An item is unavailable' },
  { id: 'kitchen_busy', label: 'Kitchen is too busy' },
  { id: 'closing_soon', label: 'Closing before arrival time' },
  { id: 'other', label: 'Other' },
];
const BADGE = {
  placed: { label: 'Awaiting acceptance', bg: '#FFFBEB', fg: '#B45309', border: '#FDE68A' },
  accepted: { label: 'Accepted', bg: colors.tint, fg: colors.navy2, border: '#C9CCF2' },
  preparing: { label: 'Preparing', bg: colors.tint, fg: colors.navy2, border: '#C9CCF2' },
  ready: { label: 'Ready', bg: '#ECFEFF', fg: '#0E7490', border: '#A5F3FC' },
  completed: { label: 'Completed', bg: '#ECFDF5', fg: '#047857', border: '#A7F3D0' },
  rejected: { label: 'Rejected', bg: '#FEF2F2', fg: '#B91C1C', border: '#FECACA' },
  expired: { label: 'Rejected', bg: '#FEF2F2', fg: '#B91C1C', border: '#FECACA' },
  cancelled: { label: 'Cancelled', bg: '#F4F4F5', fg: '#52525B', border: '#E4E4E7' },
};
const TABS = [
  { id: 'all', label: 'All Active', statuses: ['placed', 'accepted', 'preparing', 'ready'] },
  { id: 'pending', label: 'Incoming', statuses: ['placed'] },
  { id: 'active', label: 'Kitchen Prep', statuses: ['accepted', 'preparing'] },
  { id: 'ready', label: 'Ready for Pickup', statuses: ['ready'] },
  { id: 'completed', label: 'History', statuses: ['completed', 'rejected', 'expired', 'cancelled'] },
];
const MENU = [
  { group: 'QUICK NAVIGATION', items: [
    { id: 'orders', label: 'Live Orders', icon: 'flash-outline' },
    { id: 'bookings', label: 'Scheduled Orders', icon: 'calendar-outline' },
    { id: 'qr', label: 'Digital QR', icon: 'qr-code-outline', title: 'Digital QR Terminal' },
    { id: 'settings', label: 'Settings', icon: 'settings-outline', title: 'Store & Slot Settings' },
    { id: 'reviews', label: 'Reviews', icon: 'star-outline' },
  ] },
  { group: 'STORE MANAGEMENT', items: [
    { id: 'menu', label: 'Menu & Items', icon: 'restaurant-outline', title: 'Manage Food Menu' },
    { id: 'photos', label: 'Outlet Photos', icon: 'image-outline' },
    { id: 'announcements', label: 'Announcements', icon: 'megaphone-outline' },
    { id: 'wallet', label: 'Wallet & Payouts', icon: 'cash-outline' },
    { id: 'refer', label: 'Refer & Earn', icon: 'sparkles-outline', badge: '₹500' },
    { id: 'coupons', label: 'Coupons', icon: 'pricetag-outline' },
    { id: 'reward', label: 'Reward Card', icon: 'gift-outline' },
    { id: 'guidelines', label: 'Partner Guidelines', icon: 'help-circle-outline' },
  ] },
  { group: 'QLOCKIT TEAM', team: true, items: [{ id: 'team', label: 'Restaurant referrals', icon: 'people-outline', title: 'Restaurant referrals (Qlockit team)' }] },
];
const ALL_ITEMS = MENU.flatMap((g) => g.items);

const mmss = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const when = (t) =>
  new Date(t).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
const clock = (t) => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
const isToday = (t) => new Date(t).toDateString() === new Date().toDateString();

export default function PartnerScreen() {
  const router = useRouter();
  const {
    vendorOrders: orders, vendorStore, vendorLoaded, referrals, vendorAccept, vendorReject, vendorReady, advanceReferral,
    isBackend, user, role, signOut, refreshVendor, refreshCatalog,
  } = useApp();
  const [actionError, setActionError] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [section, setSection] = useState('orders');
  const [menuOpen, setMenuOpen] = useState(false);
  const [tab, setTab] = useState('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    enableNotifications();
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const isAdmin = role === 'admin';
  // Live: the vendor's own restaurant. Demo: the restaurant of the latest order.
  const store = vendorStore ?? (isAdmin ? { restaurant_name: 'Qlockit Team', rating: '—', ratingCount: '0' } : null);
  const incoming = orders.filter((o) => o.status === 'placed');
  const active = orders.filter((o) => TABS[0].statuses.includes(o.status));
  const scheduled = orders.filter((o) => o.slot?.at && TABS[0].statuses.includes(o.status));
  const gmv = orders
    .filter((o) => isToday(o.placedAt) && !['rejected', 'expired', 'cancelled'].includes(o.status))
    .reduce((sum, o) => sum + o.bill.total, 0);

  const list = useMemo(() => {
    const base = section === 'bookings' ? scheduled : orders.filter((o) => TABS.find((t) => t.id === tab).statuses.includes(o.status));
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((o) =>
      [o.token, o.id, o.customerName, o.customerPhone].some((v) => (v ?? '').toLowerCase().includes(q))
    );
  }, [orders, scheduled, section, tab, query]);

  // Order actions: show the backend's message if something fails (e.g. order already expired).
  const guard = (fn) => async (...args) => {
    setActionError('');
    try {
      await fn(...args);
    } catch (e) {
      setActionError(e.message);
    }
  };
  const onAccept = guard(vendorAccept);
  const onReject = guard(vendorReject);
  const onReady = guard(vendorReady);
  const storeChanged = () => {
    refreshVendor();
    refreshCatalog();
  };
  const logOut = async () => {
    setMenuOpen(false);
    await signOut();
    router.replace('/');
  };

  const current = ALL_ITEMS.find((i) => i.id === section);
  const title = section === 'orders' ? 'Live Orders Management' : section === 'bookings' ? 'Scheduled Orders' : current.title ?? current.label;
  const go = (id) => { setSection(id); setMenuOpen(false); };
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (isBackend && (!user || !vendorLoaded || !store)) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: '#FAFAFA' }]}>
        <View style={styles.gate}>
          {!user ? (
            <>
              <Text style={styles.logo}>qlockit</Text>
              <Text style={styles.gateTitle}>Vendor Portal</Text>
              <Text style={[styles.muted, { textAlign: 'center' }]}>Sign in with your restaurant partner account to manage live orders.</Text>
              <Pressable style={[styles.darkBtn, { alignSelf: 'stretch' }]} onPress={() => router.push('/login?next=/partner')}>
                <Text style={styles.darkText}>Sign in</Text>
              </Pressable>
            </>
          ) : !vendorLoaded ? (
            <ActivityIndicator color={colors.navy} />
          ) : (
            <>
              <Text style={{ fontSize: 40 }}>🏪</Text>
              <Text style={styles.gateTitle}>No restaurant linked yet</Text>
              <Text style={[styles.muted, { textAlign: 'center' }]}>
                This account is not linked to a restaurant. Ask the Qlockit team to link your store, then open this page again.
              </Text>
            </>
          )}
          <Pressable style={[styles.outlineBtn, { alignSelf: 'stretch' }]} onPress={leave}>
            <Text style={styles.outlineText}>Back to Storefront</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const Section = SECTIONS[section];
  const teamOnly = isBackend && !vendorStore; // admin without a store of their own
  const menuGroups = MENU.filter((g) => (g.team ? isAdmin : !teamOnly));

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header bar */}
      <View style={styles.header}>
        <Pressable onPress={() => setMenuOpen(true)} hitSlop={10} accessibilityLabel="Open menu">
          <Ionicons name="menu" size={24} color={colors.navy} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
        <Pressable style={[styles.hBtn, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }]} onPress={() => go('wallet')} accessibilityLabel="Wallet & Payouts">
          <Text style={{ color: '#047857', fontFamily: font.black }}>₹</Text>
        </Pressable>
        <Pressable style={[styles.hBtn, { backgroundColor: colors.tint }]} onPress={() => go('guidelines')} accessibilityLabel="Help">
          <Ionicons name="help-circle-outline" size={18} color={colors.navy2} />
        </Pressable>
        <View style={[styles.hBtn, { backgroundColor: '#F4F4F5' }]}>
          <Text style={{ color: colors.navy, fontFamily: font.black }}>{store.restaurant_name.charAt(0)}</Text>
        </View>
        <Pressable style={[styles.hBtn, { backgroundColor: '#FEF2F2', borderColor: '#FECACA' }]} onPress={isBackend ? logOut : leave} accessibilityLabel={isBackend ? 'Log out' : 'Leave vendor dashboard'}>
          <Ionicons name="log-out-outline" size={18} color={colors.closed} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        {actionError ? (
          <Pressable onPress={() => setActionError('')} style={styles.actionError}>
            <Text style={styles.actionErrorText}>{actionError}  ✕</Text>
          </Pressable>
        ) : null}
        {teamOnly && section !== 'team' ? (
          <View style={[styles.panel, styles.empty, { paddingVertical: 40 }]}>
            <Text style={styles.emptyTitle}>Qlockit team account</Text>
            <Text style={styles.muted}>Open “Restaurant referrals” from the menu.</Text>
            <Pressable style={[styles.outlineBtn, { marginTop: 12 }]} onPress={() => setSection('team')}>
              <Text style={styles.outlineText}>Restaurant referrals</Text>
            </Pressable>
          </View>
        ) : section === 'orders' || section === 'bookings' ? (
          <>
            {section === 'orders' ? (
              <>
                {/* Stat cards */}
                <View style={styles.stats}>
                  <StatCard title="LIVE QUEUE" value={active.length} foot={incoming.length ? 'ACTION NEEDED' : 'IN FLOW'} footColor={incoming.length ? colors.warn : '#059669'} icon={<View style={[styles.liveDot, incoming.length && { backgroundColor: '#F59E0B' }]} />} />
                  <StatCard title="SCHEDULED TODAY" value={scheduled.filter((o) => isToday(o.slot.at)).length} foot="Upcoming Slots" icon={<Ionicons name="calendar-outline" size={18} color="#2563EB" />} />
                  <StatCard title="TOTAL VOLUME" value={`₹${gmv.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} foot="Today's GMV" icon={<View style={styles.rupeeIcon}><Text style={{ fontSize: 11, fontFamily: font.black, color: colors.navy }}>₹</Text></View>} />
                  <StatCard title="STORE RATING" value={store.rating} foot={`${store.ratingCount} Reviews`} icon={<Ionicons name="star" size={18} color="#F59E0B" />} />
                </View>

                {/* New order banner */}
                {incoming.length ? (
                  <View style={styles.alert}>
                    <Text style={{ fontSize: 24 }}>🔔</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.alertTitle}>{incoming.length} New Order{incoming.length > 1 ? 's' : ''} Received!</Text>
                      <Text style={styles.alertText}>Please accept the order to start kitchen preparation.</Text>
                    </View>
                    <Pressable style={styles.alertBtn} onPress={() => setTab('pending')}>
                      <Text style={styles.alertBtnText}>View Pending Orders</Text>
                    </Pressable>
                  </View>
                ) : null}
              </>
            ) : null}

            {/* Orders panel */}
            <View style={styles.panel}>
              <View style={styles.panelHead}>
                <Text style={styles.panelTitle}>{section === 'orders' ? 'Live Orders Management' : 'Scheduled Orders'}</Text>
                <Text style={styles.panelSub}>
                  {section === 'orders' ? 'Monitor and manage all active customer tokens and stages' : 'Orders booked for a later pickup slot'}
                </Text>
                <View style={styles.search}>
                  <Ionicons name="search" size={15} color={colors.faint} />
                  <TextInput value={query} onChangeText={setQuery} placeholder="Search token, ID, customer..." placeholderTextColor={colors.faint} style={styles.searchInput} />
                  {query ? <Pressable onPress={() => setQuery('')} hitSlop={8}><Ionicons name="close" size={15} color={colors.faint} /></Pressable> : null}
                </View>
              </View>

              {section === 'orders' ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs} style={styles.tabsWrap}>
                  {TABS.map((t) => {
                    const on = tab === t.id;
                    const n = orders.filter((o) => t.statuses.includes(o.status)).length;
                    return (
                      <Pressable key={t.id} onPress={() => setTab(t.id)} style={[styles.tab, on && styles.tabOn]}>
                        <Text style={[styles.tabText, on && { color: '#fff' }]}>{t.label}</Text>
                        <View style={[styles.tabCount, on && { backgroundColor: '#fff' }]}>
                          <Text style={[styles.tabCountText, on && { color: colors.navy }]}>{n}</Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : null}

              <View style={{ padding: 16, gap: 14 }}>
                {list.length === 0 ? (
                  <View style={styles.empty}>
                    <View style={styles.emptyIcon}><Ionicons name="receipt-outline" size={24} color={colors.faint} /></View>
                    <Text style={styles.emptyTitle}>{query ? 'No matching orders' : 'No orders here yet'}</Text>
                    <Text style={styles.muted}>New orders appear here instantly with an alert sound.</Text>
                  </View>
                ) : null}
                {list.map((o) => (
                  <OrderCard key={o.id} order={o} now={now} onAccept={onAccept} onReject={onReject} onReady={onReady} />
                ))}
              </View>
            </View>
          </>
        ) : section === 'team' ? (
          <View style={styles.panel}>
            <View style={styles.panelHead}>
              <Text style={styles.panelTitle}>Restaurant referrals</Text>
              <Text style={styles.panelSub}>
                {isBackend ? 'Qlockit onboarding team: move a referral to its next stage. Onboarded gives the customer ₹2,000 Qlockit Cash.' : 'Demo tool for the Qlockit onboarding team: move a referral to its next stage.'}
              </Text>
            </View>
            <View style={{ padding: 16, gap: 12 }}>
              {referrals.length === 0 ? <Text style={styles.muted}>No referrals yet.</Text> : null}
              {referrals.map((r) => {
                const next = REFERRAL_STEPS[REFERRAL_STEPS.indexOf(r.status) + 1];
                return (
                  <View key={r.id} style={styles.card}>
                    <Text style={styles.token}>{r.restaurantName}</Text>
                    <Text style={styles.muted}>{r.location} · referred by {r.yourName} · {REFERRAL_LABEL[r.status]}</Text>
                    {next ? (
                      <Pressable style={[styles.outlineBtn, { marginTop: 10, alignSelf: 'flex-start' }]} onPress={guard(advanceReferral).bind(null, r.id)}>
                        <Text style={styles.outlineText}>Move to: {REFERRAL_LABEL[next]}</Text>
                      </Pressable>
                    ) : (
                      <Text style={styles.muted}>Reward paid: {rupees(r.reward)}</Text>
                    )}
                  </View>
                );
              })}
            </View>
          </View>
        ) : section === 'guidelines' ? (
          <GuidelinesSection onDone={() => setSection('orders')} />
        ) : Section && (isBackend || WORKS_IN_DEMO.includes(section)) ? (
          <Section store={vendorStore} orders={orders} onChanged={storeChanged} />
        ) : (
          <View style={[styles.panel, styles.empty, { paddingVertical: 48 }]}>
            <View style={styles.emptyIcon}><Ionicons name={current.icon} size={24} color={colors.faint} /></View>
            <Text style={styles.emptyTitle}>{current.title ?? current.label}</Text>
            <Text style={[styles.muted, { textAlign: 'center', paddingHorizontal: 24 }]}>
              Demo mode: connect the app to the Qlockit backend (Supabase) to use this section. See BACKEND_SETUP.md.
            </Text>
            <Pressable style={[styles.outlineBtn, { marginTop: 14 }]} onPress={() => setSection('orders')}>
              <Text style={styles.outlineText}>Back to Live Orders</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>

      {/* Side menu */}
      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <SafeAreaView style={styles.drawer} edges={['top', 'bottom']}>
            <View style={styles.drawerHead}>
              <Text style={styles.logo}>qlockit</Text>
              <Pressable onPress={() => setMenuOpen(false)} hitSlop={10} accessibilityLabel="Close menu">
                <Ionicons name="close" size={22} color={colors.muted} />
              </Pressable>
            </View>
            <View style={styles.storeBox}>
              <View style={styles.storeIcon}><Ionicons name="restaurant" size={16} color="#EA580C" /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.storeName} numberOfLines={1}>{store.restaurant_name.toUpperCase()}</Text>
                <Text style={styles.storeLive}>● LIVE TERMINAL</Text>
              </View>
            </View>
            <ScrollView contentContainerStyle={{ paddingBottom: 12 }}>
              {menuGroups.map((g) => (
                <View key={g.group}>
                  <Text style={styles.group}>{g.group}</Text>
                  {g.items.map((it) => {
                    const on = section === it.id;
                    const quick = g.group === 'QUICK NAVIGATION';
                    return (
                      <Pressable key={it.id} onPress={() => go(it.id)} style={[styles.navItem, on && styles.navOn]}>
                        <Ionicons name={it.icon} size={18} color={on ? '#fff' : colors.muted} />
                        <Text style={[quick ? styles.navText : styles.navTextSmall, on && { color: '#fff' }]}>{it.label}</Text>
                        {it.badge ? <View style={styles.navBadge}><Text style={styles.navBadgeText}>{it.badge}</Text></View> : null}
                        <View style={{ flex: 1 }} />
                        {it.id === 'orders' && active.length ? (
                          <View style={[styles.navCount, on && { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
                            <Text style={[styles.navCountText, on && { color: '#fff' }]}>{active.length}</Text>
                          </View>
                        ) : null}
                        {!quick ? <Ionicons name="arrow-forward" size={14} color={colors.faint} /> : null}
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </ScrollView>
            <View style={styles.drawerFoot}>
              <Pressable style={styles.footRow} onPress={() => { setMenuOpen(false); leave(); }}>
                <Ionicons name="arrow-back" size={16} color={colors.navy} />
                <Text style={styles.footText}>Back to Storefront</Text>
              </Pressable>
              <Pressable style={styles.footRow} onPress={isBackend ? logOut : () => { setMenuOpen(false); router.replace('/'); }}>
                <Ionicons name="log-out-outline" size={16} color={colors.closed} />
                <Text style={[styles.footText, { color: colors.closed }]}>Log Out</Text>
              </Pressable>
            </View>
          </SafeAreaView>
          <Pressable style={styles.scrim} onPress={() => setMenuOpen(false)} accessibilityLabel="Close menu" />
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function StatCard({ title, value, foot, footColor, icon }) {
  return (
    <View style={styles.stat}>
      <View style={styles.rowBetween}>
        <Text style={styles.statTitle}>{title}</Text>
        {icon}
      </View>
      <View style={[styles.rowBetween, { alignItems: 'flex-end', marginTop: 10 }]}>
        <Text style={styles.statValue}>{value}</Text>
        <Text style={[styles.statFoot, footColor && { color: footColor, fontFamily: font.black }]}>{foot}</Text>
      </View>
    </View>
  );
}

function OrderCard({ order: o, now, onAccept, onReject, onReady }) {
  const [prep, setPrep] = useState(15);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState(null);
  const [note, setNote] = useState('');
  const [verify, setVerify] = useState('');
  const badge = BADGE[o.status];
  const r = getRestaurant(o.restaurantId);
  const arriving = o.slot?.at ?? o.placedAt + (r?.prepMins ?? 15) * 60000;
  const readyBy = o.acceptedAt && o.prepMinutes ? o.acceptedAt + o.prepMinutes * 60000 : null;
  const left = o.placedAt + ACCEPT_TIMEOUT_MS - now;
  const ended = ['completed', 'rejected', 'expired', 'cancelled'].includes(o.status);
  const reasonOk = reason && (reason !== 'other' || note.trim());
  const verified = verify.trim().toUpperCase() === o.token.toUpperCase();

  return (
    <View style={styles.card}>
      <View style={styles.badges}>
        <Text style={styles.token}>{o.token}</Text>
        <View style={[styles.badge, { backgroundColor: badge.bg, borderColor: badge.border }]}>
          <Text style={[styles.badgeText, { color: badge.fg }]}>{badge.label}</Text>
        </View>
        <View style={[styles.badge, { backgroundColor: '#F4F4F5', borderColor: '#F4F4F5' }]}>
          <Text style={[styles.badgeText, { color: '#3F3F46' }]}>Takeaway</Text>
        </View>
      </View>
      <Text style={styles.customer}>{o.customerName ?? 'Customer'}{o.customerPhone ? ` · ${o.customerPhone}` : ''}</Text>
      <Text style={styles.arriving}>Arriving {when(arriving)}</Text>
      {readyBy && !ended ? <Text style={styles.readyBy}>Ready by {clock(readyBy)} ({o.prepMinutes} min prep)</Text> : null}

      <View style={{ marginTop: 14, gap: 6 }}>
        {o.lines.map((l) => (
          <View key={l.key}>
            <View style={styles.rowBetween}>
              <Text style={styles.item}><Text style={{ fontFamily: font.black }}>{l.qty} ×</Text> {l.name.toUpperCase()}</Text>
              <Text style={styles.itemPrice}>{rupees(l.unitPrice * l.qty)}</Text>
            </View>
            {l.choices.length ? <Text style={styles.muted}>{l.choices.map((c) => c.name).join(', ')}</Text> : null}
          </View>
        ))}
        {o.note ? <Text style={styles.note}>📝 {o.note}</Text> : null}
      </View>

      <View style={styles.sumBox}>
        <SumRow label="Original amount" value={rupees(o.bill.itemTotal)} />
        {o.bill.discount > 0 ? <SumRow label={`Coupon (${o.couponCode ?? ''})`} value={`−${rupees(o.bill.discount)}`} /> : null}
        <SumRow label="Platform fee" value={rupees(platformFeeOf(o.bill))} />
        <SumRow label="Final amount" value={rupees(o.bill.total)} strong />
        <SumRow label="Paid online" value={rupees(o.bill.total)} />
      </View>

      {o.rejectReason ? (
        <Text style={styles.reasonLine}><Text style={{ fontFamily: font.bold, color: colors.navy }}>Reason: </Text>{o.rejectReason}{o.rejectNote ? ` · ${o.rejectNote}` : ''}</Text>
      ) : null}
      {o.status === 'cancelled' ? <Text style={styles.reasonLine}><Text style={{ fontFamily: font.bold, color: colors.navy }}>Reason: </Text>Cancelled by the customer</Text> : null}
      {o.refund ? (
        <Text style={styles.reasonLine}>
          <Text style={{ fontFamily: font.bold, color: colors.navy }}>Returned {rupees((o.refund.cash ?? 0) + (o.refund.wallet ?? 0) + (o.refund.source ?? 0))}: </Text>
          {o.refund.source > 0 ? 'Refund initiated · usually 5–7 working days' : 'Refunded'}
        </Text>
      ) : null}

      {/* Incoming: prep time + Reject / Accept Order */}
      {o.status === 'placed' && !rejecting ? (
        <View style={styles.actionBox}>
          <Text style={[styles.countdown, left < 120000 && { color: '#DC2626' }]}>Auto-rejects in {mmss(left)} if not accepted</Text>
          <Text style={styles.label}>Preparation time</Text>
          <View style={styles.chips}>
            {PREP_TIMES.map((m) => (
              <Pressable key={m} onPress={() => setPrep(m)} style={[styles.chip, prep === m && styles.chipOn]}>
                <Text style={[styles.chipText, prep === m && { color: '#fff' }]}>{m} min</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.btnRow}>
            <Pressable style={[styles.outlineBtn, { flex: 1, borderColor: '#FECACA' }]} onPress={() => setRejecting(true)}>
              <Text style={[styles.outlineText, { color: '#DC2626' }]}>Reject</Text>
            </Pressable>
            <Pressable style={[styles.darkBtn, { flex: 1 }]} onPress={() => onAccept(o.id, prep)}>
              <Text style={styles.darkText}>Accept Order</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Reject with reason */}
      {o.status === 'placed' && rejecting ? (
        <View style={[styles.actionBox, { borderColor: '#FECACA' }]}>
          <Text style={styles.label}>Reason</Text>
          {REJECT_REASONS.map((rr) => (
            <Pressable key={rr.id} style={styles.radioRow} onPress={() => setReason(rr.id)}>
              <View style={[styles.radio, reason === rr.id && styles.radioOn]} />
              <Text style={styles.radioText}>{rr.label}</Text>
            </Pressable>
          ))}
          <TextInput
            value={note}
            onChangeText={setNote}
            maxLength={200}
            placeholder={reason === 'other' ? 'Tell the customer why (required)' : 'Note for the customer (optional)'}
            placeholderTextColor={colors.faint}
            style={styles.input}
          />
          <Text style={styles.muted}>Everything the customer paid for this order (<Text style={{ fontFamily: font.bold }}>{rupees(o.bill.total)}</Text>) is returned automatically.</Text>
          <View style={styles.btnRow}>
            <Pressable style={[styles.outlineBtn, { flex: 1 }]} onPress={() => setRejecting(false)}>
              <Text style={styles.outlineText}>Go back</Text>
            </Pressable>
            <Pressable
              style={[styles.darkBtn, { flex: 1, backgroundColor: '#DC2626' }, !reasonOk && { opacity: 0.4 }]}
              disabled={!reasonOk}
              onPress={() => onReject(o.id, REJECT_REASONS.find((x) => x.id === reason).label, note.trim())}
            >
              <Text style={[styles.darkText, { color: '#fff' }]}>Reject & refund</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {o.status === 'accepted' ? <Text style={styles.autoNote}>Order accepted · preparation starts automatically…</Text> : null}

      {/* Kitchen: Mark as Ready */}
      {o.status === 'preparing' ? (
        <Pressable style={[styles.darkBtn, { marginTop: 14 }]} onPress={() => onReady(o.id)}>
          <Text style={styles.darkText}>Mark as Ready</Text>
        </Pressable>
      ) : null}

      {/* Ready: customer completes from their order page */}
      {o.status === 'ready' ? (
        <>
          <View style={styles.readyBox}>
            <Text style={styles.readyTitle}>🍳  Food is Ready for Pickup</Text>
            <Text style={styles.readyText}>
              Customer will collect food and tap <Text style={{ fontFamily: font.bold }}>Mark as Completed</Text> on their order page (automatically updates your dashboard).
            </Text>
          </View>
          <View style={styles.actionBox}>
            <Text style={styles.label}>VERIFY ORDER ID WITH THE CUSTOMER</Text>
            <TextInput value={verify} onChangeText={setVerify} autoCapitalize="characters" placeholder={`E.G. ${o.token}`} placeholderTextColor={colors.faint} style={styles.input} />
            {verify.trim() ? (
              <Text style={[styles.verify, { color: verified ? '#059669' : '#DC2626' }]}>
                {verified ? '✓ Order ID matches. Hand over the food.' : 'Order ID does not match this order.'}
              </Text>
            ) : null}
          </View>
        </>
      ) : null}
    </View>
  );
}

function SumRow({ label, value, strong }) {
  return (
    <View style={styles.sumRow}>
      <Text style={[styles.sumLabel, strong && styles.sumStrong]}>{label}</Text>
      <Text style={[styles.sumValue, strong && styles.sumStrong]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  gate: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12, width: '100%', maxWidth: 420, alignSelf: 'center' },
  gateTitle: { fontSize: 22, fontFamily: font.display, color: colors.navy },
  actionError: { backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', borderRadius: 14, padding: 12 },
  actionErrorText: { fontSize: 13, fontFamily: font.semibold, color: '#B91C1C' },
  safe: { flex: 1, backgroundColor: '#fff' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E4E4E7' },
  headerTitle: { flex: 1, marginLeft: 8, fontSize: 16, fontFamily: font.display, color: colors.navy },
  hBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent' },
  page: { padding: 16, paddingBottom: 48, gap: 14, backgroundColor: '#FAFAFA', flexGrow: 1, width: '100%', maxWidth: 900, alignSelf: 'center' },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  stat: { flexGrow: 1, flexBasis: 260, backgroundColor: '#fff', borderRadius: 24, borderWidth: 1, borderColor: '#E4E4E7', padding: 20 },
  statTitle: { fontSize: 12, fontFamily: font.black, letterSpacing: 1, color: '#71717A' },
  statValue: { fontSize: 28, fontFamily: font.display, color: colors.navy },
  statFoot: { fontSize: 11, fontFamily: font.medium, color: '#A1A1AA' },
  liveDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#34D399' },
  rupeeIcon: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: '#E4E4E7', alignItems: 'center', justifyContent: 'center' },
  alert: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A', borderRadius: 20, padding: 16 },
  alertTitle: { fontSize: 14, fontFamily: font.black, color: '#451A03' },
  alertText: { marginTop: 2, fontSize: 12, fontFamily: font.medium, color: '#92400E' },
  alertBtn: { backgroundColor: '#F59E0B', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  alertBtnText: { fontSize: 12, fontFamily: font.black, color: '#fff' },
  panel: { backgroundColor: '#fff', borderRadius: 24, borderWidth: 1, borderColor: '#E4E4E7', overflow: 'hidden' },
  panelHead: { padding: 20, gap: 4 },
  panelTitle: { fontSize: 20, fontFamily: font.display, color: colors.navy },
  panelSub: { fontSize: 13, fontFamily: font.regular, color: '#71717A' },
  search: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FAFAFA', borderWidth: 1, borderColor: '#E4E4E7', borderRadius: 999, paddingHorizontal: 14, height: 40, maxWidth: 320 },
  searchInput: { flex: 1, fontSize: 13, fontFamily: font.regular, color: colors.text },
  tabsWrap: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#E4E4E7' },
  tabs: { gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: '#E4E4E7', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#fff' },
  tabOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  tabText: { fontSize: 13, fontFamily: font.semibold, color: '#3F3F46' },
  tabCount: { minWidth: 20, paddingHorizontal: 6, height: 20, borderRadius: 10, backgroundColor: '#F4F4F5', alignItems: 'center', justifyContent: 'center' },
  tabCountText: { fontSize: 11, fontFamily: font.black, color: '#52525B' },
  empty: { alignItems: 'center', paddingVertical: 32, gap: 6 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#F4F4F5', alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 16, fontFamily: font.displayBold, color: colors.navy },
  card: { borderWidth: 1, borderColor: '#E4E4E7', borderRadius: 24, padding: 18, backgroundColor: '#fff' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  badges: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  token: { fontSize: 18, fontFamily: font.display, color: colors.navy },
  badge: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 12, fontFamily: font.bold },
  customer: { marginTop: 8, fontSize: 14, fontFamily: font.regular, color: '#71717A' },
  arriving: { marginTop: 4, fontSize: 15, fontFamily: font.bold, color: colors.navy },
  readyBy: { marginTop: 2, fontSize: 12, fontFamily: font.regular, color: '#71717A' },
  item: { flex: 1, fontSize: 14, fontFamily: font.medium, color: colors.navy },
  itemPrice: { fontSize: 14, fontFamily: font.regular, color: '#71717A' },
  note: { fontSize: 13, fontFamily: font.semibold, color: colors.warn, backgroundColor: colors.warnBg, borderRadius: 10, padding: 8 },
  sumBox: { marginTop: 14, backgroundColor: '#FAFAFA', borderRadius: 14, padding: 12, gap: 4 },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between' },
  sumLabel: { fontSize: 13, fontFamily: font.regular, color: '#71717A' },
  sumValue: { fontSize: 13, fontFamily: font.regular, color: '#71717A' },
  sumStrong: { fontFamily: font.black, color: colors.navy },
  reasonLine: { marginTop: 10, fontSize: 13, fontFamily: font.regular, color: '#52525B' },
  actionBox: { marginTop: 14, borderWidth: 1, borderColor: '#E4E4E7', borderRadius: 14, padding: 12, gap: 10 },
  countdown: { fontSize: 13, fontFamily: font.bold, color: colors.warn },
  label: { fontSize: 11, fontFamily: font.black, letterSpacing: 0.8, color: '#71717A' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#E4E4E7', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: '#fff' },
  chipOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  chipText: { fontSize: 12, fontFamily: font.bold, color: '#3F3F46' },
  btnRow: { flexDirection: 'row', gap: 10 },
  darkBtn: { backgroundColor: colors.navy, borderRadius: 999, paddingVertical: 13, alignItems: 'center' },
  darkText: { color: '#fff', fontSize: 14, fontFamily: font.black },
  outlineBtn: { borderWidth: 1, borderColor: '#E4E4E7', borderRadius: 999, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center', backgroundColor: '#fff' },
  outlineText: { fontSize: 14, fontFamily: font.bold, color: colors.navy },
  radioRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: '#D4D4D8' },
  radioOn: { borderColor: colors.navy, borderWidth: 6 },
  radioText: { fontSize: 14, fontFamily: font.medium, color: colors.navy },
  input: { borderWidth: 1, borderColor: '#E4E4E7', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontFamily: font.regular, color: colors.navy },
  autoNote: { marginTop: 14, fontSize: 13, fontFamily: font.semibold, color: colors.navy2, backgroundColor: colors.tint, borderRadius: 12, padding: 10 },
  readyBox: { marginTop: 14, backgroundColor: '#ECFEFF', borderWidth: 1, borderColor: '#A5F3FC', borderRadius: 16, padding: 14, gap: 6 },
  readyTitle: { fontSize: 14, fontFamily: font.black, color: '#164E63' },
  readyText: { fontSize: 13, lineHeight: 19, fontFamily: font.regular, color: '#155E75' },
  verify: { fontSize: 13, fontFamily: font.bold },
  muted: { fontSize: 13, fontFamily: font.regular, color: '#71717A' },
  scrim: { flex: 1, backgroundColor: 'rgba(16,20,63,0.45)' },
  drawer: { width: 290, backgroundColor: '#fff' },
  drawerHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#F4F4F5' },
  logo: { fontSize: 24, fontFamily: font.display, color: colors.navy },
  storeBox: { margin: 14, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FAFAFA', borderWidth: 1, borderColor: '#E4E4E7', borderRadius: 16, padding: 12 },
  storeIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E4E4E7', alignItems: 'center', justifyContent: 'center' },
  storeName: { fontSize: 13, fontFamily: font.black, color: colors.navy },
  storeLive: { marginTop: 2, fontSize: 10, fontFamily: font.black, letterSpacing: 0.8, color: '#10B981' },
  group: { marginTop: 14, marginBottom: 6, paddingHorizontal: 22, fontSize: 11, fontFamily: font.black, letterSpacing: 1, color: '#A1A1AA' },
  navItem: { marginHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14 },
  navOn: { backgroundColor: colors.navy },
  navText: { fontSize: 15, fontFamily: font.bold, color: '#3F3F46' },
  navTextSmall: { fontSize: 14, fontFamily: font.semibold, color: '#3F3F46' },
  navBadge: { backgroundColor: colors.lime, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 1 },
  navBadgeText: { fontSize: 10, fontFamily: font.black, color: colors.navy },
  navCount: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: '#F4F4F5', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  navCountText: { fontSize: 11, fontFamily: font.black, color: colors.navy },
  drawerFoot: { borderTopWidth: 1, borderTopColor: '#F4F4F5', padding: 14, gap: 4 },
  footRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8, paddingVertical: 10 },
  footText: { fontSize: 14, fontFamily: font.semibold, color: colors.navy },
});
