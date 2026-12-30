// スクラッチプレーヤーの作品検索の中継。
// Scratch の検索 API は、Scratch のサイト以外のページからは呼べない（CORS）ので、ここで代わりに呼んで、一覧に要る項目だけ返す。
// GET /search?q=言葉&offset=0&lang=ja   （q が空なら、その言語で人気の作品）
// キーや秘密の値は使わない。利用者の情報も受け取らない。

const ALLOWED = ['https://scratch.doitmyself.net', 'https://fuuchan-lab.github.io']
const LIMIT = 40
// Scratch の検索は、先頭から 1 万件より先を返さない
const MAX_OFFSET = 9960

function cors(origin) {
  const ok = ALLOWED.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin ?? '')
  return { 'Access-Control-Allow-Origin': ok ? origin : ALLOWED[0], Vary: 'Origin' }
}

function json(body, status, origin, maxAge = 0) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': maxAge > 0 ? `public, max-age=${maxAge}` : 'no-store', ...cors(origin) },
  })
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin')
    const url = new URL(request.url)
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors(origin), 'Access-Control-Allow-Methods': 'GET' } })
    if (request.method !== 'GET' || url.pathname !== '/search') return json({ error: 'not_found' }, 404, origin)

    const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100)
    const offset = Math.min(Math.max(parseInt(url.searchParams.get('offset') ?? '0', 10) || 0, 0), MAX_OFFSET)
    const lang = /^[a-z]{2}(-[a-z]{2})?$/i.test(url.searchParams.get('lang') ?? '') ? url.searchParams.get('lang') : 'en'
    // explore/projects は 8 件ほどしか返さないので、言葉がない時も検索（* = すべて）を使う
    const api = new URL('https://api.scratch.mit.edu/search/projects')
    api.searchParams.set('limit', String(LIMIT))
    api.searchParams.set('offset', String(offset))
    api.searchParams.set('language', lang)
    api.searchParams.set('mode', 'popular')
    api.searchParams.set('q', q || '*')

    // 同じ検索は 10 分のあいだ使い回す（Scratch のサーバーに負担をかけない）
    const cache = caches.default
    const key = new Request(`https://cache.invalid/search?${api.searchParams}`)
    let items = await cache.match(key).then((r) => r?.json())
    if (!items) {
      let list
      try {
        // Scratch が返事をしない時に、画面がずっと「探しています」のままにならないよう、10 秒であきらめる
        const res = await fetch(api, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(10_000) })
        if (!res.ok) return json({ error: 'upstream', status: res.status }, 502, origin)
        list = await res.json()
      } catch {
        return json({ error: 'upstream' }, 502, origin)
      }
      // 検索の結果は public・is_published がどれも false で返ってくるので、それでは絞らない
      items = (Array.isArray(list) ? list : []).map((p) => ({
        id: String(p.id),
        title: String(p.title ?? ''),
        author: String(p.author?.username ?? ''),
        image: String(p.image ?? ''),
      }))
      ctx.waitUntil(cache.put(key, new Response(JSON.stringify(items), { headers: { 'Cache-Control': 'public, max-age=600' } })))
    }
    return json({ items, next: offset + LIMIT, more: items.length > 0 && offset + LIMIT <= MAX_OFFSET }, 200, origin, 300)
  },
}
