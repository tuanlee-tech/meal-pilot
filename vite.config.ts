import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import { PWA_CACHE_CONSTANTS } from './src/config/constants';
import { buildMealImagesUrlPattern } from './src/core/meal-image';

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
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'zustand', 'zod'],
          'vendor-f7': ['framework7', 'framework7-react'],
          'vendor-motion': ['motion'],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/__tests__/**/*.test.{ts,tsx}'],
  },
});
