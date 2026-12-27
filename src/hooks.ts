import { useCallback, useEffect, useRef, useState } from 'react'
import {
  clearToken,
  downloadText,
  ensureFolder,
  fetchUserInfo,
  findFile,
  getAccessToken,
  hasSession,
  restoreStoredToken,
  setLoginHint,
  setSession,
  signOutDrive,
  uploadJson,
} from './drive'
import { needsUserGesture } from './errors'
import { mergeFavorites, sameFavorites, toggleFavorite, type Favorite, type ProjectRef } from './favorites'
import { loadProjectConfig, normalizeProjectConfig, saveProjectConfig, type ProjectConfig } from './store'

export interface Account {
  /** Google のアカウント ID（次回のログインで、アカウントを選ぶ画面を飛ばすために使う）。以前のバージョンで保存したものには無い */
  id?: string | null
  name: string | null
  avatarUrl: string | null
}

const ACCOUNT_KEY = 'scratchplayer:account'
const FAVORITES_KEY = 'scratchplayer:favorites'
const FAVORITES_FILE = 'favorites.json'
const BUTTONS_FILE = 'buttons.json'

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // 保存できなくても動かす
  }
}

// 起動時の復元は 1 回だけ
let restoreStarted = false

/** Google ログイン。前回ログインしていれば、開いた時に無言で復元する */
export function useGoogleAuth() {
  const [account, setAccount] = useState<Account | null>(null)
  const [connecting, setConnecting] = useState(false)
  const [failed, setFailed] = useState(false)
  /**
   * 前回のログインのトークンが切れていて、アプリを開いた時に無言で取り直せなかった（ブラウザが操作なしのポップアップを止めるため）。
   * ログアウトはせず、前回のアカウントのまま表示し、次に画面をタップした時に取り直す。取り直すまでドライブとは合わせない
   */
  const [needsReauth, setNeedsReauth] = useState(false)

  const connect = useCallback(async (restoring: boolean) => {
    setConnecting(true)
    setFailed(false)
    // 前回のアカウントを Google に伝えて、アカウントを選ぶ画面を飛ばす
    const cached = readJson<Account | null>(ACCOUNT_KEY, null)
    setLoginHint(cached?.id ?? null)
    try {
      if (restoring) {
        // 前回のトークンが有効ならそれを使う（サードパーティ Cookie を止めるブラウザでは、無言の再取得が失敗するため）
        if (!restoreStoredToken()) await getAccessToken(false)
      } else {
        await getAccessToken(true)
      }
      await ensureFolder()
      const info = await fetchUserInfo()
      setSession(true)
      const next = { id: info.id, name: info.name, avatarUrl: info.picture }
      writeJson(ACCOUNT_KEY, next)
      setNeedsReauth(false)
      setAccount(next)
    } catch (e) {
      // 電波がないだけなら、ログインを取り消さない（お気に入りは端末の中の分を使う）
      if (restoring && (e instanceof TypeError || navigator.onLine === false)) return
      // トークンが切れていて、操作がないために取り直せなかっただけなら、ログアウトしない。次のタップで取り直す
      if (restoring && cached && needsUserGesture(e)) {
        setNeedsReauth(true)
        setAccount(cached)
        return
      }
      console.error('[login]', e)
      setNeedsReauth(false)
      setAccount(null)
      setSession(false)
      clearToken()
      if (!restoring) setFailed(true)
    } finally {
      setConnecting(false)
    }
  }, [])

  useEffect(() => {
    if (restoreStarted) return
    restoreStarted = true
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (hasSession()) void connect(true)
  }, [connect])

  // トークンの取り直しを待っている間は、次に画面をタップした時に取り直す。
  // ポップアップはユーザーの操作の直後にしか開けないので、click（タッチでも操作として扱われる）の中で、await を挟まずに呼ぶ。
  // 許可済みなら Google の画面は開いてすぐ閉じる。
  // 「取り直し待ち」はここでは解除しない（解除すると、トークンが届く前にドライブと合わせ始めて失敗する）。connect の成功・失敗の時に解除する
  useEffect(() => {
    if (!needsReauth) return
    const onClick = () => {
      document.removeEventListener('click', onClick, true)
      void connect(false)
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [needsReauth, connect])

  const login = useCallback(() => void connect(false), [connect])
  const signOut = useCallback(() => {
    signOutDrive()
    writeJson(ACCOUNT_KEY, null)
    setLoginHint(null)
    setNeedsReauth(false)
    setAccount(null)
  }, [])

  return { account, needsReauth, connecting, failed, login, signOut }
}

/**
 * お気に入り。いつも端末の中に持ち、ログイン中は Google ドライブの ScratchPlayer/favorites.json と合わせる。
 * ログインした時（開いた時）に、ドライブの一覧と突き合わせる。変えるたびにドライブへ保存する。
 */
export function useFavorites(loggedIn: boolean) {
  const [list, setList] = useState<Favorite[]>(() => {
    const saved = readJson<Favorite[]>(FAVORITES_KEY, [])
    return Array.isArray(saved) ? mergeFavorites(saved, []) : []
  })
  /** ドライブと通信している（砂時計を出す） */
  const [syncing, setSyncing] = useState(false)
  const [syncFailed, setSyncFailed] = useState(false)
  const listRef = useRef(list)
  const fileId = useRef<string | null>(null)
  const busy = useRef(false)
  const dirty = useRef(false)

  const apply = useCallback((next: Favorite[]) => {
    listRef.current = next
    setList(next)
    writeJson(FAVORITES_KEY, next)
  }, [])

  /** 続けて何度も変えても、保存は 1 つずつ順に行う */
  const run = useCallback(async (task: () => Promise<void>) => {
    if (busy.current) {
      dirty.current = true
      return
    }
    busy.current = true
    setSyncing(true)
    setSyncFailed(false)
    try {
      await task()
      while (dirty.current) {
        dirty.current = false
        fileId.current = await uploadJson({
          id: fileId.current,
          name: FAVORITES_FILE,
          parentId: await ensureFolder(),
          value: { version: 1, items: listRef.current },
        })
      }
    } catch (e) {
      console.error('[favorites]', e)
      setSyncFailed(true)
    } finally {
      busy.current = false
      setSyncing(false)
    }
  }, [])

  useEffect(() => {
    if (!loggedIn) {
      fileId.current = null
      return
    }
    void run(async () => {
      const folderId = await ensureFolder()
      fileId.current = await findFile(folderId, FAVORITES_FILE)
      let remote: Favorite[] = []
      if (fileId.current) {
        const parsed = JSON.parse(await downloadText(fileId.current)) as { items?: Favorite[] }
        if (Array.isArray(parsed.items)) remote = parsed.items
      }
      const merged = mergeFavorites(listRef.current, remote)
      apply(merged)
      if (!sameFavorites(merged, remote)) dirty.current = true
    })
  }, [loggedIn, run, apply])

  const toggle = useCallback(
    (project: ProjectRef) => {
      apply(toggleFavorite(listRef.current, project, Date.now()))
      if (!loggedIn) return
      dirty.current = true
      if (!busy.current) void run(async () => {})
    },
    [apply, loggedIn, run],
  )

  return { list, syncing, syncFailed, toggle }
}

/**
 * 作品ごとのボタンの指定（割り当て・足したボタン・動かした場所）。
 * 端末の中に持ち、ログイン中は Google ドライブの ScratchPlayer/buttons.json と合わせる（新しいほうを採る）。
 */
export function useProjectConfig(id: string | null, loggedIn: boolean) {
  const [config, setConfig] = useState<ProjectConfig>(() => loadProjectConfig(id ?? ''))
  const [syncing, setSyncing] = useState(false)
  const [syncFailed, setSyncFailed] = useState(false)
  const ref = useRef(config)
  const timer = useRef<number | undefined>(undefined)

  const apply = useCallback(
    (next: ProjectConfig) => {
      ref.current = next
      setConfig(next)
      if (id) saveProjectConfig(id, next)
    },
    [id],
  )

  /** ドライブの一覧を読む（ファイルの ID と、作品ごとの指定） */
  const readRemote = useCallback(async () => {
    const folderId = await ensureFolder()
    const fileId = await findFile(folderId, BUTTONS_FILE)
    let projects: Record<string, unknown> = {}
    if (fileId) {
      const parsed = JSON.parse(await downloadText(fileId)) as { projects?: Record<string, unknown> }
      if (parsed.projects && typeof parsed.projects === 'object') projects = parsed.projects
    }
    return { folderId, fileId, projects }
  }, [])

  /** ほかの作品の分を消さないよう、読んでから、この作品の分だけ差し替えて書く */
  const push = useCallback(async () => {
    if (!id) return
    const { folderId, fileId, projects } = await readRemote()
    projects[id] = ref.current
    await uploadJson({ id: fileId, name: BUTTONS_FILE, parentId: folderId, value: { version: 1, projects } })
  }, [id, readRemote])

  const sync = useCallback(
    async (task: () => Promise<void>) => {
      setSyncing(true)
      setSyncFailed(false)
      try {
        await task()
      } catch (e) {
        console.error('[buttons]', e)
        setSyncFailed(true)
      } finally {
        setSyncing(false)
      }
    },
    [],
  )

  // ログインした時（開いた時）に、ドライブの分と突き合わせる
  useEffect(() => {
    if (!loggedIn || !id) return
    void sync(async () => {
      const { projects } = await readRemote()
      const remote = projects[id] ? normalizeProjectConfig(projects[id]) : null
      if (remote && remote.updatedAt > ref.current.updatedAt) apply(remote)
      else if (ref.current.updatedAt > (remote?.updatedAt ?? 0)) await push()
    })
  }, [loggedIn, id, sync, readRemote, apply, push])

  const change = useCallback(
    (next: ProjectConfig) => {
      apply({ ...next, updatedAt: Date.now() })
      if (!loggedIn || !id) return
      // 文字を打つたび・ボタンを動かすたびに保存しないよう、手が止まってから保存する
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => void sync(push), 1500)
    },
    [apply, loggedIn, id, sync, push],
  )

  return { config, change, syncing, syncFailed }
}
