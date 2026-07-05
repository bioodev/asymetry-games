// app/src/engine/komikan.test.js
import { createInitialState } from './komikan.js'

const s = createInitialState()

console.assert(s.board['33'] === 'puma', 'puma en 33')
console.assert(Object.values(s.board).filter(p => p === 'sheep').length === 12, '12 ovejas')
console.assert(s.currentPlayer === 'predator', 'predator primero')
console.assert(s.board['11'] === 'sheep', 'B3 C1 (11) sheep')
console.assert(s.board['15'] === 'sheep', 'B3 C5 (15) sheep')
console.assert(s.board['10'] === 'sheep', 'B4 C5 (10) sheep')
console.assert(s.board['5'] === 'sheep', 'B5 C5 (5) sheep')
console.assert(Object.values(s.board).filter(p => p === 'puma').length === 1, '1 puma')

console.log('✓ komikan initial state tests passed')
