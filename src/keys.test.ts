import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildLayout, detectKeys, parseExtraKeys, parseKeyName, toDomKey } from './keys.ts'

const encode = (value: unknown) => new TextEncoder().encode(JSON.stringify(value))

test('Scratch 3 の作品からキーを拾う', () => {
  const data = encode({
    targets: [
      {
        blocks: {
          a: { opcode: 'event_whenkeypressed', fields: { KEY_OPTION: ['space', null] } },
          b: { opcode: 'sensing_keypressed', inputs: { KEY_OPTION: [1, 'c'] } },
          c: { opcode: 'sensing_keyoptions', fields: { KEY_OPTION: ['left arrow', null] } },
          d: { opcode: 'sensing_keyoptions', fields: { KEY_OPTION: ['Z', null] } },
        },
      },
    ],
  })
  const detected = detectKeys(data)
  assert.deepEqual([...detected.keys].sort(), ['left arrow', 'space', 'z'])
  assert.equal(detected.unknown, false)
  assert.deepEqual(buildLayout(detected), { pad: 'arrows', a: 'z', b: 'a', c: 'b', d: 'c', extras: [] })
})

test('キーを変数で指定している時は unknown になる', () => {
  const data = encode({
    targets: [{ blocks: { b: { opcode: 'sensing_keypressed', inputs: { KEY_OPTION: [3, 'x', 'c'] } } } }],
  })
  const detected = detectKeys(data)
  assert.equal(detected.unknown, true)
  assert.deepEqual(buildLayout(detected), { pad: 'arrows', a: 'a', b: 'b', c: 'c', d: 'd', extras: [] })
})

test('Scratch 2 の作品からキーを拾う', () => {
  const data = encode({
    children: [{ scripts: [[0, 0, [['whenKeyPressed', 'up arrow'], ['doIf', ['keyPressed:', 'a'], []]]]] }],
  })
  assert.deepEqual([...detectKeys(data).keys].sort(), ['a', 'up arrow'])
})

test('読めないデータは unknown', () => {
  assert.equal(detectKeys(new Uint8Array([0x50, 0x4b, 3, 4, 0xff, 0xfe])).unknown, true)
})

const keysOf = (...keys: string[]) => ({ keys: new Set(keys), unknown: false })

test('十字キー: WASD だけを使う作品では WASD を送る。両方使うなら矢印', () => {
  assert.deepEqual(buildLayout(keysOf('w', 'a', 's', 'd', 'space')), { pad: 'wasd', a: 'b', b: 'c', c: 'z', d: 'x', extras: [] })
  assert.deepEqual(buildLayout(keysOf('w', 'a', 's', 'd', 'up arrow', 'any', '1')), {
    pad: 'arrows',
    a: '1',
    b: 'b',
    c: 'c',
    d: 'z',
    extras: [],
  })
})

test('A〜D は、よく使われるキーから先に割り当てる。残りは小さいボタン', () => {
  assert.deepEqual(buildLayout(keysOf('left arrow', 'x', 'z', 'm', '1', 'enter')), {
    pad: 'arrows',
    a: 'z',
    b: 'x',
    c: 'enter',
    d: 'm',
    extras: ['1'],
  })
})

test('作品ごとの指定が優先', () => {
  const layout = buildLayout(keysOf('z', 'x', 'k'), { padMode: 'wasd', keyA: 'M', keyD: 'space', extra: 'q 1' })
  assert.deepEqual(layout, { pad: 'wasd', a: 'm', b: 'z', c: 'x', d: 'space', extras: ['1', 'k', 'q'] })
})

test('追加キーの指定', () => {
  assert.deepEqual(parseExtraKeys('z x, 1 space ZX'), ['z', 'x', '1', 'space'])
  assert.deepEqual(parseExtraKeys(''), [])
  assert.equal(parseKeyName(' Z '), 'z')
  assert.equal(parseKeyName(''), null)
})

test('ブラウザーのキーへの変換', () => {
  assert.deepEqual(toDomKey('space'), { key: ' ', keyCode: 32 })
  assert.deepEqual(toDomKey('a'), { key: 'a', keyCode: 65 })
  assert.deepEqual(toDomKey('up arrow'), { key: 'ArrowUp', keyCode: 38 })
})
