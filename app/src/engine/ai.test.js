// app/src/engine/ai.test.js
import { computeAiMove } from './ai.js'
import { buildKomikanGraph } from './graph.js'
import { createInitialState } from './komikan.js'

const graph = buildKomikanGraph()
const state = createInitialState()

const move = computeAiMove(state, graph)
console.assert(move !== null, 'IA debe producir un movimiento')
console.assert(move.from !== undefined, 'movimiento debe tener origen')
console.assert(move.to !== undefined, 'movimiento debe tener destino')
console.assert(state.board[move.from] === 'sheep', 'origen debe ser una oveja')
console.assert(state.board[move.to] === null, 'destino debe estar vacío')

// Verificar que el destino es vecino del origen
const fromNode = graph.nodes[move.from]
console.assert(fromNode.neighbors.includes(move.to), 'destino debe ser vecino del origen')

console.log(`✓ IA: oveja ${move.from} → ${move.to}`)
console.log('✓ ai tests passed')
