import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent } from 'react'
import { AdBanner } from './components/AdBanner'
import { Controls } from './components/Controls'
import { FlagIcon, GearIcon, GoIcon, HeartIcon, Hourglass, StopIcon } from './components/Icons'
import { FavoritesSheet, InfoSheet, SettingsSheet } from './components/Sheets'
import { isFavorite, type ProjectRef } from './favorites'
import { useFavorites, useGoogleAuth } from './hooks'
import { t } from './i18n'
import { buildLayout, detectKeys, toDomKey, type DetectedKeys } from './keys'
import { parseProjectId } from './projectId'
import {
  addScratchAssets,
  fetchMeta,
  fetchProjectData,
  loadEngine,
  NotFoundError,
  type ProjectMeta,
  type ScaffoldingInstance,
} from './scratch'
import {
  addHistory,
  loadProjectConfig,
  loadSettings,
  saveProjectConfig,
  saveSettings,
  type ProjectConfig,
  type Settings,
} from './store'

type Phase =
  | { name: 'idle' }
  | { name: 'loading'; message: string }
  | { name: 'ready' }
  | { name: 'running' }
  | { name: 'error'; message: string }

type SheetName = 'favorites' | 'settings' | 'info' | null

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
  const started = useRef(false)
  const [phase, setPhase] = useState<Phase>(id ? { name: 'loading', message: t('loadingEngine') } : { name: 'idle' })
  const [meta, setMeta] = useState<ProjectMeta | null>(null)
  const [detected, setDetected] = useState<DetectedKeys>({ keys: new Set(), unknown: false })
  const [settings, setSettings] = useState<Settings>(loadSettings)
  const [config, setConfig] = useState<ProjectConfig>(() => loadProjectConfig(id ?? ''))
  const [sheet, setSheet] = useState<SheetName>(null)
  const [address, setAddress] = useState(id ?? '')
  const [badAddress, setBadAddress] = useState(false)
  /** マウスのボタンを押している間、ステージのどこを押しているかを見せる印 */
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null)
  const settingsRef = useRef(settings)
  /** ステージに最後に触れた場所（画面の座標）。マウスのボタンは、ここを押したことにする */
  const lastTouch = useRef<{ x: number; y: number } | null>(null)

  const auth = useGoogleAuth()
  const favorites = useFavorites(auth.account !== null)

  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

  // 読み込み。実行部品はページに 1 つしか置けないので、1 回だけ動かす（別の作品へは、ページを読み直して移る）
  useEffect(() => {
    if (!id || started.current) return
    started.current = true
    void (async () => {
      try {
        const [engineModule, projectMeta] = await Promise.all([loadEngine(), fetchMeta(id)])
        setMeta(projectMeta)
        document.title = projectMeta.title ? `${projectMeta.title} — ScratchPlayer` : 'ScratchPlayer'
        addHistory({ id, title: projectMeta.title, author: projectMeta.author, image: projectMeta.image, at: Date.now() })

        setPhase({ name: 'loading', message: t('loadingProject') })
        const data = await fetchProjectData(id, projectMeta.token)
        setDetected(detectKeys(data))

        const scaffolding = new engineModule.Scaffolding()
        scaffolding.setup()
        scaffolding.appendTo(stageRef.current!)
        scaffolding.setAccentColor('#5b4ee0')
        addScratchAssets(scaffolding)
        // クラウド変数（ハイスコアなど）は、この端末の中に保存する
        scaffolding.addCloudProvider(new engineModule.CloudVariables.LocalStorageProvider(`scratchplayer:cloud:${id}`))
        applySettings(scaffolding, settingsRef.current)
        scaffolding.vm.runtime.on('ASSET_PROGRESS', (finished, total) => {
          setPhase((p) =>
            p.name === 'loading' ? { name: 'loading', message: `${t('loadingAssets')} ${finished} / ${total}` } : p,
          )
        })
        engine.current = scaffolding

        await scaffolding.loadProject(data)
        setPhase({ name: 'ready' })
      } catch (err) {
        console.error(err)
        setPhase({ name: 'error', message: err instanceof NotFoundError ? t('errNotFound') : t('errNetwork') })
      }
    })()
  }, [id])

  // 画面の大きさが変わったら、ステージの大きさを合わせ直す
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const observer = new ResizeObserver(() => engine.current?.relayout())
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // 遊んでいる間は、画面が暗くならないようにする
  const running = phase.name === 'running'
  useEffect(() => {
    if (!running || !('wakeLock' in navigator)) return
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
  }, [running])

  const loaded = phase.name === 'ready' || phase.name === 'running'

  const greenFlag = () => {
    const scaffolding = engine.current
    if (!scaffolding || !loaded) return
    // スマホは、画面に触れた時でないと音を出し始められない
    void scaffolding.audioEngine?.audioContext.resume()
    scaffolding.greenFlag()
    setPhase({ name: 'running' })
  }

  const buzz = () => {
    if (settingsRef.current.vibrate) navigator.vibrate?.(8)
  }

  const press = useCallback((key: string, down: boolean) => {
    engine.current?.vm.postIOData('keyboard', { ...toDomKey(key), isDown: down })
    if (down) buzz()
  }, [])

  const mouse = useCallback((button: number, down: boolean) => {
    const canvas = stageRef.current?.querySelector('canvas')
    if (!engine.current || !canvas) return
    const rect = canvas.getBoundingClientRect()
    // まだステージに触れていなければ、真ん中を押したことにする
    const at = lastTouch.current ?? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    const x = Math.min(Math.max(at.x - rect.left, 0), rect.width)
    const y = Math.min(Math.max(at.y - rect.top, 0), rect.height)
    engine.current.vm.postIOData('mouse', { x, y, canvasWidth: rect.width, canvasHeight: rect.height, button, isDown: down })
    const wrap = stageRef.current!.getBoundingClientRect()
    setCursor(down ? { x: rect.left - wrap.left + x, y: rect.top - wrap.top + y } : null)
    if (down) buzz()
  }, [])

  const rememberTouch = (e: PointerEvent) => {
    lastTouch.current = { x: e.clientX, y: e.clientY }
  }

  const changeSettings = (next: Settings) => {
    setSettings(next)
    saveSettings(next)
    if (engine.current) applySettings(engine.current, next)
  }

  const changeConfig = (next: ProjectConfig) => {
    setConfig(next)
    if (id) saveProjectConfig(id, next)
  }

  // ページごと移る（実行部品をまっさらな状態で始めるため）
  const open = (next: string) => {
    location.href = `./?id=${next}`
  }

  const submitAddress = (e: FormEvent) => {
    e.preventDefault()
    const next = parseProjectId(address)
    if (next) open(next)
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

  const layout = useMemo(() => buildLayout(detected, config), [detected, config])
  const current: ProjectRef | null = useMemo(
    () => (id && meta ? { id, title: meta.title, author: meta.author, image: meta.image } : null),
    [id, meta],
  )
  const currentIsFavorite = id !== null && isFavorite(favorites.list, id)

  return (
    <div className="console">
      <form className="addr" onSubmit={submitAddress}>
        <label className="addr-box">
          <span className="addr-prefix" aria-hidden="true">
            projects/
          </span>
          <input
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
        </label>
        <button type="submit" className="addr-go" aria-label={t('go')} disabled={address.trim() === ''}>
          <GoIcon />
        </button>
      </form>
      {badAddress && (
        <p className="addr-error" role="alert">
          {t('badId')}
        </p>
      )}

      <div className="bezel">
        <div className="stage-wrap" onPointerDownCapture={rememberTouch} onPointerMoveCapture={rememberTouch}>
          <div className="stage" ref={stageRef} />
          {cursor && <span className="cursor" style={{ left: cursor.x, top: cursor.y }} />}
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
        <button type="button" className="caption" disabled={!meta} onClick={() => setSheet('info')}>
          <span className="caption-title">{meta ? meta.title || `#${id}` : t('appName')}</span>
          {meta?.author && <span className="caption-author">{meta.author}</span>}
        </button>
      </div>

      <Controls layout={layout} press={press} mouse={mouse} />

      <div className="bottom-dock">
        <AdBanner />
        <nav className="bottom-nav">
          <button type="button" className="nav-item" disabled={!loaded} onClick={greenFlag}>
            <FlagIcon />
            <span>{t('navStart')}</span>
          </button>
          <button type="button" className="nav-item" disabled={!loaded} onClick={() => engine.current?.stopAll()}>
            <StopIcon />
            <span>{t('navStop')}</span>
          </button>
          <button type="button" className="nav-item" onClick={() => setSheet('favorites')}>
            <span className="nav-icon-wrap">
              <HeartIcon filled={currentIsFavorite} />
              {favorites.syncing && <span className="nav-busy" />}
            </span>
            <span>{t('navFavorites')}</span>
          </button>
          <button type="button" className="nav-item" onClick={() => setSheet('settings')}>
            <GearIcon />
            <span>{t('navSettings')}</span>
          </button>
        </nav>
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
          onConfig={changeConfig}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'info' && id && meta && <InfoSheet id={id} meta={meta} onClose={() => setSheet(null)} />}
    </div>
  )
}
