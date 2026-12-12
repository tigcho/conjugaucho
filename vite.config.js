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
      theme_color: '#14140F', background_color: '#14140F',
      icons: [{ src: 'mate.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
    },
    workbox: {
      globPatterns: ['**/*.{js,css,html,svg,woff2}'], cleanupOutdatedCaches: true,
      runtimeCaching: [{
        urlPattern: ({ url }) => /\/audio\/[^/]+\.mp3$/.test(url.pathname),
        handler: 'CacheFirst',
        options: { cacheName: 'conjugaucho-pronunciation', cacheableResponse: { statuses: [200] },
          rangeRequests: true, expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 90 } },
      }],
    },
  })],
	base: '/conjugaucho/',
})
