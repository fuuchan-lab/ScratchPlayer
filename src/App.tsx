import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { AdBanner } from './components/AdBanner'
import { Controls, type EditHandlers, type TrackpadHandlers } from './components/Controls'
import { CloseIcon, FlagIcon, GearIcon, GoIcon, HeartIcon, Hourglass, SearchIcon, SpeakerIcon, StopIcon } from './components/Icons'
import { SearchPanel } from './components/SearchPanel'
import { FavoritesSheet, InfoSheet, SettingsSheet } from './components/Sheets'
import { isFavorite, type ProjectRef } from './favorites'
import { COMMON_ID, useFavorites, useGoogleAuth, useProjectConfig } from './hooks'
import { t } from './i18n'
import { buildLayout, detectKeys, parseExtraKeys, toDomKey, withCommonKeys } from './keys'
import { createPauser, type Pauser } from './pause'
import { parseProjectId } from './projectId'
import {
  addScratchAssets,
  limitResolution,
  releaseProjectLoad,
  startProjectLoad,
  NotFoundError,
  type ProjectMeta,
  type ScaffoldingInstance,
} from './scratch'
import { addHistory, loadSettings, saveSettings, type Pos, type Settings } from './store'
import { isolateStageTouches } from './touch'

type Phase =
  | { name: 'idle' }
  | { name: 'loading'; message: string }
  | { name: 'ready' }
  | { name: 'running' }
  | { name: 'error'; message: string }

type SheetName = 'favorites' | 'settings' | 'info' | null

/** これより長く裏に置いていたら、戻った時に読み直す */
const LONG_AWAY_MS = 3 * 60 * 60 * 1000
const RELOADED_KEY = 'scratchplayer:reloaded-at'

/** ページを読み直す。読み直しても直らない時に繰り返さないよう、直前に読み直していたら何もしない */
function reloadOnce() {
  try {
    const last = Number(sessionStorage.getItem(RELOADED_KEY) ?? 0)
    if (Date.now() - last < 20_000) return
    sessionStorage.setItem(RELOADED_KEY, String(Date.now()))
  } catch {
    // 保存できない時も、読み直しはする
  }
  location.reload()
}

function applySettings(scaffolding: ScaffoldingInstance, settings: Settings) {
  scaffolding.vm.setFramerate?.(settings.fps60 ? 60 : 30)
  scaffolding.vm.setInterpolation?.(settings.interpolation)
  scaffolding.renderer.setUseHighQualityRender?.(settings.hqPen)
  if (scaffolding.audioEngine) scaffolding.audioEngine.inputNode.gain.value = settings.muted ? 0 : 1
}

