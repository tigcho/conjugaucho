import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
	plugins: [react(), tailwindcss(), VitePWA({
    registerType: 'prompt',
    injectRegister: 'script-defer',
    includeAssets: ['mate.svg'],
    manifest: {
      name: 'Conjugaucho — Español argentino', short_name: 'Conjugaucho',
      description: 'Vocabulario, voseo y gramática argentina, a tu ritmo.',
      lang: 'es-AR', start_url: '.', scope: '.', display: 'standalone',
      theme_color: '#FAF8F2', background_color: '#FAF8F2',
      icons: [{ src: 'mate.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
    },
    workbox: { globPatterns: ['**/*.{js,css,html,svg,woff2}'], cleanupOutdatedCaches: true },
  })],
	base: '/conjugaucho/',
})
