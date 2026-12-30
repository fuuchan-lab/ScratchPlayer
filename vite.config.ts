import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// 版番号はビルドした日時（日本時間）。版番号・クレジットの表示と、新しい版への切り替えは public/appver.js
const appVersion = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 16).replace(/-/g, '.').replace('T', '.').replace(':', '')
const appver = {
  name: 'appver',
  transformIndexHtml: () => [
    { tag: 'script', attrs: { src: './appver.js', 'data-version': appVersion, 'data-mode': 'game', defer: true }, injectTo: 'head' as const },
  ],
}

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [
    appver,
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon-32.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'S-Player for Scratch',
        short_name: 'S-Player',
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
