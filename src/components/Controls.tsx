import { memo, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { t } from '../i18n'
import { keyLabel, PAD_KEYS, type Layout, type PadKind } from '../keys'
import type { Pos } from '../store'
import { isolateControls } from '../touch'
import { CloseIcon } from './Icons'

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
    // 指を動かしている間は何度も呼ばれる。向きが変わった時だけ描き直す
    if (next.join() !== current.current.join()) setActive(next)
    current.current = next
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

/** マウスパッドに伝える操作 */
export interface TrackpadHandlers {
  /** 指を動かした分（画面上の px） */
  onMove(dx: number, dy: number): void
  /** 軽くタップした（クリック） */
  onTap(): void
}

/** マウスパッド: なぞるとポインターが動き、軽くタップするとクリックになる（ノートパソコンのタッチパッドと同じ） */
function Trackpad({ handlers }: { handlers: TrackpadHandlers }) {
  const [on, setOn] = useState(false)
  const touch = useRef<{ pointer: number; x: number; y: number; moved: number; at: number } | null>(null)
  const end = (id: number, tap: boolean) => {
    const s = touch.current
    if (!s || s.pointer !== id) return
    touch.current = null
    setOn(false)
    if (tap && s.moved < 8 && Date.now() - s.at < 300) handlers.onTap()
  }
  return (
    <div
      className={`trackpad${on ? ' on' : ''}`}
      onPointerDown={(e) => {
        if (touch.current) return
        e.currentTarget.setPointerCapture(e.pointerId)
        touch.current = { pointer: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, at: Date.now() }
        setOn(true)
      }}
      onPointerMove={(e) => {
        const s = touch.current
        if (!s || s.pointer !== e.pointerId) return
        const dx = e.clientX - s.x
        const dy = e.clientY - s.y
        s.x = e.clientX
        s.y = e.clientY
        s.moved += Math.abs(dx) + Math.abs(dy)
        if (dx !== 0 || dy !== 0) handlers.onMove(dx, dy)
      }}
      onPointerUp={(e) => end(e.pointerId, true)}
      onPointerCancel={(e) => end(e.pointerId, false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span>{t('trackpad')}</span>
    </div>
  )
}

/** ボタンの並べ替え中の操作 */
export interface EditHandlers {
  onMove(id: string, pos: Pos): void
  onRemove(key: string): void
}

interface MovableProps {
  id: string
  className?: string
  /** true: pos は中心の位置（足したボタン）。false: pos は元の場所からのずれ */
  absolute?: boolean
  pos: Pos | undefined
  edit: EditHandlers | null
  /** 並べ替え中に出す「消す」ボタン（足したボタンだけ） */
  onRemove?: () => void
  children: ReactNode
}

/**
 * 動かせるボタンの入れ物。場所は、ボタンの領域（.controls）の幅・高さに対する割合で持つ。
 * 並べ替え中は、上にかぶせた取っ手でドラッグを受け、中のボタンは押せなくする。
 */
function Movable({ id, className, absolute, pos, edit, onRemove, children }: MovableProps) {
  const drag = useRef<{ pointer: number; x: number; y: number; start: Pos; area: DOMRect; w: number; h: number; cx: number; cy: number } | null>(
    null,
  )
  const style: CSSProperties = absolute
    ? { left: `${(pos?.x ?? 0.5) * 100}%`, top: `${(pos?.y ?? 0.5) * 100}%` }
    : pos
      ? { translate: `${pos.x * 100}cqw ${pos.y * 100}cqh` }
      : {}

  return (
    <div className={`mv${absolute ? ' mv-abs' : ''}${edit ? ' mv-edit' : ''}${className ? ` ${className}` : ''}`} style={style}>
      {children}
      {edit && (
        <span
          className="mv-grip"
          onPointerDown={(e) => {
            const controls = e.currentTarget.closest('.controls')!
            const area = controls.getBoundingClientRect()
            const own = e.currentTarget.getBoundingClientRect()
            // 割合の分母。足したボタンの left・top（%）は余白を含む大きさ、ずれの cqw・cqh は余白を除いた大きさが基準
            const cs = getComputedStyle(controls)
            const padX = absolute ? 0 : parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)
            const padY = absolute ? 0 : parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = {
              pointer: e.pointerId,
              x: e.clientX,
              y: e.clientY,
              start: pos ?? (absolute ? { x: 0.5, y: 0.5 } : { x: 0, y: 0 }),
              area,
              w: controls.clientWidth - padX,
              h: controls.clientHeight - padY,
              cx: own.left + own.width / 2,
              cy: own.top + own.height / 2,
            }
          }}
          onPointerMove={(e) => {
            const d = drag.current
            if (!d || d.pointer !== e.pointerId) return
            // ボタンの中心が、領域の外に出ないようにする
            const dx = Math.min(Math.max(e.clientX - d.x, d.area.left - d.cx), d.area.right - d.cx)
            const dy = Math.min(Math.max(e.clientY - d.y, d.area.top - d.cy), d.area.bottom - d.cy)
            edit.onMove(id, { x: d.start.x + dx / d.w, y: d.start.y + dy / d.h })
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        />
      )}
      {edit && onRemove && (
        <button type="button" className="mv-remove" aria-label={t('removeButton')} onClick={onRemove}>
          <CloseIcon />
        </button>
      )}
    </div>
  )
}

interface Props {
  layout: Layout
  /** 足したボタンのキー */
  custom: string[]
  pos: Record<string, Pos>
  /** 並べ替え中なら、その操作。ふだんは null */
  edit: EditHandlers | null
  press: Press
  /** マウスのボタン（0 = 左、2 = 右） */
  mouse(button: number, down: boolean): void
  trackpad: TrackpadHandlers
}

/** 画面の下半分: 十字キー、マウスパッド、A・B・C・D、スペース、マウスの左右、そのほかのキー、足したボタン */
export const Controls = memo(function Controls({ layout, custom, pos, edit, press, mouse, trackpad }: Props) {
  // A〜D に何のキーを割り当てたかを小さく出す（A に a、B に b … の時は出さない）
  const sub = (name: string, key: string) => (key === name ? undefined : keyLabel(key))
  const extras = layout.extras.filter((k) => !custom.includes(k))
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => isolateControls(root.current!), [])
  return (
    <div ref={root} className={`controls${edit ? ' editing' : ''}`}>
      <div className="ctl-main">
        <Movable id="dpad" pos={pos.dpad} edit={edit}>
          <Dpad kind={layout.pad} press={press} />
        </Movable>
        <Movable id="trackpad" className="mv-trackpad" pos={pos.trackpad} edit={edit}>
          <Trackpad handlers={trackpad} />
        </Movable>
        <div className="ab">
          {(['a', 'b', 'c', 'd'] as const).map((name) => (
            <Movable key={name} id={name} className={`mv-${name}`} pos={pos[name]} edit={edit}>
              <HoldButton
                className={`round round-${name}`}
                label={name.toUpperCase()}
                sub={sub(name, layout[name])}
                onHold={(down) => press(layout[name], down)}
              />
            </Movable>
          ))}
        </div>
      </div>
      <div className="ctl-pills">
        <Movable id="mouseL" pos={pos.mouseL} edit={edit}>
          <HoldButton className="pill" label={t('mouseLeft')} onHold={(d) => mouse(0, d)} />
        </Movable>
        <Movable id="space" className="mv-wide" pos={pos.space} edit={edit}>
          <HoldButton className="pill" label="SPACE" onHold={(d) => press('space', d)} />
        </Movable>
        <Movable id="mouseR" pos={pos.mouseR} edit={edit}>
          <HoldButton className="pill" label={t('mouseRight')} onHold={(d) => mouse(2, d)} />
        </Movable>
      </div>
      {extras.length > 0 && (
        <div className="ctl-extras">
          {extras.map((key) => (
            <HoldButton key={key} className="chip" label={keyLabel(key)} onHold={(d) => press(key, d)} />
          ))}
        </div>
      )}
      {custom.map((key) => (
        <Movable key={key} id={`k:${key}`} absolute pos={pos[`k:${key}`]} edit={edit} onRemove={() => edit?.onRemove(key)}>
          <HoldButton className="round round-custom" label={keyLabel(key)} onHold={(d) => press(key, d)} />
        </Movable>
      ))}
    </div>
  )
})
