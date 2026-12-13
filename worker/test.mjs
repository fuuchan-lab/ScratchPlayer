// 中継のコードを Node で直接呼んで確かめる（Scratch の API に実際に問い合わせる）: node test.mjs
import worker from './src/index.js'
const store = new Map()
globalThis.caches = { default: { match: async (k) => store.get(k.url)?.clone(), put: async (k, r) => void store.set(k.url, r) } }
const call = async (path, origin = 'https://scratch.doitmyself.net') => {
  const pending = []
  const res = await worker.fetch(new Request(`https://x.invalid${path}`, { headers: { Origin: origin } }), {}, { waitUntil: (p) => pending.push(p) })
  await Promise.all(pending)
  return res
}
let res = await call('/search?q=mario&lang=ja')
let body = await res.json()
console.log(res.status, res.headers.get('access-control-allow-origin'), body.items.length, body.more, body.items[0])
res = await call('/search?q=mario&lang=ja'); console.log('cached:', (await res.json()).items.length, 'cache entries', store.size)
res = await call('/search'); body = await res.json(); console.log('trending:', res.status, body.items.length, body.items[0]?.title)
res = await call('/search?q=mario', 'https://evil.example'); console.log('other origin ->', res.headers.get('access-control-allow-origin'))
res = await call('/other'); console.log('other path:', res.status)
