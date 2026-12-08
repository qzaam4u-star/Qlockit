// QLOCKIT brand system. ORDER AHEAD. SKIP THE WAIT.
// Deep navy surfaces, lime for the one main action on a screen, off-white background.
export const colors = {
  navy: '#10143F', // primary brand colour
  navy2: '#1B2166', // secondary brand colour
  lime: '#D4FF2A', // highlight / action
  primary: '#1B2166', // links, active chips, highlights on light surfaces
  primaryDark: '#10143F',
  ink: '#10143F', // main call-to-action buttons (navy with lime text)
  text: '#10143F',
  muted: '#5F6388',
  faint: '#8A8DAA',
  border: '#E2E4F3',
  background: '#F4F5FF',
  card: '#FFFFFF',
  tint: '#ECEEFF', // soft navy tint for chips and info boxes
  limeTint: '#F3FFC9',
  open: '#12A150',
  closed: '#E5484D',
  warn: '#B45309',
  warnBg: '#FFF4DB',
  offer: '#1B2166',
  offerBg: '#ECEEFF',
  veg: '#12A150',
  nonVeg: '#C62828',
  star: '#12A150',
};

// Map screens (Nearby, Explore) follow the Qlockit APK: black pins and buttons with
// lime, lime for the selected outlet, grey for closed. Google blue only for the route line.
export const mapColors = {
  ink: '#000000',
  lime: '#D4FF00',
  closed: '#9AA0A8',
  route: '#1A73E8',
  routeCasing: '#1557B0',
  routeAlt: '#A8B3C4',
  surface: '#FFFFFF',
  chip: '#F1F2F4',
  ready: '#0B7A46',
  readyBg: '#E3F6EC',
  wait: '#A15C00',
  waitBg: '#FFF1DC',
  later: '#5F6388',
  laterBg: '#F1F2F4',
};

// Bricolage Grotesque for headings and numbers, DM Sans for everything else.
// Names match the keys loaded with useFonts in src/app/_layout.js.
export const font = {
  display: 'BricolageGrotesque_800ExtraBold',
  displayBold: 'BricolageGrotesque_700Bold',
  displaySemi: 'BricolageGrotesque_600SemiBold',
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  semibold: 'DMSans_600SemiBold',
  bold: 'DMSans_700Bold',
  black: 'DMSans_800ExtraBold',
};

export const shadow = {
  shadowColor: '#10143F',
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
