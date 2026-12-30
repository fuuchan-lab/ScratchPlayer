/**
 * 実行部品（scaffolding）は、ページ全体（document）の指とマウスの動きを、ステージの上の動きとして受け取る。
 * そのままだと、ボタンやマウスパッドに触れた指の場所までマウスの位置として作品に伝わるので、ここで整理する。
 */

/** ボタンの領域で始まった指・マウスの動きを、実行部品に渡さない（ボタンは pointer イベントで受けているので影響しない） */
export function isolateControls(el: HTMLElement): () => void {
  const controller = new AbortController()
  const { signal } = controller
  // マウス（パソコン）で、ステージからドラッグしてきてボタンの上で離した時は、実行部品に伝える
  let startedHere = false
  const stop = (e: Event) => e.stopPropagation()
  el.addEventListener('touchmove', stop, { signal, passive: true })
  el.addEventListener('touchend', stop, { signal })
  el.addEventListener('mousedown', () => (startedHere = true), { signal })
  el.addEventListener(
    'mousemove',
    (e) => {
      if (startedHere || e.buttons === 0) e.stopPropagation()
    },
    { signal },
  )
  el.addEventListener(
    'mouseup',
    (e) => {
      if (startedHere) e.stopPropagation()
    },
    { signal },
  )
  window.addEventListener('mouseup', () => (startedHere = false), { signal, capture: true })
  return () => controller.abort()
}

/**
 * 実行部品は、画面に触れている最初の指の場所を使う。十字キーを押しながらステージに触れると、十字キーの指の場所になってしまうので、
 * ステージに触れている指だけのイベントに作り直して渡す。
 */
export function isolateStageTouches(el: HTMLElement): () => void {
  const controller = new AbortController()
  const { signal } = controller
  const onTouch = (e: TouchEvent) => {
    if (!e.isTrusted || !e.target) return
    const own = [...e.targetTouches]
    if (e.touches.length === own.length) return
    e.stopPropagation()
    const next = new TouchEvent(e.type, {
      bubbles: true,
      cancelable: true,
      touches: own,
      targetTouches: own,
      changedTouches: [...e.changedTouches],
    })
    e.target.dispatchEvent(next)
    if (next.defaultPrevented && e.cancelable) e.preventDefault()
  }
  for (const type of ['touchstart', 'touchmove', 'touchend'] as const) {
    el.addEventListener(type, onTouch, { signal, capture: true, passive: false })
  }
  return () => controller.abort()
}
