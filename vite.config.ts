/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Content Security Policy for the built site. Only added at build time, because the
// dev server needs inline scripts for hot reload.
// The label reader (Supabase Edge Function). Its address comes from the build settings.
const LABEL_READER = 'https://npphpdhfkizrosvpwobm.supabase.co';
const readerOrigin = (() => {
  try {
    return new URL(process.env.VITE_SUPABASE_URL || LABEL_READER).origin;
  } catch {
    return LABEL_READER;
  }
})();
// Groq: only used when someone saves their own key in About.
const connectExtra = [...new Set([LABEL_READER, readerOrigin, 'https://api.groq.com'])].join(' ');

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  `connect-src 'self' https://world.openfoodfacts.org https://search.openfoodfacts.org ${connectExtra}`,
  "img-src 'self' data: blob: https://images.openfoodfacts.org",
  "style-src 'self'",
  "worker-src 'self'",
  "media-src 'self' blob:",
  "manifest-src 'self'",
].join('; ');

function csp(): Plugin {
  return {
    name: 'sugar-spoons-csp',
    apply: 'build',
    transformIndexHtml: (html) =>
      html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n    <meta http-equiv="Content-Security-Policy" content="${CSP}">`),
  };
}

export default defineConfig({
  base: '/SugarSpoon/',
  plugins: [
    react(),
    csp(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script',
      includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'Sugar Spoons',
        short_name: 'Sugar Spoons',
        description: 'Scan a packet and see how many teaspoons of sugar are in it.',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#F8F0D9',
        theme_color: '#2E1D14',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,woff2}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // The fallback barcode reader (only downloaded on phones without a built-in scanner).
            urlPattern: ({ url }) => url.pathname.endsWith('.wasm'),
            handler: 'CacheFirst',
            options: { cacheName: 'ss-wasm', expiration: { maxEntries: 4 } },
          },
          {
            // Product photos from Open Food Facts, so recent products still show offline.
            urlPattern: ({ url }) => url.hostname === 'images.openfoodfacts.org',
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'ss-off-images',
              expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // The Open Food Facts API is not cached here: the app keeps its own copy of each product.
        ],
      },
    }),
  ],
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
