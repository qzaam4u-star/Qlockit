import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// Qlockit backend (Supabase). The two values come from .env.local:
//   EXPO_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
//   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable / anon key>
// Both are safe to ship in the app (row level security protects the data).
// Without them the app runs in DEMO mode with the local sample data.

const url = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim();
const key = (process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();

// A mistyped value (an example left in, spaces, symbols such as "→") would make every request
// fail, and Android can even close the app over a bad header. Such values mean DEMO mode instead.
function looksValid(u, k) {
  if (!/^https:\/\/[A-Za-z0-9.-]+(:\d+)?\/?$/.test(u) || /YOUR|EXAMPLE/i.test(u)) return false;
  return k.length >= 20 && /^[\x21-\x7E]+$/.test(k) && !/YOUR|EXAMPLE/i.test(k);
}

export const isBackend = Boolean(url && key) && looksValid(url, key);
if (url && key && !isBackend) {
  console.warn('Supabase URL or key looks wrong (example text or symbols?): running in demo mode.');
}

export const supabase = isBackend
  ? createClient(url, key, {
      auth: {
        // On web supabase-js uses localStorage by itself.
        ...(Platform.OS === 'web' ? {} : { storage: AsyncStorage }),
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

// Refresh the login only while the app is on screen.
if (supabase && Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

// Public web address of the hosted app (Cloudflare Pages), used for the menu QR link.
export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL ?? '').replace(/\/$/, '');

// Turn a Supabase error into a short message for the screen.
export function errorText(error) {
  if (!error) return '';
  const msg = error.message ?? String(error);
  return msg.replace(/^.*?ERROR:\s*/, '');
}
