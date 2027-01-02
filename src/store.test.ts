import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_PROJECT_CONFIG, mergeProjectConfigs } from './store.ts'

const config = (updatedAt: number, keyA = '') => ({ ...DEFAULT_PROJECT_CONFIG, updatedAt, keyA })

test('端末のほうが新しい作品は、今開いていなくてもドライブに送る。ドライブの分は残す', () => {
  const drive = { '1': config(5, 'old'), '2': config(9, 'drive') }
  const merged = mergeProjectConfigs(drive, { '1': config(7, 'new'), '2': config(3, 'stale'), '3': config(1, 'mine') })
  assert.deepEqual(merged, { '1': config(7, 'new'), '2': config(9, 'drive'), '3': config(1, 'mine') })
})

test('新しいものがない時・まだ何も変えていない時は、書かない', () => {
  assert.equal(mergeProjectConfigs({ '1': config(5) }, { '1': config(5), '2': config(0) }), null)
})
