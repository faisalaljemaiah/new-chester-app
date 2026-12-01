import type { ConfigContext, ExpoConfig } from 'expo/config';

// Set EXPO_BASE_URL when the web build is served from a sub-path (e.g. GitHub Pages at /new-chester-app).
// The demo build loads every screen up front, so it can be packed into one self-contained page.
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  plugins: (config.plugins ?? []).map((p) =>
    p === 'expo-router' && process.env.EXPO_PUBLIC_DEMO === '1' ? ['expo-router', { asyncRoutes: false }] : p,
  ),
  experiments: { ...config.experiments, baseUrl: process.env.EXPO_BASE_URL || undefined },
});
