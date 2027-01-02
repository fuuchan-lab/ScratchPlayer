import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'

class MemoryStorage {
  map = new Map<string, string>()
  getItem = (key: string) => this.map.get(key) ?? null
  setItem = (key: string, value: string) => void this.map.set(key, value)
  removeItem = (key: string) => void this.map.delete(key)
}
const local = new MemoryStorage()
const session = new MemoryStorage()
Object.assign(globalThis, { localStorage: local, sessionStorage: session })

const { forgetIds, restoreStoredToken, setAuthLostHandler, signOutDrive, syncJson } = await import('./drive.ts')

interface Call {
  method: string
  url: string
}
let calls: Call[] = []
/** ドライブの代わり。method と URL から返事を決める */
function drive(reply: (method: string, url: string) => { status?: number; body?: unknown }) {
  calls = []
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET'
    calls.push({ method, url })
    const { status = 200, body = {} } = reply(method, url)
    return new Response(JSON.stringify(body), { status })
  }) as typeof fetch
}
const writes = () => calls.filter((c) => c.method !== 'GET')
const isSearch = (url: string) => url.includes('/files?q=')

beforeEach(() => {
  forgetIds()
  local.setItem('scratchplayer:drive-token', JSON.stringify({ accessToken: 'token', expiresAt: Date.now() + 3_600_000 }))
  assert.equal(restoreStoredToken(), true)
})

test('ドライブの中身を読めなかった時は、書かない（ほかの端末の分を消さない）', async () => {
  drive((_, url) => (isSearch(url) ? { body: { files: [{ id: 'x' }] } } : { status: 500 }))
  await assert.rejects(syncJson('a.json', () => ({ mine: 1 })))
  assert.deepEqual(writes(), [])
})

test('読んで、合わせて、書く。変わっていなければ書かない', async () => {
  drive((_, url) => (isSearch(url) ? { body: { files: [{ id: 'x' }] } } : { body: { id: 'x', n: 1 } }))
  let seen: unknown
  await syncJson('a.json', (remote) => ((seen = remote), { n: 2 }))
  assert.deepEqual(seen, { id: 'x', n: 1 })
  assert.equal(writes()[0].method, 'PATCH')
  await syncJson('a.json', () => null)
  assert.equal(writes().length, 1)
})

test('2 回目からは、フォルダーとファイルを探し直さない', async () => {
  drive((_, url) => (isSearch(url) ? { body: { files: [{ id: 'x' }] } } : {}))
  await syncJson('a.json', () => null)
  assert.equal(calls.length, 3)
  await syncJson('a.json', () => null)
  assert.equal(calls.length, 4)
})

test('覚えていたファイルが消されていたら、探し直して作る', async () => {
  drive((_, url) => (isSearch(url) ? { body: { files: [{ id: 'old' }] } } : {}))
  await syncJson('a.json', () => null)
  drive((method, url) => {
    if (url.includes('/old')) return { status: 404 }
    if (isSearch(url)) return { body: { files: [] } }
    return { body: { id: method === 'POST' ? 'new' : '' } }
  })
  await syncJson('a.json', (remote) => (remote === null ? { n: 1 } : null))
  assert.equal(writes().at(-1)?.url.includes('upload'), true)
})

test('フォルダーごと消されていた時に 2 つの同期が重なっても、フォルダーは 1 つだけ作る', async () => {
  drive((_, url) => (isSearch(url) ? { body: { files: [{ id: 'old' }] } } : {}))
  await syncJson('a.json', () => null)
  await syncJson('b.json', () => null)
  drive((method, url) => {
    if (url.includes('/old')) return { status: 404 }
    return { body: isSearch(url) ? { files: [] } : { id: method === 'POST' ? 'new' : '' } }
  })
  await Promise.all([syncJson('a.json', () => ({ n: 1 })), syncJson('b.json', () => ({ n: 1 }))])
  assert.equal(writes().filter((c) => !c.url.includes('/upload/')).length, 1)
})

test('トークンが切れて取り直せない時は、取り直し待ちを 1 度だけのポップアップで知らせる', async () => {
  let popups = 0
  let lost = 0
  Object.assign(globalThis, {
    google: {
      accounts: {
        oauth2: {
          initTokenClient: (o: { error_callback(e: { type: string }): void }) => ({
            requestAccessToken: () => {
              popups++
              setTimeout(() => o.error_callback({ type: 'popup_failed_to_open' }), 5)
            },
          }),
          revoke: () => {},
        },
      },
    },
  })
  setAuthLostHandler(() => lost++)
  drive(() => ({ status: 401 }))
  await Promise.allSettled([syncJson('a.json', () => null), syncJson('b.json', () => null)])
  assert.equal(popups, 1)
  assert.ok(lost > 0)
})

test('ログアウトした後は、通信もログイン画面も始めない', async () => {
  drive(() => ({}))
  signOutDrive()
  await assert.rejects(syncJson('a.json', () => null), /not-signed-in/)
  assert.deepEqual(calls, [])
})
