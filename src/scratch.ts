/**
 * Scratch の作品を取ってくる処理と、実行部品（TurboWarp scaffolding）の読み込み。
 * scaffolding は public/vendor に置いたビルド済みファイルを <script> で読み、window.Scaffolding として使う。
 */

export interface ScratchVM {
  postIOData(device: string, data: Record<string, unknown>): void
  setFramerate?(fps: number): void
  setInterpolation?(on: boolean): void
  runtime: { on(event: string, fn: (...args: number[]) => void): void }
}

export interface ScaffoldingInstance extends EventTarget {
  vm: ScratchVM
  renderer: { setUseHighQualityRender?(on: boolean): void }
  storage: {
    AssetType: Record<string, unknown>
    addWebStore(types: unknown[], url: (asset: { assetId: string; dataFormat: string }) => string): void
  }
  audioEngine?: { audioContext: AudioContext; inputNode: GainNode }
  setup(): void
  appendTo(el: HTMLElement): void
  relayout(): void
  loadProject(data: ArrayBuffer | Uint8Array): Promise<void>
  greenFlag(): void
  stopAll(): void
  setAccentColor(color: string): void
  addCloudProvider(provider: unknown): void
}

interface ScaffoldingModule {
  Scaffolding: new () => ScaffoldingInstance
  CloudVariables: { LocalStorageProvider: new (key: string) => unknown }
}

declare global {
  interface Window {
    Scaffolding?: ScaffoldingModule
  }
}

let enginePromise: Promise<ScaffoldingModule> | null = null

export function loadEngine(): Promise<ScaffoldingModule> {
  enginePromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `${import.meta.env.BASE_URL}vendor/scaffolding-min.js`
    script.onload = () => (window.Scaffolding ? resolve(window.Scaffolding) : reject(new Error('engine')))
    script.onerror = () => reject(new Error('engine'))
    document.head.appendChild(script)
  })
  return enginePromise
}

export interface ProjectMeta {
  title: string
  author: string
  instructions: string
  description: string
  image: string
  token: string
}

/** 作品が見つからない（共有されていない・存在しない） */
export class NotFoundError extends Error {}

/**
 * 作品の題名や、データを取るための合い言葉（project_token）を得る。
 * Scratch の API はほかのサイトから直接呼べないので、TurboWarp が開発者向けに案内している中継を使う。
 * https://docs.turbowarp.org/unshared-projects#developers
 */
export async function fetchMeta(id: string): Promise<ProjectMeta> {
  const res = await fetch(`https://trampoline.turbowarp.org/api/projects/${id}`)
  if (res.status === 404) throw new NotFoundError()
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const json = await res.json()
  return {
    title: String(json.title ?? ''),
    author: String(json.author?.username ?? ''),
    instructions: String(json.instructions ?? ''),
    description: String(json.description ?? ''),
    image: String(json.image ?? ''),
    token: String(json.project_token ?? ''),
  }
}

export async function fetchProjectData(id: string, token: string): Promise<ArrayBuffer> {
  const res = await fetch(`https://projects.scratch.mit.edu/${id}?token=${encodeURIComponent(token)}`)
  if (res.status === 404) throw new NotFoundError()
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.arrayBuffer()
}

export interface ProjectLoad {
  engine: Promise<ScaffoldingModule>
  meta: Promise<ProjectMeta>
  data: Promise<ArrayBuffer>
}

const loads = new Map<string, ProjectLoad>()

/**
 * 作品の読み込みを始める。実行部品（約 1.9MB）・題名・作品のデータを、待ち合わせずに同時に取りに行く。
 * ページを開いた直後（画面を描く前）に呼んでおき、あとから同じ番号で呼ぶと、進行中のものを受け取れる。
 */
export function startProjectLoad(id: string): ProjectLoad {
  let load = loads.get(id)
  if (!load) {
    const meta = fetchMeta(id)
    const data = meta.then((m) => fetchProjectData(id, m.token))
    // 失敗は、使う側（await するところ）で受ける。ここで「受け取り手のない失敗」として騒がれないようにしておく
    data.catch(() => {})
    load = { engine: loadEngine(), meta, data }
    load.engine.catch(() => {})
    loads.set(id, load)
  }
  return load
}

/**
 * 作品の絵や音の置き場所（Scratch の公式サーバー）を教える。
 * 取りに行くのは実行部品に任せる（ワーカーの中で、やり直し付きで並行して読む）。一度読んだものは、ブラウザーのキャッシュから読まれる。
 * 自前で端末に保存する方式も試したが、2 回目以降は変わらず、初回が遅くなることがあったので、やめた（2026-12 に計測）。
 */
export function addScratchAssets(scaffolding: ScaffoldingInstance) {
  const { storage } = scaffolding
  storage.addWebStore(
    [storage.AssetType.ImageVector, storage.AssetType.ImageBitmap, storage.AssetType.Sound],
    (asset) => `https://assets.scratch.mit.edu/internalapi/asset/${asset.assetId}.${asset.dataFormat}/get/`,
  )
}
