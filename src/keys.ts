/**
 * 作品が使っているキーを調べて、画面に出すボタンを決める。
 * キーの名前は Scratch のブロックと同じ（'space'、'up arrow'、'a'、'1'、'enter' など）。
 */

export type PadKind = 'arrows' | 'wasd'

/** 画面のボタンの割り当て */
export interface Layout {
  /** 十字キーが送るキー */
  pad: PadKind
  /** A・B・C・D ボタンが送るキー */
  a: string
  b: string
  c: string
  d: string
  /** そのほかに作品が使うキー（小さいボタンで並べる） */
  extras: string[]
}

/** 作品ごとの指定（空なら自動） */
export interface PadOptions {
  padMode?: 'auto' | PadKind
  keyA?: string
  keyB?: string
  keyC?: string
  keyD?: string
}

export const PAD_KEYS: Record<PadKind, { up: string; down: string; left: string; right: string }> = {
  arrows: { up: 'up arrow', down: 'down arrow', left: 'left arrow', right: 'right arrow' },
  wasd: { up: 'w', down: 's', left: 'a', right: 'd' },
}

const ARROWS = ['up arrow', 'down arrow', 'left arrow', 'right arrow']

/** 文字・数字・矢印・スペース・Enter 以外の、名前の付いたキー（TurboWarp の作品で使われる）。ブラウザーでの名前とキーコード */
const NAMED_KEYS: Record<string, [string, number]> = {
  backspace: ['Backspace', 8],
  delete: ['Delete', 46],
  shift: ['Shift', 16],
  'caps lock': ['CapsLock', 20],
  'scroll lock': ['ScrollLock', 145],
  control: ['Control', 17],
  escape: ['Escape', 27],
  insert: ['Insert', 45],
  home: ['Home', 36],
  end: ['End', 35],
  'page up': ['PageUp', 33],
  'page down': ['PageDown', 34],
}

const KNOWN_NAMES = new Set(['space', 'enter', 'any', ...ARROWS, ...Object.keys(NAMED_KEYS)])

function normalize(key: unknown): string | null {
  if (typeof key !== 'string' || key === '') return null
  // 実行部品と同じ扱い: 知らない言葉は、先頭の 1 文字のキー
  return KNOWN_NAMES.has(key) ? key : key[0] === ' ' ? 'space' : key[0].toLowerCase()
}

/** 作品の指定が空（読めない）ボタンには、全作品共通の指定を使う */
export function withCommonKeys(own: PadOptions, common: PadOptions): PadOptions {
  const pick = (name: 'keyA' | 'keyB' | 'keyC' | 'keyD') => (parseKeyName(own[name] ?? '') ? own[name] : common[name])
  return { padMode: own.padMode, keyA: pick('keyA'), keyB: pick('keyB'), keyC: pick('keyC'), keyD: pick('keyD') }
}

/** Scratch 3（project.json） */
function scanSb3(project: { targets: unknown[] }, keys: Set<string>) {
  for (const target of project.targets) {
    const blocks = (target as { blocks?: Record<string, unknown> }).blocks
    if (!blocks || typeof blocks !== 'object') continue
    for (const raw of Object.values(blocks)) {
      const block = raw as { opcode?: string; fields?: Record<string, unknown[]> }
      if (!block || typeof block !== 'object') continue
      if (block.opcode === 'event_whenkeypressed' || block.opcode === 'sensing_keyoptions') {
        const key = normalize(block.fields?.KEY_OPTION?.[0])
        if (key) keys.add(key)
      }
    }
  }
}

/** Scratch 2（scripts が入れ子の配列） */
function scanSb2(node: unknown, keys: Set<string>) {
  if (Array.isArray(node)) {
    if (node[0] === 'whenKeyPressed' || node[0] === 'keyPressed:') {
      const key = normalize(node[1])
      if (key) keys.add(key)
    }
    for (const child of node) scanSb2(child, keys)
  } else if (node && typeof node === 'object') {
    for (const child of Object.values(node)) scanSb2(child, keys)
  }
}

/** 作品が使っているキー。変数で指定しているキーと、中身を読めない古い形式（圧縮ファイル）の分は分からない */
export function detectKeys(data: ArrayBuffer | Uint8Array): Set<string> {
  const keys = new Set<string>()
  let project: unknown
  try {
    project = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data))
  } catch {
    return keys
  }
  if (project && typeof project === 'object' && Array.isArray((project as { targets?: unknown }).targets)) {
    scanSb3(project as { targets: unknown[] }, keys)
  } else {
    scanSb2(project, keys)
  }
  return keys
}

