import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Einkauf & Gerichte',
        short_name: 'Einkauf',
        lang: 'de',
        start_url: '/',
        display: 'standalone',
        background_color: '#fbfaf7',
        theme_color: '#2f7d5b',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
      },
    }),
  ],
})
