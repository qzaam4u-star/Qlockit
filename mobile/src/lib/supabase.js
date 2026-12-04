import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// Qlockit backend (Supabase). The two values come from .env.local:
//   EXPO_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
//   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable / anon key>
// Both are safe to ship in the app (row level security protects the data).
// Without them the app runs in DEMO mode with the local sample data.

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const isBackend = Boolean(url && key);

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
