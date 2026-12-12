/**
 * Google ログイン（Google Identity Services のトークン方式）と Google ドライブ操作。
 * OceanLog などと同じ方式: ログイン状態とアクセストークンを localStorage に保存し、
 * 再訪問時は有効なトークンを再利用、期限切れなら無言で再取得を試みる。
 */

import { checkAdsAllowlist } from './adsOff.ts'
import { createTokenWaiter } from './tokenWaiter.ts'

export const driveConfig = {
  // 保存先のフォルダー名。同じアカウントでログインした全端末が、このフォルダーを使う
  folderName: 'ScratchPlayer',
  // 公開されるクライアントID（秘密ではない）。LeadLog と同じ OAuth クライアント
  // （承認済みの生成元に https://scratch.doitmyself.net を追加しておくこと）。
  // 専用のクライアントを作ったら、.env.local か GitHub Actions の変数 VITE_GOOGLE_CLIENT_ID で差し替える。
  clientId:
    (import.meta.env?.VITE_GOOGLE_CLIENT_ID as string | undefined) ||
    '942895331241-pjiplv9bi1but307aia3ansjp2d71ro0.apps.googleusercontent.com',
  scope: 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.profile',
}

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file'
const TOKEN_KEY = 'scratchplayer:drive-token'
const SESSION_KEY = 'scratchplayer:drive-session'

let accessToken: string | null = null
let folderIdCache: string | null = null

export function hasSession(): boolean {
  try {
    return localStorage.getItem(SESSION_KEY) === '1'
  } catch {
    return false
  }
}

export function setSession(active: boolean) {
  try {
    if (active) localStorage.setItem(SESSION_KEY, '1')
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    // 保存できなくても、その回のログインは有効
  }
}

function storeToken(token: string, expiresInSeconds: string | number) {
  const ms = Number(expiresInSeconds) > 0 ? Number(expiresInSeconds) * 1000 : 55 * 60_000
  try {
    localStorage.setItem(TOKEN_KEY, JSON.stringify({ accessToken: token, expiresAt: Date.now() + ms }))
  } catch {
    // トークンはメモリ上でも使える
  }
}

/** 前回保存した有効なトークンがあればメモリに戻して true を返す */
export function restoreStoredToken(): boolean {
  try {
    const raw = localStorage.getItem(TOKEN_KEY)
    if (!raw) return false
    const parsed = JSON.parse(raw) as { accessToken?: string; expiresAt?: number }
    if (!parsed.accessToken || !Number.isFinite(parsed.expiresAt)) return false
    if ((parsed.expiresAt as number) <= Date.now() + 30_000) return false
    accessToken = parsed.accessToken
    return true
  } catch {
    return false
  }
}

export function clearToken() {
  accessToken = null
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {
    // 無視
  }
}

function waitForGis(timeoutMs = 5000): Promise<void> {
  return new Promise((resolve, reject) => {
    const start = Date.now()
    const tick = () => {
      if (typeof google !== 'undefined' && google.accounts?.oauth2) resolve()
      else if (Date.now() - start > timeoutMs) reject(new Error('google-identity-not-loaded'))
      else setTimeout(tick, 100)
    }
    tick()
  })
}

/** ポップアップが閉じた通知のあと、トークンが届くのを待つ時間 */
const LOGIN_GRACE_MS = 8000
/** ログイン画面を開いたまま放置された時に、待ち続けない時間 */
const LOGIN_TIMEOUT_MS = 3 * 60_000

/**
 * アクセストークンを取得する。
 * 初回（トークンなし）は consent、以降は無言の再取得 ('')。
 */
