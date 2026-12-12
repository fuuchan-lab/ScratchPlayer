import { useRef, useState } from 'react'
import { t } from '../i18n'
import { keyLabel, PAD_KEYS, type Layout, type PadKind } from '../keys'

type Press = (key: string, down: boolean) => void
type Dir = 'up' | 'down' | 'left' | 'right'

/** 指の位置から、押している方向を出す（斜めは 2 方向）。中心の近くは何も押していない扱い */
function dirsAt(el: HTMLElement, x: number, y: number): Dir[] {
  const rect = el.getBoundingClientRect()
  const dx = x - (rect.left + rect.width / 2)
  const dy = y - (rect.top + rect.height / 2)
  if (Math.hypot(dx, dy) < rect.width * 0.12) return []
  // 8 方向に分ける。0 = 右、時計回り
  const sector = Math.round(Math.atan2(dy, dx) / (Math.PI / 4))
  const dirs: Dir[] = []
  if (sector >= -1 && sector <= 1) dirs.push('right')
  if (sector >= 3 || sector <= -3) dirs.push('left')
  if (sector >= 1 && sector <= 3) dirs.push('down')
  if (sector >= -3 && sector <= -1) dirs.push('up')
  return dirs
}

function Dpad({ kind, press }: { kind: PadKind; press: Press }) {
  const [active, setActive] = useState<Dir[]>([])
  const current = useRef<Dir[]>([])
  const pointer = useRef<number | null>(null)
  const keys = PAD_KEYS[kind]

  const update = (next: Dir[]) => {
    for (const d of current.current) if (!next.includes(d)) press(keys[d], false)
    for (const d of next) if (!current.current.includes(d)) press(keys[d], true)
    current.current = next
    setActive(next)
  }
  const release = (id: number) => {
    if (pointer.current !== id) return
    pointer.current = null
    update([])
  }

  return (
    <div
      className="dpad"
      onPointerDown={(e) => {
        if (pointer.current !== null) return
        pointer.current = e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
        update(dirsAt(e.currentTarget, e.clientX, e.clientY))
      }}
      onPointerMove={(e) => {
        if (pointer.current === e.pointerId) update(dirsAt(e.currentTarget, e.clientX, e.clientY))
      }}
      onPointerUp={(e) => release(e.pointerId)}
      onPointerCancel={(e) => release(e.pointerId)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {(['up', 'left', 'right', 'down'] as const).map((d) => (
        <div key={d} className={`dpad-arm dpad-${d}${active.includes(d) ? ' on' : ''}`}>
          {kind === 'wasd' ? keys[d].toUpperCase() : <span className="tri" />}
        </div>
      ))}
      <div className="dpad-hub" />
    </div>
  )
}

/** 押している間だけ on になるボタン */
function HoldButton(props: { className: string; onHold(down: boolean): void; label: string; sub?: string }) {
  const [on, setOn] = useState(false)
  const set = (down: boolean) => {
    if (down === on) return
    setOn(down)
    props.onHold(down)
  }
  return (
    <button
      type="button"
      className={`${props.className}${on ? ' on' : ''}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        set(true)
      }}
      onPointerUp={() => set(false)}
      onPointerCancel={() => set(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span>{props.label}</span>
      {props.sub && <small>{props.sub}</small>}
    </button>
  )
}

interface Props {
  layout: Layout
  press: Press
  /** マウスのボタン（0 = 左、2 = 右） */
  mouse(button: number, down: boolean): void
}

/** 画面の下半分: 十字キー、A・B、スペース、マウスの左右、そのほかのキー */
export function Controls({ layout, press, mouse }: Props) {
  // A・B に何のキーを割り当てたかを小さく出す（A に a、B に b の時は出さない）
  const sub = (name: string, key: string) => (key === name ? undefined : keyLabel(key))
  return (
    <div className="controls">
      <div className="ctl-main">
        <Dpad kind={layout.pad} press={press} />
        <div className="ab">
          <HoldButton className="round round-b" label="B" sub={sub('b', layout.b)} onHold={(d) => press(layout.b, d)} />
          <HoldButton className="round round-a" label="A" sub={sub('a', layout.a)} onHold={(d) => press(layout.a, d)} />
        </div>
      </div>
      <div className="ctl-pills">
        <HoldButton className="pill" label={t('mouseLeft')} onHold={(d) => mouse(0, d)} />
        <HoldButton className="pill pill-wide" label="SPACE" onHold={(d) => press('space', d)} />
        <HoldButton className="pill" label={t('mouseRight')} onHold={(d) => mouse(2, d)} />
      </div>
      {layout.extras.length > 0 && (
        <div className="ctl-extras">
          {layout.extras.map((key) => (
            <HoldButton key={key} className="chip" label={keyLabel(key)} onHold={(d) => press(key, d)} />
          ))}
        </div>
      )}
    </div>
  )
}
