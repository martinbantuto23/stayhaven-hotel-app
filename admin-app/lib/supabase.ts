import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const isSupabaseConfigured =
  /^https?:\/\/[^\s]+$/.test(supabaseUrl.trim()) &&
  !supabaseUrl.includes('your-project-ref') &&
  Boolean(supabaseAnonKey.trim()) &&
  !supabaseAnonKey.includes('your-public-anon-key') &&
  !supabaseAnonKey.includes('your-anon-key');

if (!isSupabaseConfigured) {
  console.warn(
    '[StayHaven] Create .env beside package.json with EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY, then restart Expo.'
  );
}

// Guard storage for SSR / static web builds where window is unavailable
const isBrowser = typeof window !== 'undefined';

// Imported auth modules must still load so the layout can render setup guidance.
// The fallback is never queried: RootLayout mounts AuthProvider only when configured.
export const supabase = createClient(
  isSupabaseConfigured ? supabaseUrl : 'https://placeholder.supabase.co',
  isSupabaseConfigured ? supabaseAnonKey : 'not-configured', {
  auth: {
    storage: Platform.OS === 'web' ? (isBrowser ? window.localStorage : undefined) : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web',
  },
});

// Pause/resume token refresh when mobile app goes to background
if (Platform.OS !== 'web' && isSupabaseConfigured) {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
