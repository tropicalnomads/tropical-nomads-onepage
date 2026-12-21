import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const packageJsonPath = fileURLToPath(new URL('./package.json', import.meta.url));
const packageVersion = JSON.parse(readFileSync(packageJsonPath, 'utf8')).version as string;
const buildId = process.env.AWS_COMMIT_ID ?? `${packageVersion}.${Date.now()}`;
const apiBase = process.env.API_BASE_URL?.trim() || (process.env.NODE_ENV === 'production' ? 'https://api.tropical-nomads.com' : 'http://127.0.0.1:3101');
const sourceDir = fileURLToPath(new URL('./src', import.meta.url));
const reactDir = fileURLToPath(new URL('./node_modules/react', import.meta.url)).replaceAll('\\', '/');
const reactDomDir = fileURLToPath(new URL('./node_modules/react-dom', import.meta.url)).replaceAll('\\', '/');

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(buildId),
    __API_BASE__: JSON.stringify(apiBase),
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  resolve: {
    // The monorepo also installs React 19. This app must bundle its own React 18 once.
    alias: [
      { find: '@', replacement: sourceDir },
      { find: /^react-dom\/(.*)$/, replacement: `${reactDomDir}/$1` },
      { find: /^react-dom$/, replacement: reactDomDir },
      { find: /^react\/(.*)$/, replacement: `${reactDir}/$1` },
      { find: /^react$/, replacement: reactDir },
    ],
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      includeAssets: [
        'favicon.ico',
        'favicon-16x16.png',
        'favicon-32x32.png',
        'apple-touch-icon.png',
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/maskable-192.png',
        'icons/maskable-512.png',
      ],
      manifest: {
        name: 'Tropical Nomads Bookings',
        short_name: 'TN Bookings',
        description: 'International psytrance booking agency representing the Tropical Nomads roster.',
        theme_color: '#042f2e',
        background_color: '#042f2e',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/?source=pwa',
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/maskable-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/icons/maskable-512.png',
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
        globPatterns: ['**/*.{js,css,svg,png,ico,woff2}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: null,
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'html-cache',
              networkTimeoutSeconds: 3,
              expiration: { maxEntries: 20 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/data/') && url.pathname.endsWith('.json'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'data-cache',
              networkTimeoutSeconds: 3,
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
});
