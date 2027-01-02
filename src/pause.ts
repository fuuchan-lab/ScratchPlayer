/**
 * 実行部品を、進み具合を保ったまま止める・動かし直す。
 * 画面が隠れても、ブラウザーは実行を遅くするだけで止めず、音は鳴り続ける。そのままだと、見ていない間に作品が進み、電池も使う。
 */

/** 止めるのに使う、実行部品の一部 */
export interface PausableEngine {
  vm: {
    runtime: {
      currentMSecs: number
      updateCurrentMSecs(): void
      frameLoop: { running: boolean }
      start(): void
      stop(): void
    }
  }
  audioEngine?: { audioContext: Pick<AudioContext, 'suspend' | 'resume'> }
}

export interface Pauser {
  pause(): void
  resume(): void
}

export function createPauser(engine: PausableEngine, now: () => number = Date.now): Pauser {
  const { runtime } = engine.vm
  /** 止めていた時間の合計。作品の中の時計（「○秒待つ」・タイマー）から差し引き、止めた時の続きから進める */
  let skipped = 0
  let pausedAt: number | null = null
  runtime.updateCurrentMSecs = () => {
    runtime.currentMSecs = now() - skipped
  }
  return {
    pause() {
      // まだスタートしていない時は、動いているものがない
      if (pausedAt !== null || !runtime.frameLoop.running) return
      pausedAt = now()
      runtime.stop()
      engine.audioEngine?.audioContext.suspend().catch(() => {})
    },
    resume() {
      if (pausedAt === null) return
      skipped += now() - pausedAt
      pausedAt = null
      runtime.start()
      // 端末に断られた時は、次に画面に触れた時に鳴らし直す（App.tsx）
      engine.audioEngine?.audioContext.resume().catch(() => {})
    },
  }
}
