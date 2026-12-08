// QLOCKIT brand system. ORDER AHEAD. SKIP THE QUEUE.
// Spice palette: muted charcoal surfaces, mustard highlights on dark, chili red for links
// and active states, warm cream background. Key names are kept from the old navy/lime
// theme so every screen picks up the new colours without code changes.
export const colors = {
  navy: '#2B2725', // muted charcoal: primary dark surface
  navy2: '#3D3734', // lighter charcoal
  lime: '#D9A23A', // toasted mustard: highlight on dark surfaces
  primary: '#C8312A', // chili red: links, active chips, highlights on light surfaces
  primaryDark: '#2B2725',
  ink: '#2B2725', // main call-to-action buttons (charcoal with mustard text)
  text: '#221E1C',
  muted: '#6E635C',
  faint: '#9A8F86',
  border: '#E6DACB',
  background: '#F6EFE4', // warm cream
  card: '#FFFAF2',
  tint: '#F3E7D6', // soft cream tint for chips and info boxes
  limeTint: '#F6E3BC', // mustard tint
  paprika: '#E0662F', // promotional accents
  open: '#4E7A3A',
  closed: '#C8312A',
  warn: '#B45309',
  warnBg: '#FFF4DB',
  offer: '#C8312A',
  offerBg: '#FBE6DF',
  veg: '#2E7D32',
  nonVeg: '#C62828',
  star: '#D9A23A',
};

// Outfit for everything: medium weights for headings, regular for text.
// Names match the keys loaded with useFonts in src/app/_layout.js.
export const font = {
  display: 'Outfit_600SemiBold',
  displayBold: 'Outfit_600SemiBold',
  displaySemi: 'Outfit_500Medium',
  regular: 'Outfit_400Regular',
  medium: 'Outfit_500Medium',
  semibold: 'Outfit_600SemiBold',
  bold: 'Outfit_700Bold',
  black: 'Outfit_700Bold',
};

export const shadow = {
  shadowColor: '#2B2725',
  shadowOpacity: 0.07,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
};

export const radius = { sm: 10, md: 14, lg: 20, xl: 28 };

// Wide screens (tablet / desktop web): keep content at a readable width.
export const MAX_CONTENT_WIDTH = 760;

export function rupees(n) {
  const v = Math.round(n * 100) / 100;
  return `₹${Number.isInteger(v) ? v : v.toFixed(2)}`;
}
