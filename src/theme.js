// Qlockit brand colours, taken from qlockit.in: black buttons, neon-lime accent,
// purple highlights on a soft lavender background.
export const colors = {
  primary: '#6D28D9', // purple: links, active chips, highlights
  primaryDark: '#4C1D95',
  ink: '#111111', // main call-to-action buttons
  lime: '#D4FF00', // accent on dark surfaces
  text: '#18181B',
  muted: '#6B6B76',
  border: '#E7E3F5',
  background: '#F7F5FF',
  card: '#FFFFFF',
  open: '#16A34A',
  closed: '#DC2626',
  offer: '#6D28D9',
  offerBg: '#EDE7FE',
  veg: '#16A34A',
  nonVeg: '#B91C1C',
  star: '#16A34A',
};

export const shadow = {
  shadowColor: '#2E1065',
  shadowOpacity: 0.08,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 3 },
  elevation: 2,
};

export function rupees(n) {
  const v = Math.round(n * 100) / 100;
  return `₹${Number.isInteger(v) ? v : v.toFixed(2)}`;
}
