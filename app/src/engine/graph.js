// app/src/engine/graph.js
// Tablero Komikan — topología exacta del diseño (38 nodos, 79 aristas):
//
//   T1  ●──●──●──●──●        y=0  26-30   base ancha (arriba)
//   T2  ●──●──●──●──●        y=1  31-35   ← 🟠 puma arranca en 33
//          ●──●──●            y=2  36-38   (cuello: 36 y 38 solo bajan a 23)
//            ╲│╱              abanico: 36,37,38 → 23 (centro de B1)
//   B1  ●──●──●──●──●        y=3  21-25
//       │╲│╱│╲│╱│            espina Fanorona (1 diagonal por celda, alterna)
//   B2  ●──●──●──●──●        y=4  16-20
//       │╱│╲│╱│╲│
//   B3  ●──●──●──●──●        y=5  11-15   ← 🟣 ovejas extremos
//       │╲│╱│╲│╱│
//   B4  ●──●──●──●──●        y=6  6-10    ← 🟣 ovejas
//       │╱│╲│╱│╲│
//   B5  ●──●──●──●──●        y=7  1-5     ← 🟣 ovejas
//
// Toda arista es un paso unitario (horizontal / vertical / diagonal de 1),
// por lo que las capturas por salto (moves.js → getLandingPoint) siguen
// siendo válidas en todo el tablero sin tocar el motor de reglas.

const ALL_NODES = [
  // T1 (5) — base ancha
  { id: '26', x: 0, y: 0 }, { id: '27', x: 1, y: 0 }, { id: '28', x: 2, y: 0 }, { id: '29', x: 3, y: 0 }, { id: '30', x: 4, y: 0 },
  // T2 (5)
  { id: '31', x: 0, y: 1 }, { id: '32', x: 1, y: 1 }, { id: '33', x: 2, y: 1 }, { id: '34', x: 3, y: 1 }, { id: '35', x: 4, y: 1 },
  // T3 (3) — se estrecha
  { id: '36', x: 1, y: 2 }, { id: '37', x: 2, y: 2 }, { id: '38', x: 3, y: 2 },
  // B1 (5)
  { id: '21', x: 0, y: 3 }, { id: '22', x: 1, y: 3 }, { id: '23', x: 2, y: 3 }, { id: '24', x: 3, y: 3 }, { id: '25', x: 4, y: 3 },
  // B2 (5)
  { id: '16', x: 0, y: 4 }, { id: '17', x: 1, y: 4 }, { id: '18', x: 2, y: 4 }, { id: '19', x: 3, y: 4 }, { id: '20', x: 4, y: 4 },
  // B3 (5)
  { id: '11', x: 0, y: 5 }, { id: '12', x: 1, y: 5 }, { id: '13', x: 2, y: 5 }, { id: '14', x: 3, y: 5 }, { id: '15', x: 4, y: 5 },
  // B4 (5)
  { id: '6',  x: 0, y: 6 }, { id: '7',  x: 1, y: 6 }, { id: '8',  x: 2, y: 6 }, { id: '9',  x: 3, y: 6 }, { id: '10', x: 4, y: 6 },
  // B5 (5)
  { id: '1',  x: 0, y: 7 }, { id: '2',  x: 1, y: 7 }, { id: '3',  x: 2, y: 7 }, { id: '4',  x: 3, y: 7 }, { id: '5',  x: 4, y: 7 },
]

function nodeMap() {
  const m = {}
  for (const n of ALL_NODES) m[n.id] = { id: n.id, neighbors: [], x: n.x, y: n.y }
  return m
}
function connect(nodes, a, b) {
  if (!nodes[a].neighbors.includes(b)) nodes[a].neighbors.push(b)
  if (!nodes[b].neighbors.includes(a)) nodes[b].neighbors.push(a)
}
function connectHorizontal(nodes, y) {
  const row = Object.values(nodes).filter(n => n.y === y).sort((a, b) => a.x - b.x)
  for (let i = 0; i < row.length - 1; i++) connect(nodes, row[i].id, row[i + 1].id)
}
const at = (nodes, x, y) => Object.values(nodes).find(n => n.x === x && n.y === y)

export function buildKomikanGraph() {
  const nodes = nodeMap()

  // Horizontales en todas las filas
  for (let y = 0; y <= 7; y++) connectHorizontal(nodes, y)

  // T1 → T2: 5 verticales (en el dibujo los extremos se ven \ / pero son lógicamente verticales)
  for (let x = 0; x <= 4; x++) connect(nodes, at(nodes, x, 0).id, at(nodes, x, 1).id)

  // T2 → T3: verticales en x=1,2,3 + 2 diagonales de estrechamiento en los extremos
  connect(nodes, at(nodes, 1, 1).id, at(nodes, 1, 2).id)   // 32-36
  connect(nodes, at(nodes, 2, 1).id, at(nodes, 2, 2).id)   // 33-37
  connect(nodes, at(nodes, 3, 1).id, at(nodes, 3, 2).id)   // 34-38
  connect(nodes, at(nodes, 0, 1).id, at(nodes, 1, 2).id)   // 31-36  (\)
  connect(nodes, at(nodes, 4, 1).id, at(nodes, 3, 2).id)   // 35-38  (/)

  // T3 → B1: abanico — los 3 nodos de T3 confluyen al centro de B1 (23)
  connect(nodes, '36', '23')
  connect(nodes, '37', '23')
  connect(nodes, '38', '23')

  // Cuadrado B1–B5: espina Fanorona.
  // Cada hueco entre filas y / y+1 (gap g = y-3) lleva 5 verticales + 4 diagonales.
  // Celda k (0..3):  '\' si (k+g) par → (x=k,y)──(x=k+1,y+1)
  //                  '/' si (k+g) impar → (x=k+1,y)──(x=k,y+1)
  for (let y = 3; y <= 6; y++) {
    const g = y - 3
    for (let x = 0; x <= 4; x++) connect(nodes, at(nodes, x, y).id, at(nodes, x, y + 1).id)   // verticales
    for (let k = 0; k <= 3; k++) {
      if ((k + g) % 2 === 0) connect(nodes, at(nodes, k, y).id, at(nodes, k + 1, y + 1).id)   // '\'
      else                   connect(nodes, at(nodes, k + 1, y).id, at(nodes, k, y + 1).id)   // '/'
    }
  }

  return { nodes }
}
