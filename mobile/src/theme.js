// QLOCKIT brand system. ORDER AHEAD. SKIP THE WAIT.
// Colours from the Qlockit logo (owner, December 2026): warm cream pages, sunshine yellow for the
// highlight, sage and blush from the logo's sparks for soft tints, and black only for text and main
// buttons (with white text). Matches the website. No blue; green only for veg marks and "Open now".
// The key names (navy, lime, ink) are kept so every screen picks up the new colours.
export const colors = {
  navy: '#111111', // black: main buttons, active chips, brand panels (white text)
  navy2: '#2A2A28', // soft black for panels inside black panels
  lime: '#F7C948', // sunshine yellow: highlight backgrounds (dark text on it)
  onBrand: '#FFFFFF', // text and icons on black
  primary: '#111111', // links, active chips, highlights on light surfaces
  primaryDark: '#000000',
  ink: '#111111', // main call-to-action buttons (black with white text)
  text: '#1A1A1A',
  muted: '#5F5F5A',
  faint: '#8A8A83',
  border: '#EDE8DC',
  background: '#FFFBF2', // cream
  card: '#FFFFFF',
  tint: '#F9D6D4', // blush: chips and info boxes
  sage: '#D3E8CF', // sage: soft green tint from the logo
  limeTint: '#FFF4D1',
  open: '#12A150',
  closed: '#B3261E',
  warn: '#B45309',
  warnBg: '#FFF4DB',
  offer: '#111111',
  offerBg: '#F9D6D4',
  veg: '#12A150',
  nonVeg: '#B3261E',
  star: '#12A150',
};

// Urbanist everywhere (the prsnn.in look): semibold/bold for headings, regular for text.
// Names match the keys loaded with useFonts in src/app/_layout.js.
export const font = {
  display: 'Urbanist_700Bold',
  displayBold: 'Urbanist_700Bold',
  displaySemi: 'Urbanist_600SemiBold',
  regular: 'Urbanist_400Regular',
  medium: 'Urbanist_500Medium',
  semibold: 'Urbanist_600SemiBold',
  bold: 'Urbanist_700Bold',
  black: 'Urbanist_800ExtraBold',
};

export const shadow = {
  shadowColor: '#1A1A1A',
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
