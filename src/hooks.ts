import { useCallback, useEffect, useRef, useState } from 'react'
import {
  clearToken,
  ensureFolder,
  fetchUserInfo,
  forgetIds,
  getAccessToken,
  hasKnownFolder,
  hasSession,
  restoreStoredToken,
  setAuthLostHandler,
  setLoginHint,
  setSession,
  signOutDrive,
  syncJson,
} from './drive'
import { isNetworkError, needsUserGesture } from './errors'
import { mergeFavorites, sameFavorites, toggleFavorite, type Favorite, type ProjectRef } from './favorites'
import { loadAllProjectConfigs, loadProjectConfig, mergeProjectConfigs, normalizeProjectConfig, read, saveProjectConfig, write, type ProjectConfig } from './store'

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
/** 全作品共通の指定を入れる場所。作品の番号にない 0 を使う（前の版のアプリも、知らない番号の分はそのまま残すので消えない） */
export const COMMON_ID = '0'
/** buttons.json は、今の作品と共通の指定の両方が書くので、1 つずつ順に合わせる（同時に行うと、ファイルが 2 つできたり、片方が消えたりする） */
let buttonsQueue: Promise<unknown> = Promise.resolve()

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
  /** 取り直しが電波のせいで失敗した回数。変わるたびに、次のタップをもう一度待つ */
  const [retries, setRetries] = useState(0)

  const connect = useCallback(async (restoring: boolean) => {
    setConnecting(true)
    setFailed(false)
    // 前回のアカウントを Google に伝えて、アカウントを選ぶ画面を飛ばす
    const cached = read<Account | null>(ACCOUNT_KEY, null)
    setLoginHint(cached?.id ?? null)
    try {
      if (restoring) {
        // 前回のトークンが有効ならそれを使う（サードパーティ Cookie を止めるブラウザでは、無言の再取得が失敗するため）
        if (!restoreStoredToken()) await getAccessToken(false)
        else if (cached?.id && hasKnownFolder()) {
          // 作品を切り替えてページを読み直しただけ。アカウントもフォルダーも確かめ済みなので、聞き直さない
          setAccount(cached)
          return
        }
      } else {
        await getAccessToken(true)
        forgetIds() // 前と違うアカウントが選ばれたかもしれない
      }
      await ensureFolder()
      const info = await fetchUserInfo()
      setSession(true)
      // 名前を取れなかっただけなら、前回の分を使い続ける
      const next = info ? { id: info.id, name: info.name, avatarUrl: info.picture } : (cached ?? { name: null, avatarUrl: null })
      write(ACCOUNT_KEY, next)
      setNeedsReauth(false)
      setAccount(next)
    } catch (e) {
      // 電波がないだけなら、ログインを取り消さない（お気に入りは端末の中の分を使う）
      if (hasSession() && (isNetworkError(e) || navigator.onLine === false)) {
        setRetries((n) => n + 1)
        setFailed(!restoring)
        return
      }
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

  // 使っている間にトークンが切れて（1 時間ほど）、無言では取り直せなかった時も、次のタップで取り直す
  useEffect(() => {
    setAuthLostHandler(() => setNeedsReauth(true))
    return () => setAuthLostHandler(null)
  }, [])

  // 電波がなくて復元できなかった時は、つながったら復元する
  useEffect(() => {
    if (account) return
    const onOnline = () => {
      if (hasSession()) void connect(true)
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [account, connect])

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
  }, [needsReauth, retries, connect])

  const login = useCallback(() => void connect(false), [connect])
  const signOut = useCallback(() => {
    signOutDrive()
    write(ACCOUNT_KEY, null)
    setLoginHint(null)
    setNeedsReauth(false)
    setAccount(null)
  }, [])

  return { account, needsReauth, connecting, failed, login, signOut }
}

/**
 * ドライブと合わせる処理（task）を、1 つずつ順に行う。行っている間に何度頼まれても、終わった後の 1 回にまとめる。
 * ログインした時（開いた時）と、電波が戻った時にも行う。
 */
function useDriveSync(enabled: boolean, task: () => Promise<void>) {
  /** ドライブと通信している（砂時計を出す） */
  const [syncing, setSyncing] = useState(false)
  const [syncFailed, setSyncFailed] = useState(false)
  const busy = useRef(false)
  const again = useRef(false)

  const sync = useCallback(async () => {
    again.current = true
    if (busy.current) return
    busy.current = true
    setSyncing(true)
    setSyncFailed(false)
    try {
      while (again.current) {
        again.current = false
        await task()
      }
    } catch (e) {
      console.error('[drive]', e)
      setSyncFailed(true)
    } finally {
      busy.current = false
      setSyncing(false)
    }
  }, [task])

  useEffect(() => {
    if (!enabled) return
    const start = () => void sync()
    start()
    window.addEventListener('online', start)
    return () => window.removeEventListener('online', start)
  }, [enabled, sync])

  return { sync, syncing, syncFailed }
}

/** 端末に保存してあるお気に入り */
function storedFavorites(): Favorite[] {
  const saved = read<Favorite[]>(FAVORITES_KEY, [])
  return Array.isArray(saved) ? mergeFavorites(saved, []) : []
}

/**
 * お気に入り。いつも端末の中に持ち、ログイン中は Google ドライブの ScratchPlayer/favorites.json と合わせる。
 */
export function useFavorites(loggedIn: boolean) {
  const [list, setList] = useState<Favorite[]>(storedFavorites)
  const listRef = useRef(list)

  const apply = useCallback((next: Favorite[]) => {
    // 別のタブや、「戻る」で戻る前の画面で入れた分を消さないよう、いつも端末に保存してある分と合わせてから書く
    const merged = mergeFavorites(next, storedFavorites())
    listRef.current = merged
    setList(merged)
    write(FAVORITES_KEY, merged)
  }, [])

  const task = useCallback(
    () =>
      syncJson(FAVORITES_FILE, (raw) => {
        const items = (raw as { items?: Favorite[] } | null)?.items
        const remote = Array.isArray(items) ? items : []
        const merged = mergeFavorites(mergeFavorites(listRef.current, storedFavorites()), remote)
        if (!sameFavorites(merged, listRef.current)) apply(merged)
        return sameFavorites(merged, remote) ? null : { version: 1, items: merged }
      }),
    [apply],
  )
  const { sync, syncing, syncFailed } = useDriveSync(loggedIn, task)

  const toggle = useCallback(
    (project: ProjectRef) => {
      apply(toggleFavorite(listRef.current, project, Date.now()))
      if (loggedIn) void sync()
    },
    [apply, loggedIn, sync],
  )

  return { list, syncing, syncFailed, toggle }
}

/**
 * 作品ごとのボタンの指定（割り当て・足したボタン・動かした場所）。
 * 端末の中に持ち、ログイン中は Google ドライブの ScratchPlayer/buttons.json と合わせる（新しいほうを採る）。
 */
export function useProjectConfig(id: string | null, loggedIn: boolean) {
  const [config, setConfig] = useState<ProjectConfig>(() => loadProjectConfig(id ?? ''))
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

  const task = useCallback(async () => {
    if (!id) return
    const run = () => syncJson(BUTTONS_FILE, (raw) => {
      const saved = (raw as { projects?: Record<string, unknown> } | null)?.projects
      const projects = saved && typeof saved === 'object' ? saved : {}
      const remote = normalizeProjectConfig(projects[id])
      if (remote.updatedAt > ref.current.updatedAt) apply(remote)
      // ほかの端末の分はそのまま残し、この端末のほうが新しい作品の分だけ差し替える
      const merged = mergeProjectConfigs(projects, { ...loadAllProjectConfigs(), [id]: ref.current })
      return merged && { version: 1, projects: merged }
    })
    const next = buttonsQueue.then(run, run)
    buttonsQueue = next.catch(() => {})
    await next
  }, [id, apply])
  const enabled = loggedIn && id !== null
  const { sync, syncing, syncFailed } = useDriveSync(enabled, task)

  // ログアウトしたら、保存の予約も取り消す
  useEffect(() => () => window.clearTimeout(timer.current), [enabled])

  const change = useCallback(
    (next: ProjectConfig) => {
      apply({ ...next, updatedAt: Date.now() })
      if (!enabled) return
      // 文字を打つたび・ボタンを動かすたびに保存しないよう、手が止まってから保存する
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => void sync(), 1500)
    },
    [apply, enabled, sync],
  )

  return { config, change, syncing, syncFailed }
}