/** id は、アドレス（?id=番号）で指定された作品。なければ番号の入力を待つ */
export function App({ id }: { id: string | null }) {
  const stageRef = useRef<HTMLDivElement>(null)
  const engine = useRef<ScaffoldingInstance | null>(null)
  const pauser = useRef<Pauser | null>(null)
  const started = useRef(false)
  /** 実行部品が最後に 1 コマ進んだ時刻 */
  const stepAt = useRef(0)
  const everStarted = useRef(false)
  const watchRef = useRef<() => void>(() => {})
  const watchTimer = useRef<number | undefined>(undefined)
  /** 遊んでいる最中か（スタートからストップまで） */
  const [playing, setPlaying] = useState(false)
  const [phase, setPhase] = useState<Phase>(id ? { name: 'loading', message: t('loadingEngine') } : { name: 'idle' })
  const [meta, setMeta] = useState<ProjectMeta | null>(null)
  const [detected, setDetected] = useState<Set<string>>(() => new Set())
  const [settings, setSettings] = useState<Settings>(loadSettings)
  const [sheet, setSheet] = useState<SheetName>(null)
  const [address, setAddress] = useState(id ?? '')
  const [badAddress, setBadAddress] = useState(false)
  /** 作品を探している（アドレスバーとメニューバーの間が、検索の画面になる） */
  const [searching, setSearching] = useState(false)
  /** 欄に入れている言葉と、実際に探している言葉 */
  const [queryText, setQueryText] = useState('')
  const [query, setQuery] = useState('')
  /** ボタンの追加・移動をしている */
  const [editing, setEditing] = useState(false)
  const [newKey, setNewKey] = useState('')
  /** マウスパッド・マウスのボタンを使っている時に、ポインターがステージのどこにあるかを見せる印 */
  const cursorRef = useRef<HTMLSpanElement>(null)
  const settingsRef = useRef(settings)
  /** ステージに最後に触れた場所（画面の座標）。マウスのボタンは、ここを押したことにする */
  const lastTouch = useRef<{ x: number; y: number } | null>(null)

  const auth = useGoogleAuth()
  // トークンの取り直しを待っている間は、ドライブと合わせない（端末の中の分を使う）
  const driveReady = auth.account !== null && !auth.needsReauth
  const favorites = useFavorites(driveReady)
  const buttons = useProjectConfig(id, driveReady)
  const { config, change: changeConfig } = buttons
  /** 全作品共通の A〜D の指定 */
  const common = useProjectConfig(COMMON_ID, driveReady)

  // 読み込み。実行部品はページに 1 つしか置けないので、1 回だけ動かす（別の作品へは、ページを読み直して移る）
  useEffect(() => {
    if (!id || started.current) return
    started.current = true
    void (async () => {
      try {
        // 実行部品・題名・作品のデータは、同時に取りに行っている（main.tsx で開始済み）
        const load = startProjectLoad(id)
        const projectMeta = await load.meta
        setMeta(projectMeta)
        document.title = projectMeta.title ? `${projectMeta.title} — S-Player` : 'S-Player for Scratch'
        addHistory({ id, title: projectMeta.title, author: projectMeta.author, image: projectMeta.image, at: Date.now() })

        setPhase({ name: 'loading', message: t('loadingProject') })
        const [engineModule, data] = await Promise.all([load.engine, load.data])
        releaseProjectLoad(id)
        setDetected(detectKeys(data))

        const scaffolding = new engineModule.Scaffolding()
        scaffolding.setup()
        limitResolution(scaffolding, () => settingsRef.current.hqPen)
        scaffolding.appendTo(stageRef.current!)
        scaffolding.setAccentColor('#5b4ee0')
        addScratchAssets(scaffolding)
        // クラウド変数（ハイスコアなど）は、この端末の中に保存する
        scaffolding.addCloudProvider(new engineModule.CloudVariables.LocalStorageProvider(`scratchplayer:cloud:${id}`))
        applySettings(scaffolding, settingsRef.current)
        // iPhone は、本体の消音スイッチが入っていると Web の音が鳴らない。「再生」の扱いにすると鳴る（対応しているブラウザーだけ）
        const audioSession = (navigator as { audioSession?: { type: string } }).audioSession
        if (audioSession) audioSession.type = 'playback'
        // 絵と音は数百個あることもある。進み具合の表示は、1 コマに 1 回だけ描き直す
        let progress: [number, number] | null = null
        scaffolding.vm.runtime.on('ASSET_PROGRESS', (finished, total) => {
          const scheduled = progress !== null
          progress = [finished, total]
          if (scheduled) return
          requestAnimationFrame(() => {
            const [done, all] = progress!
            progress = null
            setPhase((p) => (p.name === 'loading' ? { name: 'loading', message: `${t('loadingAssets')} ${done} / ${all}` } : p))
          })
        })
        // 実行部品が動いている印。1 コマ進むたびに時刻を控える（だんまりの見張りに使う）
        scaffolding.vm.runtime.on('AFTER_EXECUTE', () => {
          stepAt.current = performance.now()
        })
        pauser.current = createPauser(scaffolding)
        engine.current = scaffolding

        await scaffolding.loadProject(data)
        setPhase({ name: 'ready' })
      } catch (err) {
        console.error(err)
        setPhase({ name: 'error', message: err instanceof NotFoundError ? t('errNotFound') : t('errNetwork') })
      }
    })()
  }, [id])

  // 音は、画面に触れた時でないと出し始められない。ほかのアプリに切り替えた後などに止まることもあるので、
  // どこに触れた時でも、止まっていれば動かし直す
  useEffect(() => {
    const resume = () => {
      const context = engine.current?.audioEngine?.audioContext
      if (context && context.state !== 'running') void context.resume()
    }
    document.addEventListener('pointerdown', resume, true)
    document.addEventListener('touchend', resume, true)
    return () => {
      document.removeEventListener('pointerdown', resume, true)
      document.removeEventListener('touchend', resume, true)
    }
  }, [])

  // 長い間ほかのアプリの裏に置くと、端末が描画や実行を止めてしまい、戻ってもボタンが効かなくなることがある。
  // その時は、ページを読み直して元に戻す（同じ作品が開く）
  useEffect(() => {
    const stage = stageRef.current
    let hiddenAt: number | null = document.visibilityState === 'hidden' ? Date.now() : null
    let lost = false
    const onLost = () => {
      lost = true
      if (document.visibilityState === 'visible') reloadOnce()
    }
    const onShow = () => {
      if (document.visibilityState !== 'visible') {
        hiddenAt ??= Date.now()
        // 見ていない間は、実行・描画・音を止める。戻ったら続きから動かす
        window.clearTimeout(watchTimer.current)
        pauser.current?.pause()
        return
      }
      const away = hiddenAt === null ? 0 : Date.now() - hiddenAt
      hiddenAt = null
      pauser.current?.resume()
      if (lost || away >= LONG_AWAY_MS) reloadOnce()
      else if (away > 0) watchRef.current()
    }
    // 描画（WebGL）を端末に取り上げられた時。このイベントは親に伝わらないので、取り込みの段階で受ける
    stage?.addEventListener('webglcontextlost', onLost, true)
    document.addEventListener('visibilitychange', onShow)
    window.addEventListener('pageshow', onShow)
    return () => {
      stage?.removeEventListener('webglcontextlost', onLost, true)
      document.removeEventListener('visibilitychange', onShow)
      window.removeEventListener('pageshow', onShow)
    }
  }, [])

  // 画面の大きさが変わったら、ステージの大きさを合わせ直す
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const observer = new ResizeObserver(() => {
      // 検索の間はステージを隠している。大きさ 0 に合わせると、描く場所を無駄に作り直すことになる
      if (el.clientWidth > 0) engine.current?.relayout()
    })
    observer.observe(el)
    const release = isolateStageTouches(el)
    return () => {
      observer.disconnect()
      release()
    }
  }, [])

  // 遊んでいる間は、画面が暗くならないようにする。ストップしたら、電池のために元に戻す
  useEffect(() => {
    if (!playing || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let cancelled = false
    const request = () => {
      if (document.visibilityState !== 'visible') return
      navigator.wakeLock
        .request('screen')
        .then((l) => {
          if (cancelled) void l.release()
          else lock = l
        })
        .catch(() => {})
    }
    request()
    document.addEventListener('visibilitychange', request)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', request)
      void lock?.release()
    }
  }, [playing])

  const loaded = phase.name === 'ready' || phase.name === 'running'

  const greenFlag = () => {
    const scaffolding = engine.current
    if (!scaffolding || !loaded) return
    // スマホは、画面に触れた時でないと音を出し始められない
    void scaffolding.audioEngine?.audioContext.resume()
    scaffolding.greenFlag()
    everStarted.current = true
    watch()
    setPhase({ name: 'running' })
    setPlaying(true)
  }

  /** 実行部品が動いているかを少し後で確かめ、止まったままならページを読み直す（1 度スタートした後だけ） */
  const watch = () => {
    if (!everStarted.current) return
    const at = performance.now()
    window.clearTimeout(watchTimer.current)
    watchTimer.current = window.setTimeout(() => {
      if (document.visibilityState === 'visible' && stepAt.current < at) reloadOnce()
    }, 1500)
  }
  useEffect(() => {
    watchRef.current = watch
  })

  const stop = () => {
    engine.current?.stopAll()
    setPlaying(false)
    watch()
  }

  const buzz = () => {
    if (settingsRef.current.vibrate) navigator.vibrate?.(8)
  }

  const press = useCallback((key: string, down: boolean) => {
    engine.current?.vm.postIOData('keyboard', { ...toDomKey(key), isDown: down })
    if (down) buzz()
  }, [])

  /**
   * ポインターの印を動かす。遊んでいる最中に何度も呼ばれるので、画面全体を描き直さず、印の位置だけを直接書き換える
   */
  const showCursor = useCallback((x: number, y: number) => {
    const el = cursorRef.current
    if (!el) return
    el.style.transform = `translate(${x}px, ${y}px)`
    el.hidden = false
  }, [])

  /** ポインターを (dx, dy) だけ動かして、作品に伝える（ステージの外には出さない）。button があれば、押す・離すも伝える */
  const pointer = useCallback(
    (dx: number, dy: number, button?: { button: number; isDown: boolean }) => {
      const canvas = stageRef.current?.querySelector('canvas')
      if (!engine.current || !canvas) return
      const rect = canvas.getBoundingClientRect()
      const wrap = stageRef.current!.getBoundingClientRect()
      // まだステージに触れていなければ、真ん中から始める
      const at = lastTouch.current ?? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      const x = Math.min(Math.max(at.x + dx - rect.left, 0), rect.width)
      const y = Math.min(Math.max(at.y + dy - rect.top, 0), rect.height)
      lastTouch.current = { x: rect.left + x, y: rect.top + y }
      engine.current.vm.postIOData('mouse', { x, y, canvasWidth: rect.width, canvasHeight: rect.height, ...button })
      showCursor(rect.left - wrap.left + x, rect.top - wrap.top + y)
    },
    [showCursor],
  )

  const mouse = useCallback(
    (button: number, isDown: boolean) => {
      pointer(0, 0, { button, isDown })
      if (isDown) buzz()
    },
    [pointer],
  )

  /** マウスパッド: なぞった分だけポインターを動かす。軽くタップすると、その場所をクリックする */
  const trackpad: TrackpadHandlers = useMemo(() => {
    // 小さいパッドでステージの端から端まで届くよう、指の動きより大きく動かす
    const SPEED = 2.4
    return {
      onMove: (dx, dy) => pointer(dx * SPEED, dy * SPEED),
      onTap: () => {
        mouse(0, true)
        window.setTimeout(() => mouse(0, false), 90)
      },
    }
  }, [mouse, pointer])

  /** ステージを直接さわった時: その場所を覚え、ポインターの印は消す（指で直接押しているので要らない） */
  const rememberTouch = useCallback((e: { clientX: number; clientY: number }) => {
    lastTouch.current = { x: e.clientX, y: e.clientY }
    if (cursorRef.current) cursorRef.current.hidden = true
  }, [])

  const changeSettings = (next: Settings) => {
    const qualityChanged = next.hqPen !== settings.hqPen
    settingsRef.current = next
    setSettings(next)
    saveSettings(next)
    if (!engine.current) return
    // 描画の細かさは settingsRef を見て決まる。先に大きさを合わせてから、ペンの細かさを決め直す
    if (qualityChanged) engine.current.relayout()
    applySettings(engine.current, next)
  }

  // ボタンの追加・移動
  const edit: EditHandlers | null = useMemo(
    () =>
      editing
        ? {
            onMove: (key: string, pos: Pos) => changeConfig({ ...config, pos: { ...config.pos, [key]: pos } }),
            onRemove: (key: string) => {
              const pos = { ...config.pos }
              delete pos[`k:${key}`]
              changeConfig({ ...config, custom: config.custom.filter((k) => k !== key), pos })
            },
          }
        : null,
    [editing, changeConfig, config],
  )

  const addKeys = (e: FormEvent) => {
    e.preventDefault()
    const added = parseExtraKeys(newKey).filter((k) => !config.custom.includes(k))
    if (added.length === 0) return
    // 新しいボタンは、真ん中あたりに少しずつずらして置く（そこから好きな場所へ動かす）
    const pos = { ...config.pos }
    added.forEach((k, i) => {
      const n = config.custom.length + i
      pos[`k:${k}`] = { x: 0.3 + 0.2 * (n % 3), y: 0.3 + 0.2 * (Math.floor(n / 3) % 3) }
    })
    changeConfig({ ...config, custom: [...config.custom, ...added], pos })
    setNewKey('')
  }

  // ページごと移る（実行部品をまっさらな状態で始めるため）
  const open = (next: string) => {
    location.href = `./?id=${next}`
  }

  const submitAddress = (e: FormEvent) => {
    e.preventDefault()
    const next = parseProjectId(searching ? queryText : address)
    if (next) open(next)
    else if (searching) {
      setQuery(queryText.trim())
      // 文字のキーボードを閉じて、結果を広く見せる
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    }
    else setBadAddress(true)
  }

  /** 10 桁の番号を入れ終えた時は、ボタンを押さなくても読み込む（番号だけでも、URL の中でも） */
  const changeAddress = (text: string) => {
    setAddress(text)
    setBadAddress(false)
    const next = parseProjectId(text)
    if (next && next.length === 10 && next !== id) open(next)
  }

  /** 番号や作品の URL を貼り付けた時も、そのまま読み込む（古い作品は番号が 10 桁より短い） */
  const pasteAddress = (text: string) => {
    const next = parseProjectId(text)
    if (next && next !== id) open(next)
  }

  const layout = useMemo(() => buildLayout(detected, withCommonKeys(config, common.config)), [detected, config, common.config])
  const current: ProjectRef | null = useMemo(
    () => (id && meta ? { id, title: meta.title, author: meta.author, image: meta.image } : null),
    [id, meta],
  )
  const currentIsFavorite = id !== null && isFavorite(favorites.list, id)

  return (
    <div className={`console${searching ? ' searching' : ''}`}>
      <form className="addr" onSubmit={submitAddress}>
        {/* 作品を探す画面を開く・閉じる。開いている間、右の欄は探す言葉を入れる欄になる */}
        <button
          type="button"
          className={`addr-go${searching ? ' on' : ''}`}
          aria-label={searching ? t('searchClose') : t('search')}
          aria-pressed={searching}
          onClick={() => {
            setBadAddress(false)
            // 探している間は、作品を止める（音も止まる）。戻ったらスタートで始め直す
            if (!searching) stop()
            setSearching(!searching)
          }}
        >
          {searching ? <CloseIcon /> : <SearchIcon />}
        </button>
        <label className="addr-box">
          {!searching && (
            <span className="addr-prefix" aria-hidden="true">
              projects/
            </span>
          )}
          {searching ? (
            <input
              key="search"
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-label={t('search')}
              placeholder={t('searchPlaceholder')}
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              onPaste={(e) => pasteAddress(e.clipboardData.getData('text'))}
            />
          ) : (
            <input
              key="address"
              type="text"
              inputMode="numeric"
              enterKeyHint="go"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-label={t('addrLabel')}
              placeholder={t('addrPlaceholder')}
              value={address}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => changeAddress(e.target.value)}
              onPaste={(e) => pasteAddress(e.clipboardData.getData('text'))}
            />
          )}
        </label>
        <button type="submit" className="addr-go" aria-label={searching ? t('search') : t('go')} disabled={!searching && address.trim() === ''}>
          <GoIcon />
        </button>
      </form>
      {badAddress && (
        <p className="addr-error" role="alert">
          {t('badId')}
        </p>
      )}

      {searching && <SearchPanel key={query} query={query} onOpen={open} />}

      <div className="bezel">
        <div className="stage-wrap" onPointerDownCapture={rememberTouch} onPointerMoveCapture={rememberTouch}>
          <div className="stage" ref={stageRef} />
          <span className="cursor" ref={cursorRef} hidden />
          {phase.name === 'idle' && (
            <div className="overlay overlay-idle">
              <img src="./icon-192.png" alt="" width="72" height="72" />
              <p>{t('welcome')}</p>
              <p className="overlay-hint">{t('welcomeHint')}</p>
            </div>
          )}
          {phase.name === 'loading' && (
            <div className="overlay">
              <Hourglass />
              <p>{phase.message}</p>
            </div>
          )}
          {phase.name === 'ready' && (
            <button type="button" className="overlay overlay-start" onClick={greenFlag}>
              <span className="start-flag">
                <FlagIcon size={48} />
              </span>
              <span>{t('tapToStart')}</span>
            </button>
          )}
          {phase.name === 'error' && (
            <div className="overlay">
              <p>{phase.message}</p>
              <button type="button" className="btn" onClick={() => location.reload()}>
                {t('retry')}
              </button>
            </div>
          )}
        </div>
        <div className="caption-row">
          {current && (
            <button
              type="button"
              className={`caption-heart${currentIsFavorite ? ' on' : ''}`}
              aria-label={t('favToggle')}
              aria-pressed={currentIsFavorite}
              onClick={() => favorites.toggle(current)}
            >
              <HeartIcon filled={currentIsFavorite} size={22} />
            </button>
          )}
          <button type="button" className="caption" disabled={!meta} onClick={() => setSheet('info')}>
            <span className="caption-title">{meta ? meta.title || `#${id}` : t('appName')}</span>
            {meta?.author && <span className="caption-author">{meta.author}</span>}
          </button>
        </div>
      </div>

      <Controls layout={layout} custom={config.custom} pos={config.pos} edit={edit} press={press} mouse={mouse} trackpad={trackpad} />

      <div className="bottom-dock">
        <AdBanner />
        {editing ? (
          <form className="editbar" onSubmit={addKeys}>
            <input
              type="text"
              value={newKey}
              placeholder={t('addKeyHint')}
              aria-label={t('addKey')}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              onChange={(e) => setNewKey(e.target.value)}
            />
            <button type="submit" className="btn btn-small" disabled={parseExtraKeys(newKey).length === 0}>
              {t('addKey')}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => changeConfig({ ...config, custom: [], pos: {} })}
            >
              {t('resetButtons')}
            </button>
            <button type="button" className="btn btn-small" onClick={() => setEditing(false)}>
              {t('done')}
            </button>
          </form>
        ) : (
          <>
            <nav className="bottom-nav">
              <button type="button" className="nav-item" disabled={!loaded} onClick={greenFlag}>
                <FlagIcon />
                <span>{t('navStart')}</span>
              </button>
              <button type="button" className="nav-item" disabled={!loaded} onClick={stop}>
                <StopIcon />
                <span>{t('navStop')}</span>
              </button>
              <button
                type="button"
                className="nav-item"
                aria-pressed={!settings.muted}
                onClick={() => changeSettings({ ...settings, muted: !settings.muted })}
              >
                <SpeakerIcon muted={settings.muted} />
                <span>{settings.muted ? t('navSoundOff') : t('navSoundOn')}</span>
              </button>
              <button type="button" className="nav-item" onClick={() => setSheet('favorites')}>
                <span className="nav-icon-wrap">
                  <HeartIcon filled={currentIsFavorite} />
                  {(favorites.syncing || buttons.syncing) && <span className="nav-busy" />}
                </span>
                <span>{t('navFavorites')}</span>
              </button>
              <button type="button" className="nav-item" onClick={() => setSheet('settings')}>
                <GearIcon />
                <span>{t('navSettings')}</span>
              </button>
            </nav>
            <div data-appver />
          </>
        )}
      </div>

      {sheet === 'favorites' && (
        <FavoritesSheet
          current={current}
          favorites={favorites.list}
          isCurrentFavorite={currentIsFavorite}
          syncing={favorites.syncing}
          syncFailed={favorites.syncFailed}
          auth={auth}
          onToggle={favorites.toggle}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'settings' && (
        <SettingsSheet
          hasProject={id !== null}
          settings={settings}
          config={config}
          auth={auth}
          onSettings={changeSettings}
          common={common.config}
          onCommon={common.change}
          syncing={buttons.syncing || common.syncing}
          syncFailed={buttons.syncFailed || common.syncFailed}
          onConfig={changeConfig}
          onEdit={() => {
            setSheet(null)
            setEditing(true)
          }}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'info' && id && meta && <InfoSheet id={id} meta={meta} onClose={() => setSheet(null)} />}
    </div>
  )
}
