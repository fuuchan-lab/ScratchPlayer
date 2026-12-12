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
      includeAssets: ['favicon-32.png', 'apple-touch-icon.png'],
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
        background_color: '#c9c6bd',
        theme_color: '#c9c6bd',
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
      },
    }),
  ],
})
