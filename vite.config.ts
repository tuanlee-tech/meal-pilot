import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import { PWA_CACHE_CONSTANTS } from './src/config/constants';
import { buildIngredientImagesUrlPattern, buildMealImagesUrlPattern } from './src/core/meal-image';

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
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'MealPilot',
        short_name: 'MealPilot',
        description: 'Chế độ lái tự động (Autopilot) cho chuyện ăn uống hàng ngày',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#10b981',
        background_color: '#000000',
        lang: 'vi',
        start_url: '/',
        icons: [
          {
            src: '/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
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