export async function getAccessToken(interactive = true): Promise<string> {
  await waitForGis()
  // ポップアップが閉じた通知は、ログインが成功していても、スマホなどでトークンより先に届くことがある（tokenWaiter.ts）
  const waiter = createTokenWaiter<string>({ graceMs: LOGIN_GRACE_MS, timeoutMs: LOGIN_TIMEOUT_MS })
  const client = google.accounts.oauth2.initTokenClient({
    client_id: driveConfig.clientId,
    scope: driveConfig.scope,
    callback: (res) => {
      if (res.error) {
        waiter.fail(res.error)
        return
      }
      // 確認画面でドライブへのアクセスのチェックが外されていたら失敗にする
      if (!google.accounts.oauth2.hasGrantedAllScopes(res, DRIVE_SCOPE)) {
        waiter.fail('drive_scope_not_granted')
        return
      }
      accessToken = res.access_token
      storeToken(res.access_token, res.expires_in)
      waiter.resolve(res.access_token)
    },
    // ログイン画面を閉じた・開けなかった場合など。これがないと処理が終わらない
    error_callback: (err) => waiter.fail(err.type),
  })
  client.requestAccessToken({ prompt: interactive && !accessToken ? 'consent' : '' })
  return waiter.promise
}

async function driveFetch(url: string, init: RequestInit = {}, allowRetry = true): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: { ...(init.headers ?? {}), Authorization: `Bearer ${accessToken}` },
  })
  if (res.status === 401 && allowRetry) {
    await getAccessToken(false)
    return driveFetch(url, init, false)
  }
  if (!res.ok) throw new Error(`drive-request-failed-${res.status}`)
  return res
}

const escapeQuery = (s: string) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")

/** 条件に合ういちばん古いファイル（フォルダー）の ID。複数の端末が同時に作っても、全端末が同じものを使う */
async function findOldest(query: string): Promise<string | null> {
  const list = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id)&orderBy=createdTime&spaces=drive`,
  )
  const { files } = (await list.json()) as { files?: { id: string }[] }
  return files && files.length > 0 ? files[0].id : null
}

/** アプリ用フォルダー（ScratchPlayer）の ID を返す。なければ作る */
export async function ensureFolder(): Promise<string> {
  if (folderIdCache) return folderIdCache
  const found = await findOldest(
    `name='${escapeQuery(driveConfig.folderName)}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
  )
  if (found) return (folderIdCache = found)
  const created = await driveFetch('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: driveConfig.folderName, mimeType: 'application/vnd.google-apps.folder' }),
  })
  return (folderIdCache = ((await created.json()) as { id: string }).id)
}

export function findFile(folderId: string, name: string): Promise<string | null> {
  return findOldest(`name='${escapeQuery(name)}' and '${folderId}' in parents and trashed=false`)
}

export async function downloadText(fileId: string): Promise<string> {
  return (await driveFetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`)).text()
}

/** JSON のファイルを作る（id があれば中身を更新する）。ファイルの ID を返す */
export async function uploadJson(params: { id: string | null; name: string; parentId: string; value: unknown }): Promise<string> {
  const { id, name, parentId, value } = params
  const metadata = id ? { name } : { name, parents: [parentId] }
  const boundary = `scratchplayer-${Date.now()}`
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(value)}\r\n--${boundary}--`
  const base = 'https://www.googleapis.com/upload/drive/v3/files'
  const res = await driveFetch(`${id ? `${base}/${id}` : base}?uploadType=multipart&fields=id`, {
    method: id ? 'PATCH' : 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  })
  return ((await res.json()) as { id: string }).id
}

/** 表示用の名前と写真 */
export async function fetchUserInfo(): Promise<{ name: string | null; picture: string | null }> {
  try {
    const res = await driveFetch('https://www.googleapis.com/oauth2/v2/userinfo')
    const data = (await res.json()) as { name?: string; picture?: string }
    void checkAdsAllowlist(driveFetch) // 広告を出さない人なら、広告を消す（メールはドライブの about から得て、ハッシュで照合するだけ）
    return { name: data.name ?? null, picture: data.picture ?? null }
  } catch {
    return { name: null, picture: null }
  }
}

/** トークンを失効させ、保存済みのログイン状態を消す */
export function signOutDrive() {
  const token = accessToken
  setSession(false)
  folderIdCache = null
  clearToken()
  if (token && typeof google !== 'undefined' && google.accounts?.oauth2) {
    google.accounts.oauth2.revoke(token, () => {})
  }
}
