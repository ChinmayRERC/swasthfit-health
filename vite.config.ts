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
        globPatterns: ['**/*.{js,css,html,svg}'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\.(wasm|task)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'pose-model' },
          },
          {
            // Our animations (yoga, Basics): kept after the first view, so they also work offline.
            urlPattern: ({ url }) => /^\/(yoga-poses|exercise-poses)\//.test(url.pathname),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'yoga-poses' },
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
        // shortcut: SVG icon only; add 192/512 PNG icons before the final Android/iOS build.
        icons: [{ src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
    }),
  ],
})
