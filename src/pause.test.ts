import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPauser } from './pause.ts'

function setup() {
  let time = 1000
  const log: string[] = []
  const frameLoop = { running: false }
  const runtime = {
    currentMSecs: 0,
    updateCurrentMSecs() {},
    frameLoop,
    start: () => void ((frameLoop.running = true), log.push('start')),
    stop: () => void ((frameLoop.running = false), log.push('stop')),
  }
  const audioContext = {
    suspend: async () => void log.push('suspend'),
    resume: async () => void log.push('resume'),
  }
  const pauser = createPauser({ vm: { runtime }, audioEngine: { audioContext } }, () => time)
  const clock = () => (runtime.updateCurrentMSecs(), runtime.currentMSecs)
  return { log, runtime, pauser, clock, wait: (ms: number) => (time += ms) }
}

test('隠れている間は実行と音を止め、作品の中の時計も進めない', () => {
  const { log, runtime, pauser, clock, wait } = setup()
  runtime.start()
  wait(500)
  assert.equal(clock(), 1500)
  pauser.pause()
  pauser.pause()
  wait(60_000)
  pauser.resume()
  pauser.resume()
  assert.equal(clock(), 1500)
  wait(100)
  assert.equal(clock(), 1600)
  assert.deepEqual(log, ['start', 'stop', 'suspend', 'start', 'resume'])
})

test('スタートしていない作品は、戻っても勝手に動かさない', () => {
  const { log, pauser } = setup()
  pauser.pause()
  pauser.resume()
  assert.deepEqual(log, [])
})
