// QLOCKIT brand system. ORDER AHEAD. SKIP THE WAIT.
// Tomato red for the brand and main actions, white surfaces, saffron for the one highlight,
// warm dark brown for text. No blue; green only for veg marks and "Open now".
// The key names (navy, lime, ink) are kept so every screen picks up the new colours.
export const colors = {
  navy: '#D93A25', // tomato red: brand surfaces, headers, main buttons (white text)
  navy2: '#B92E1C', // deeper tomato
  lime: '#F5B43C', // saffron: highlight backgrounds (dark text on it)
  onBrand: '#FFFFFF', // text and icons on tomato
  primary: '#B92E1C', // links, active chips, highlights on light surfaces
  primaryDark: '#D93A25',
  ink: '#D93A25', // main call-to-action buttons (tomato with white text)
  text: '#2B1D1A',
  muted: '#7A6560',
  faint: '#8F7A74',
  border: '#F2DED7',
  background: '#FFF8F5',
  card: '#FFFFFF',
  tint: '#FFEDE7', // blush: chips and info boxes
  limeTint: '#FFF1D6',
  open: '#12A150',
  closed: '#B3261E',
  warn: '#B45309',
  warnBg: '#FFF4DB',
  offer: '#B92E1C',
  offerBg: '#FFEDE7',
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
  shadowColor: '#2B1D1A',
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
