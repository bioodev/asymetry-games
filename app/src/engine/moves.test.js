// app/src/engine/moves.test.js
import assert from 'node:assert/strict'
import { getValidMoves, getValidCaptures } from './moves.js'
import { buildKomikanGraph } from './graph.js'
import { createInitialState } from './komikan.js'

const graph = buildKomikanGraph()
const state = createInitialState()

// Puma desde 33 (T2 C3) → 4 moves: horiz T2(32,34) + vertical T1(28) + T3(37)
const m = getValidMoves('33', state, graph)
assert.ok(m.length === 4, `33: 4 moves, ${m.length}`);
['32','34','28','37'].forEach(id => assert.ok(m.includes(id), `33→${id}`))
assert.ok(getValidCaptures('33', state, graph).length === 0, 'sin capturas inicio')

// Oveja 11 → 12,16,17
const s = getValidMoves('11', state, graph)
assert.ok(s.includes('12') && s.includes('16') && s.includes('17'), '11→12,16,17')

// Captura: puma 18 (B2 C3) sobre 13 (B3 C3) → landing 8 (B4 C3)
const cs = { ...state, board: { ...state.board, '33': null, '18': 'puma', '13': 'sheep', '8': null } }
const c = getValidCaptures('18', cs, graph).find(x => x.over === '13')
assert.ok(c && c.to === '8', 'captura 18→13→8')

assert.ok(getValidCaptures('11', state, graph).length === 0, 'oveja no captura')

console.log('✓ moves tests passed')
