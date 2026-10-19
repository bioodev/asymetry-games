// app/src/engine/ai.test.js
import assert from 'node:assert/strict'
import { computeAiMove } from './ai.js'
import { buildKomikanGraph } from './graph.js'
import { createInitialState } from './komikan.js'

const graph = buildKomikanGraph()
const state = createInitialState()

const move = computeAiMove(state, graph)
assert.ok(move !== null, 'IA debe producir un movimiento')
assert.ok(move.from !== undefined, 'movimiento debe tener origen')
assert.ok(move.to !== undefined, 'movimiento debe tener destino')
assert.ok(state.board[move.from] === 'sheep', 'origen debe ser una oveja')
assert.ok(state.board[move.to] === null, 'destino debe estar vacío')

// Verificar que el destino es vecino del origen
const fromNode = graph.nodes[move.from]
assert.ok(fromNode.neighbors.includes(move.to), 'destino debe ser vecino del origen')

console.log(`✓ IA: oveja ${move.from} → ${move.to}`)
console.log('✓ ai tests passed')
