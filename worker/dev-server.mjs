// 中継を手元で動かす（Cloudflare に公開せずに画面を確かめる用）: node worker/dev-server.mjs  → http://localhost:8789
import http from 'node:http'
import worker from './src/index.js'
const store = new Map()
globalThis.caches = { default: { match: async (k) => store.get(k.url)?.clone(), put: async (k, r) => void store.set(k.url, r) } }
http
  .createServer(async (req, res) => {
    const out = await worker.fetch(new Request(`http://localhost:8789${req.url}`, { method: req.method, headers: req.headers }), {}, { waitUntil() {} })
    res.writeHead(out.status, Object.fromEntries(out.headers))
    res.end(Buffer.from(await out.arrayBuffer()))
  })
  .listen(8789, () => console.log('search relay on http://localhost:8789'))