/** 「z x 1」「space, enter」のような追加キーの指定を読む */
export function parseExtraKeys(text: string): string[] {
  const out: string[] = []
  for (const token of text.toLowerCase().split(/[\s,、　]+/)) {
    if (token === 'space' || token === 'enter') out.push(token)
    else if (/^[a-z0-9]+$/.test(token)) out.push(...token)
  }
  return [...new Set(out)]
}

/** 「z」「space」のような 1 つのキーの指定を読む。読めなければ null */
export function parseKeyName(text: string): string | null {
  return parseExtraKeys(text)[0] ?? null
}

/** 並べる順。数字 → 文字 → Enter */
function extraOrder(key: string): number {
  if (key === 'enter') return 2
  if (/^[a-z]$/.test(key)) return 1
  return 0
}

/** A〜D に割り当てる時に、先に選ぶキー（アクションによく使われる順） */
const AB_PREFERRED = ['z', 'x', 'c', 'v', 'a', 'b', 'd', 'enter']

export function buildLayout(detected: Set<string>, opts: PadOptions = {}): Layout {
  const keys = new Set(detected)
  keys.delete('any')

  // 十字キー: 矢印が基本。WASD（左右の a・d と、上下のどちらか）だけを使う作品では WASD を送る
  const wasdUsed = keys.has('a') && keys.has('d') && (keys.has('w') || keys.has('s'))
  const arrowsUsed = ARROWS.some((k) => keys.has(k))
  const pad: PadKind =
    opts.padMode && opts.padMode !== 'auto' ? opts.padMode : wasdUsed && !arrowsUsed ? 'wasd' : 'arrows'

  // 十字キー・スペース（専用のボタンがある）を除いた残りが、A〜D と小さいボタンの候補
  // 矢印と WASD の両方を使う作品は、たいてい「どちらでも動ける」なので、WASD も十字キーの分として扱う
  const taken = new Set<string>(['space', ...ARROWS, ...Object.values(PAD_KEYS[pad])])
  if (wasdUsed) for (const k of Object.values(PAD_KEYS.wasd)) taken.add(k)
  const rest = [...keys].filter((k) => !taken.has(k))
  const rank = (k: string) => {
    const i = AB_PREFERRED.indexOf(k)
    return i < 0 ? AB_PREFERRED.length : i
  }
  // 同じ順位なら、数字より文字を先にする（数字は、持ち物の切り替えなどに使われることが多い）
  const digitLast = (k: string) => (/^[0-9]$/.test(k) ? 1 : 0)
  const candidates = [...rest].sort((x, y) => rank(x) - rank(y) || digitLast(x) - digitLast(y) || (x < y ? -1 : 1))
  // 作品が使うキーで足りない時の既定
  for (const k of ['a', 'b', 'c', 'd', 'z', 'x', 'v', 'n']) if (!taken.has(k) && !candidates.includes(k)) candidates.push(k)

  // 指定があればそれを使い、残りは候補の先頭から、重ならないように順に割り当てる
  const fixed = [opts.keyA, opts.keyB, opts.keyC, opts.keyD].map((text) => parseKeyName(text ?? ''))
  const used = new Set(fixed.filter((k): k is string => k !== null))
  const [a, b, c, d] = fixed.map((key) => {
    if (key) return key
    const next = candidates.find((k) => !used.has(k))!
    used.add(next)
    return next
  })

  const extras = rest
    .filter((k) => !used.has(k))
    .sort((x, y) => extraOrder(x) - extraOrder(y) || (x < y ? -1 : x > y ? 1 : 0))
  return { pad, a, b, c, d, extras }
}

/** Scratch のキー名を、ブラウザーのキーイベントの形にする */
export function toDomKey(key: string): { key: string; keyCode: number } {
  const named = NAMED_KEYS[key]
  if (named) return { key: named[0], keyCode: named[1] }
  switch (key) {
    case 'space':
      return { key: ' ', keyCode: 32 }
    case 'enter':
      return { key: 'Enter', keyCode: 13 }
    case 'left arrow':
      return { key: 'ArrowLeft', keyCode: 37 }
    case 'up arrow':
      return { key: 'ArrowUp', keyCode: 38 }
    case 'right arrow':
      return { key: 'ArrowRight', keyCode: 39 }
    case 'down arrow':
      return { key: 'ArrowDown', keyCode: 40 }
    default:
      return { key, keyCode: key.toUpperCase().charCodeAt(0) }
  }
}

export function keyLabel(key: string): string {
  if (key === 'space') return 'SPACE'
  if (key === 'enter') return '⏎'
  return key.toUpperCase()
}
