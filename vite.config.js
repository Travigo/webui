import { defineConfig, loadEnv } from 'vite'
import { networkInterfaces } from 'node:os'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import { resolve } from 'path'
import mkcert from'vite-plugin-mkcert'

// A loopback-only Docker binding can shadow a local API listening on *:8080.
function localApiTarget() {
  const { TRAVIGO_API_INTERFACE: name } = loadEnv('development', process.cwd(), 'TRAVIGO_')
  if (!name) return 'http://127.0.0.1:8080'
  const ipv4 = networkInterfaces()[name]?.find(entry => entry.family === 'IPv4')
  if (!ipv4) throw new Error(`No local IPv4 address on ${name}. Check TRAVIGO_API_INTERFACE in .env.development.local`)
  return `http://${ipv4.address}:8080`
}

export default defineConfig(({ command }) => {
  const apiTarget = command === 'serve' ? localApiTarget() : undefined
  return {
    plugins: [
      mkcert(),
      vue(),
      VitePWA({
        includeAssets: ['robots.txt'],
        registerType: 'autoUpdate',
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff2}'],
          runtimeCaching: [
            {
              urlPattern: ({ request }) => request.destination === 'image',
              handler: 'CacheFirst',
              options: {
                cacheName: 'travigo-images',
                cacheableResponse: { statuses: [0, 200] },
                expiration: {
                  maxEntries: 200,
                  maxAgeSeconds: 30 * 24 * 60 * 60
                }
              }
            }
          ]
        },
        manifest: {
          name: 'Travigo',
          short_name: 'Travigo',
          description: 'Provides realtime and scheduled information on public transport',
          theme_color: '#f8fafc',
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
            },
            {
              src: 'pwa-512x512-maskable.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            }
          ]
        }
      })
    ],
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src'),
      },
    },
    server: {
      open: true,
      https: true,
      host: '0.0.0.0',
      proxy: {
        '/api/core': {
          target: apiTarget,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, '')
        },
        '/api/stats': {
          target: 'http://127.0.0.1:8081',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, '')
        },
        '/batch-api': {
          target: process.env.VITE_BATCH_API_PROXY_TARGET || apiTarget,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/batch-api/, '')
        }
      },
    },
  }
})
