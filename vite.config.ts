import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // The pose runtime (.wasm, ~15 MB) and model (.task) are too big to precache; cache them on first use
      // so the Vision Coach works offline afterwards (synopsis 5.4).
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        cleanupOutdatedCaches: true, // drop files from older versions so a stale copy can't break the app
        navigateFallback: 'index.html', // any page opens offline
        navigateFallbackDenylist: [/^\/(yoga-poses|exercise-poses|today|library-families)\//],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\.(wasm|task)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'pose-model', expiration: { maxEntries: 6 } }, // runtime + lite and full models
          },
          {
            // Our animations (yoga, Basics) and the Today page photos: kept after the first view, so they also work offline.
            urlPattern: ({ url }) => /^\/(yoga-poses|exercise-poses|today|library-families)\//.test(url.pathname),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'yoga-poses', expiration: { maxEntries: 250 } },
          },
        ],
      },
      manifest: {
        name: 'SwasthFit',
        short_name: 'SwasthFit',
        description: 'Privacy-first AI fitness coach with real-time exercise form correction',
        theme_color: '#16a34a',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }, // Android adaptive icon
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
    }),
  ],
})
