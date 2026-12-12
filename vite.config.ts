import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon-32.png', 'apple-touch-icon.png', 'icon.svg'],
      manifest: {
        name: 'スクラッチプレーヤー ScratchPlayer',
        short_name: 'ScratchPlayer',
        description: 'Scratch の作品を、縦持ちのスマホで遊べる非公式プレーヤー',
        lang: 'ja',
        id: './',
        display: 'standalone',
        orientation: 'portrait',
        categories: ['games', 'entertainment'],
        start_url: './',
        scope: './',
        background_color: '#2b2b33',
        theme_color: '#2b2b33',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Scratch の実行部品（vendor/scaffolding-min.js）が約 1.9MB ある
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        // privacy.html と /.well-known/（Android アプリとの結び付けの assetlinks.json）は、アプリ（SPA）の画面ではない。指定しないと、オフライン対応の仕組みがアプリの画面を返してしまう
        navigateFallbackDenylist: [/\/privacy\.html(\?.*)?$/, /\/\.well-known\//],
        runtimeCaching: [
          {
            // 作品の絵と音。名前が中身から決まっていて変わらないので、一度読んだら端末に置いておく
            urlPattern: /^https:\/\/assets\.scratch\.mit\.edu\/internalapi\/asset\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'scratch-assets',
              expiration: { maxEntries: 3000, maxAgeSeconds: 60 * 24 * 60 * 60, purgeOnQuotaError: true },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
})
