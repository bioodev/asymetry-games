// app/src/engine/moves.js

// Movimientos simples: nodos adyacentes vacíos
export function getValidMoves(nodeId, state, graph) {
  const node = graph.nodes[nodeId]
  if (!node) return []

  return node.neighbors.filter(nid => state.board[nid] === null)
}

// Capturas por salto corto: saltar sobre pieza enemiga a casilla vacía
// El puma salta sobre ovejas; la oveja no captura
export function getValidCaptures(nodeId, state, graph) {
  const piece = state.board[nodeId]
  if (piece !== 'puma') return []  // solo el puma captura

  const node = graph.nodes[nodeId]
  const captures = []

  for (const neighborId of node.neighbors) {
    // El vecino debe tener una oveja
    if (state.board[neighborId] !== 'sheep') continue

    // Calcular la casilla de aterrizaje (en línea recta más allá de la oveja)
    const landing = getLandingPoint(nodeId, neighborId, graph)
    if (landing && state.board[landing] === null) {
      captures.push({ from: nodeId, over: neighborId, to: landing })
    }
  }

  return captures
}

// Calcula el punto de aterrizaje tras saltar de `from` sobre `over`
export function getLandingPoint(from, over, graph) {
  const fromNode = graph.nodes[from]
  const overNode = graph.nodes[over]

  const dx = overNode.x - fromNode.x
  const dy = overNode.y - fromNode.y

  const targetX = overNode.x + dx
  const targetY = overNode.y + dy

  // Buscar nodo en esa posición
  const landing = Object.values(graph.nodes).find(
    n => Math.abs(n.x - targetX) < 0.01 && Math.abs(n.y - targetY) < 0.01
  )?.id ?? null

  // La línea tiene que continuar: `over`→`landing` debe ser una arista del
  // tablero. Sin esto, en el cuello triángulo↔cuadrado el puma saltaba en
  // vertical 17→22→36 / 32→36→22 (y simétricos por 24/38): 36 queda "encima"
  // de 22 en coordenadas, pero solo conecta con 23 por el abanico.
  if (!landing || !overNode.neighbors.includes(landing)) return null
  return landing
}

// Obtiene todos los saltos encadenados posibles (multi-leap) desde una posición
// Retorna lista de secuencias de captura
export function getMultiLeapSequences(nodeId, capturedSoFar, state, graph) {
  const stateAfterCaptures = { ...state, board: { ...state.board } }
  for (const c of capturedSoFar) {
    stateAfterCaptures.board[c.over] = null
    stateAfterCaptures.board[c.from] = null
    stateAfterCaptures.board[c.to] = 'puma'
  }

  const currentPos = capturedSoFar.length > 0
    ? capturedSoFar[capturedSoFar.length - 1].to
    : nodeId

  const nextCaptures = getValidCaptures(currentPos, stateAfterCaptures, graph)

  if (nextCaptures.length === 0) return [capturedSoFar]

  const sequences = []
  for (const cap of nextCaptures) {
    const extended = getMultiLeapSequences(nodeId, [...capturedSoFar, cap], state, graph)
    sequences.push(...extended)
  }
  return sequences
}
