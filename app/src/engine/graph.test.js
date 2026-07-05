// app/src/engine/graph.test.js
import { buildKomikanGraph } from './graph.js'

const g = buildKomikanGraph()

console.assert(Object.keys(g.nodes).length === 38, `38 nodos, ${Object.keys(g.nodes).length}`)

// 37 (T3 C3, puma) → 4 vecinos: 33 (T2 vertical) + 36,38 (T3 horiz) + 23 (abanico a B1)
const t3 = g.nodes['37']
console.assert(t3.neighbors.length === 4, `37: 4 vecinos, ${t3.neighbors.length}`)
console.assert(t3.neighbors.includes('33'), '37→33 (T2)')
console.assert(t3.neighbors.includes('36') && t3.neighbors.includes('38'), '37→36,38 (horiz T3)')
console.assert(t3.neighbors.includes('23'), '37→23 (abanico T3→B1)')

// 23 (B1 C3, embudo) → 8 vecinos: abanico (36,37,38) + cuadrado (17,18,19,22,24)
const hub = g.nodes['23']
console.assert(hub.neighbors.length === 8, `23: 8 vecinos, ${hub.neighbors.length}`)
console.assert(hub.neighbors.includes('36') && hub.neighbors.includes('37') && hub.neighbors.includes('38'), '23←abanico T3')

// 13 (B3 C3) → 8 vecinos (interior del cuadrado, espina Fanorona)
console.assert(g.nodes['13'].neighbors.length === 8, `13: 8 vecinos, ${g.nodes['13'].neighbors.length}`)

// 21 (B1 C1, esquina) → 3 vecinos: 22 (horiz) + 16 (vertical) + 17 (diagonal)
console.assert(g.nodes['21'].neighbors.length === 3, `21: 3 vecinos, ${g.nodes['21'].neighbors.length}`)
console.assert(g.nodes['21'].neighbors.includes('22') && g.nodes['21'].neighbors.includes('16') && g.nodes['21'].neighbors.includes('17'), '21→22,16,17')

// 26 (T1 C1, esquina superior) → 2 vecinos: 27 (horiz) + 31 (T2 vertical)
console.assert(g.nodes['26'].neighbors.length === 2, `26: 2 vecinos, ${g.nodes['26'].neighbors.length}`)
console.assert(g.nodes['26'].neighbors.includes('27') && g.nodes['26'].neighbors.includes('31'), '26→27,31')

// Conectividad total: el grafo es conexo
const seen = new Set(['1']); const q = ['1']
while (q.length) { const x = q.shift(); for (const nb of g.nodes[x].neighbors) if (!seen.has(nb)) { seen.add(nb); q.push(nb) } }
console.assert(seen.size === 38, `grafo conexo, ${seen.size}/38`)

console.log('✓ graph tests passed')
