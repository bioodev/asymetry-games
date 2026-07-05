// app/src/engine/komikan.win.test.js
import { applyMove, checkWinner, createInitialState } from './komikan.js'
import { buildKomikanGraph } from './graph.js'

const graph = buildKomikanGraph()

// Movimiento: 33→37
let s = createInitialState()
s = applyMove(s, { type: 'move', from: '33', to: '37' })
console.assert(s.board['33'] === null && s.board['37'] === 'puma', '33→37')
console.assert(s.currentPlayer === 'prey', 'turno prey')

// Captura: puma 23 (B1 C3) sobre 18 (B2 C3) → landing 13 (B3 C3)
s = createInitialState()
s.board['33'] = null; s.board['23'] = 'puma'; s.board['18'] = 'sheep'
s = applyMove(s, { type: 'capture', captures: [{ from: '23', over: '18', to: '13' }] })
console.assert(s.board['18'] === null, 'oveja 18 capturada')
console.assert(s.board['13'] === 'puma', 'puma en B3 C3 (13)')
console.assert(s.captured === 1, '1 captura')

console.assert(checkWinner(createInitialState(), graph) === null, 'sin ganador')

console.log('✓ win condition tests passed')
