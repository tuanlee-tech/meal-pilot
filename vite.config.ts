import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import { PWA_CACHE_CONSTANTS } from './src/config/constants';
import { buildIngredientImagesUrlPattern, buildMealImagesUrlPattern } from './src/core/meal-image';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string;
};
const now = new Date();
const pad2 = (n: number) => String(n).padStart(2, '0');
const buildId = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}.${pad2(now.getHours())}${pad2(now.getMinutes())}`;

const REACT_VENDOR_PACKAGES = new Set(['react', 'react-dom', 'scheduler', 'zustand', 'zod', 'idb-keyval']);
const F7_VENDOR_PACKAGES = new Set([
  'framework7',
  'framework7-react',
  'dom7',
  'ssr-window',
  'skeleton-elements',
]);

function extractPackageName(id: string): string | null {
  const normalized = id.replace(/\\/g, '/');
  const marker = '/node_modules/';
  const idx = normalized.lastIndexOf(marker);
  if (idx === -1) return null;
  const rest = normalized.slice(idx + marker.length);
  const parts = rest.split('/');
  if (parts.length === 0 || !parts[0]) return null;
  if (parts[0].startsWith('@') && parts.length > 1) {
    return `${parts[0]}/${parts[1]}`;
  }
  return parts[0];
}

function resolveVendorChunk(id: string): string | undefined {
  const pkg = extractPackageName(id);
  if (!pkg) return undefined;
  if (REACT_VENDOR_PACKAGES.has(pkg)) return 'vendor-react';
  if (F7_VENDOR_PACKAGES.has(pkg)) return 'vendor-f7';
  return undefined;
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __APP_BUILD_ID__: JSON.stringify(buildId),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: [
        'favicon.ico',
        'favicon-16x16.png',
        'favicon-32x32.png',
        'apple-touch-icon.png',
      ],
      manifest: {
        id: '/',
        name: 'MealPilot',
        short_name: 'MealPilot',
        description: 'Chế độ lái tự động (Autopilot) cho chuyện ăn uống hàng ngày',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#10b981',
        background_color: '#0b0d10',
        lang: 'vi',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-maskable-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: buildMealImagesUrlPattern(),
            handler: 'CacheFirst',
            options: {
              cacheName: PWA_CACHE_CONSTANTS.MEAL_IMAGES_CACHE_NAME,
              cacheableResponse: {
                statuses: [0, 200],
              },
              expiration: {
                maxEntries: PWA_CACHE_CONSTANTS.MEAL_IMAGES_MAX_ENTRIES,
                maxAgeSeconds: PWA_CACHE_CONSTANTS.MEAL_IMAGES_MAX_AGE_SECONDS,
              },
            },
          },
          {
            urlPattern: buildIngredientImagesUrlPattern(),
            handler: 'CacheFirst',
            options: {
              cacheName: PWA_CACHE_CONSTANTS.INGREDIENT_IMAGES_CACHE_NAME,
              cacheableResponse: {
                statuses: [0, 200],
              },
              expiration: {
                maxEntries: PWA_CACHE_CONSTANTS.INGREDIENT_IMAGES_MAX_ENTRIES,
                maxAgeSeconds: PWA_CACHE_CONSTANTS.MEAL_IMAGES_MAX_AGE_SECONDS,
              },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  esbuild: {
    legalComments: 'none',
  },
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks: resolveVendorChunk,
      },
    },
  },
  test: {
    globals: true,
    environment: 'node',
    maxWorkers: 4,
    include: ['src/**/__tests__/**/*.test.{ts,tsx}'],
    env: {
      VITE_SUPABASE_URL: '',
      VITE_SUPABASE_ANON_KEY: '',
    },
  },
});
