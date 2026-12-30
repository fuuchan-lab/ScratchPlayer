/** 端末（localStorage）に覚えておくもの: 遊んだ作品の履歴、設定、作品ごとのボタンの指定 */

export interface HistoryItem {
  id: string
  title: string
  author: string
  image: string
  at: number
}

export interface Settings {
  fps60: boolean
  interpolation: boolean
  hqPen: boolean
  vibrate: boolean
  muted: boolean
}

export interface Pos {
  x: number
  y: number
}

/**
 * 作品ごとのボタンの指定（空は自動）。
 * pos は、ボタンを動かした先。キーは 'dpad'・'trackpad'・'a'・'b'・'c'・'d'・'space'・'mouseL'・'mouseR'（元の場所からのずれ）と、
 * 足したボタン 'k:キー名'（中心の位置）。どちらも、ボタンの領域の幅・高さに対する割合で持つ（画面の大きさが違う端末でも同じ見た目になる）
 */
export interface ProjectConfig {
  padMode: 'auto' | 'arrows' | 'wasd'
  keyA: string
  keyB: string
  keyC: string
  keyD: string
  /** 足したボタンのキー */
  custom: string[]
  pos: Record<string, Pos>
  /** 最後に変えた時刻（端末どうしで、新しいほうを採る）。0 は、まだ何も変えていない */
  updatedAt: number
}

export const DEFAULT_PROJECT_CONFIG: ProjectConfig = {
  padMode: 'auto',
  keyA: '',
  keyB: '',
  keyC: '',
  keyD: '',
  custom: [],
  pos: {},
  updatedAt: 0,
}

/** 保存してあった値（端末・ドライブ）を、今の形に整える */
export function normalizeProjectConfig(raw: unknown): ProjectConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<ProjectConfig>
  const pos: Record<string, Pos> = {}
  if (r.pos && typeof r.pos === 'object') {
    for (const [key, value] of Object.entries(r.pos)) {
      if (value && Number.isFinite(value.x) && Number.isFinite(value.y)) pos[key] = { x: value.x, y: value.y }
    }
  }
  return {
    padMode: r.padMode === 'arrows' || r.padMode === 'wasd' ? r.padMode : 'auto',
    keyA: typeof r.keyA === 'string' ? r.keyA : '',
    keyB: typeof r.keyB === 'string' ? r.keyB : '',
    keyC: typeof r.keyC === 'string' ? r.keyC : '',
    keyD: typeof r.keyD === 'string' ? r.keyD : '',
    custom: Array.isArray(r.custom) ? r.custom.filter((k): k is string => typeof k === 'string') : [],
    pos,
    updatedAt: Number.isFinite(r.updatedAt) ? (r.updatedAt as number) : 0,
  }
}

const HISTORY_KEY = 'scratchplayer:history'
const SETTINGS_KEY = 'scratchplayer:settings'
const HISTORY_MAX = 30

const DEFAULT_SETTINGS: Settings = { fps60: false, interpolation: false, hqPen: false, vibrate: true, muted: false }

/** 端末から読む。無い・壊れている時は fallback */
export function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

/** 端末に保存する。null なら消す */
export function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // 保存できなくても遊べる
  }
}

export function loadHistory(): HistoryItem[] {
  const list = read<HistoryItem[]>(HISTORY_KEY, [])
  return Array.isArray(list) ? list : []
}

export function addHistory(item: HistoryItem) {
  write(HISTORY_KEY, [item, ...loadHistory().filter((h) => h.id !== item.id)].slice(0, HISTORY_MAX))
}

export function removeHistory(id: string): HistoryItem[] {
  const list = loadHistory().filter((h) => h.id !== id)
  write(HISTORY_KEY, list)
  return list
}

export function loadSettings(): Settings {
  return { ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(SETTINGS_KEY, {}) }
}

export function saveSettings(settings: Settings) {
  write(SETTINGS_KEY, settings)
}

export function loadProjectConfig(id: string): ProjectConfig {
  return normalizeProjectConfig(read<unknown>(`scratchplayer:proj:${id}`, null))
}

export function saveProjectConfig(id: string, config: ProjectConfig) {
  write(`scratchplayer:proj:${id}`, config)
}
