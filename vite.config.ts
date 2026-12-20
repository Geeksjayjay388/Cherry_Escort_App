import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';
import {paymentApiPlugin} from './src/server/paymentApiPlugin';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), '');
  const resolvedSupabaseUrl = (
    env.VITE_SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    env.SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ''
  ).trim();
  const resolvedSupabaseAnonKey = (
    env.VITE_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  const resolvedGoogleMapsKey = (
    env.VITE_GOOGLE_MAPS_API_KEY ||
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    env.GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    ''
  ).trim();

  return {
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(resolvedSupabaseUrl),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(resolvedSupabaseAnonKey),
      'import.meta.env.VITE_GOOGLE_MAPS_API_KEY': JSON.stringify(resolvedGoogleMapsKey),
    },
    plugins: [
      react(),
      tailwindcss(),
      paymentApiPlugin({
        baseUrl: env.GIFTED_API_BASE_URL || process.env.GIFTED_API_BASE_URL,
        apiKey: env.GIFTED_API_KEY || process.env.GIFTED_API_KEY,
        webhookSecret: env.GIFTED_WEBHOOK_SECRET || process.env.GIFTED_WEBHOOK_SECRET,
        stkPushPath: env.GIFTED_STK_PUSH_PATH || process.env.GIFTED_STK_PUSH_PATH,
        queryPath: env.GIFTED_QUERY_PATH || process.env.GIFTED_QUERY_PATH,
        payoutPath: env.GIFTED_PAYOUT_PATH || process.env.GIFTED_PAYOUT_PATH,
        refundPath: env.GIFTED_REFUND_PATH || process.env.GIFTED_REFUND_PATH,
        supabaseUrl: resolvedSupabaseUrl,
        supabaseAnonKey: resolvedSupabaseAnonKey,
        supabaseServiceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY,
      }),
      VitePWA({
        registerType: 'prompt',
        includeAssets: [
          'icon.svg',
          'PWA-icon.png',
        ],
        manifest: {
          id: '/',
          name: 'cherry — Kenya Companionship',
          short_name: 'cherry',
          description:
            'Discreet 18+ companionship marketplace across Kenya with verified profiles, nearby swipe matching, and private chat.',
          theme_color: '#C13F69',
          background_color: '#191316',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/PWA-icon.png',
              sizes: '1254x1254',
              type: 'image/png',
              purpose: 'any',
            },
          ],
        },
        workbox: {
          cleanupOutdatedCaches: true,
          skipWaiting: true,
          clientsClaim: true,
          globPatterns: ['**/*.{ico,png,webp,svg,woff,woff2}'],
          navigateFallback: null,
          maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
          navigateFallbackDenylist: [/^\/__\/auth/, /^\/api\//],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
          type: 'module',
        },
      }),
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/@supabase')) return 'supabase';
            if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) return 'firebase';
            if (id.includes('node_modules/recharts') || id.includes('node_modules/d3-')) return 'charts';
            if (id.includes('node_modules/@vis.gl') || id.includes('google-maps')) return 'maps';
            if (id.includes('node_modules/motion')) return 'motion';
            if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom')) return 'react';
            return undefined;
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
