// app/src/engine/komikan.test.js
import assert from 'node:assert/strict'
import { createInitialState } from './komikan.js'

const s = createInitialState()

assert.ok(s.board['33'] === 'puma', 'puma en 33')
assert.ok(Object.values(s.board).filter(p => p === 'sheep').length === 12, '12 ovejas')
assert.ok(s.currentPlayer === 'predator', 'predator primero')
assert.ok(s.board['11'] === 'sheep', 'B3 C1 (11) sheep')
assert.ok(s.board['15'] === 'sheep', 'B3 C5 (15) sheep')
assert.ok(s.board['10'] === 'sheep', 'B4 C5 (10) sheep')
assert.ok(s.board['5'] === 'sheep', 'B5 C5 (5) sheep')
assert.ok(Object.values(s.board).filter(p => p === 'puma').length === 1, '1 puma')

console.log('✓ komikan initial state tests passed')
