import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { DEMO, DEMO_KEY, DEMO_URL, demoFetch, demoStorage, startDemo } from './demo';

const url = DEMO ? DEMO_URL : process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = DEMO ? DEMO_KEY : process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !key) {
  throw new Error('Missing Supabase config. Copy apps/clinic/.env.example to .env.local and fill it in.');
}

// The demo build signs itself in and answers every request from sample data in the browser.
if (DEMO) startDemo();

export const supabase = createClient(url, key, {
  auth: {
    storage: DEMO ? demoStorage : AsyncStorage,
    autoRefreshToken: !DEMO,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web' && !DEMO,
  },
  ...(DEMO && { global: { fetch: demoFetch } }),
});

// Keep the session fresh only while the app is in the foreground (Supabase's recommended setup).
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void supabase.auth.startAutoRefresh();
    else void supabase.auth.stopAutoRefresh();
  });
}

/** Calls a database function and throws its error message, so screens can show it. */
export async function rpc<T = void>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

/** Throws the error of a Supabase query, if any, and returns its data. */
export async function must<T>(q: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data;
}
