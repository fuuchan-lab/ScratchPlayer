import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isFavorite, mergeFavorites, sameFavorites, toggleFavorite, visibleFavorites } from './favorites.ts'

const p = (id: string) => ({ id, title: `t${id}`, author: 'a', image: '' })

test('入れる・外す', () => {
  let list = toggleFavorite([], p('1'), 100)
  list = toggleFavorite(list, p('2'), 200)
  assert.deepEqual(
    visibleFavorites(list).map((f) => f.id),
    ['2', '1'],
  )
  list = toggleFavorite(list, p('1'), 300)
  assert.equal(isFavorite(list, '1'), false)
  assert.equal(list.length, 2, '消した印を残す')
  list = toggleFavorite(list, p('1'), 400)
  assert.deepEqual(
    visibleFavorites(list).map((f) => f.id),
    ['1', '2'],
  )
})

test('別の端末の一覧と合わせる: あとから変えたほうを採る', () => {
  const phone = toggleFavorite(toggleFavorite([], p('1'), 100), p('2'), 200)
  // 別の端末で 1 を消し、3 を足した
  const tablet = toggleFavorite(toggleFavorite(toggleFavorite([], p('1'), 100), p('1'), 500), p('3'), 600)
  const merged = mergeFavorites(phone, tablet)
  assert.deepEqual(
    visibleFavorites(merged).map((f) => f.id),
    ['3', '2'],
  )
  assert.equal(sameFavorites(merged, mergeFavorites(tablet, phone)), true)
  assert.equal(sameFavorites(merged, phone), false)
})

test('壊れた項目は無視する', () => {
  assert.deepEqual(mergeFavorites([null as never, {} as never], []), [])
})
