import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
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
