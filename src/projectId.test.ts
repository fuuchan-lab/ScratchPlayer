import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseProjectId } from './projectId.ts'

test('番号そのもの', () => {
  assert.equal(parseProjectId(' 10128407 '), '10128407')
  assert.equal(parseProjectId('１２３４'), '1234')
  assert.equal(parseProjectId('1234567890'), '1234567890')
})

test('URL から取り出す', () => {
  assert.equal(parseProjectId('https://scratch.mit.edu/projects/10128407/'), '10128407')
  assert.equal(parseProjectId('https://scratch.mit.edu/projects/10128407/fullscreen/'), '10128407')
  assert.equal(parseProjectId('https://turbowarp.org/60917032?fps=60'), '60917032')
  assert.equal(parseProjectId('https://example.com/ScratchPlayer/?id=555'), '555')
})

test('番号がない時は null', () => {
  assert.equal(parseProjectId(''), null)
  assert.equal(parseProjectId('abc'), null)
  assert.equal(parseProjectId('https://scratch.mit.edu/users/someone/'), null)
})
