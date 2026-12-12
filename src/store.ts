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

/** 作品ごとのボタンの指定（空は自動） */
export interface ProjectConfig {
  padMode: 'auto' | 'arrows' | 'wasd'
  keyA: string
  keyB: string
  extra: string
}

const HISTORY_KEY = 'scratchplayer:history'
const SETTINGS_KEY = 'scratchplayer:settings'
const HISTORY_MAX = 30

const DEFAULT_SETTINGS: Settings = { fps60: false, interpolation: false, hqPen: false, vibrate: true, muted: false }

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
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
  return { padMode: 'auto', keyA: '', keyB: '', extra: '', ...read<Partial<ProjectConfig>>(`scratchplayer:proj:${id}`, {}) }
}

export function saveProjectConfig(id: string, config: ProjectConfig) {
  write(`scratchplayer:proj:${id}`, config)
}
