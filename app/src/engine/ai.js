// app/src/engine/ai.js
// IA simple: mueve una oveja aleatoria a una posición válida aleatoria

import { getValidMoves, getValidCaptures, getMultiLeapSequences } from './moves.js'

// Estrategia por defecto: movimiento aleatorio entre todas las ovejas
export function computeAiMove(state, graph) {
  const sheepPositions = Object.entries(state.board)
    .filter(([_, piece]) => piece === 'sheep')
    .map(([id]) => id)

  // Recopilar todos los movimientos válidos de todas las ovejas
  const allMoves = []
  for (const pos of sheepPositions) {
    const moves = getValidMoves(pos, state, graph)
    for (const target of moves) {
      allMoves.push({ from: pos, to: target })
    }
  }

  if (allMoves.length === 0) return null  // ninguna oveja puede moverse

  // Estrategia simple: priorizar movimientos que acerquen la oveja al puma
  const pumaPos = Object.keys(state.board).find(k => state.board[k] === 'puma')
  const pumaNode = pumaPos ? graph.nodes[pumaPos] : null

  if (pumaNode) {
    // Ordenar: los que más se acercan al puma primero
    allMoves.sort((a, b) => {
      const distA = distanceToPuma(a.to, pumaNode, graph)
      const distB = distanceToPuma(b.to, pumaNode, graph)
      return distA - distB
    })
  }

  // Elegir entre los 3 mejores (añade variedad)
  const topN = Math.min(3, allMoves.length)
  const pick = Math.floor(Math.random() * topN)
  return allMoves[pick]
}

function distanceToPuma(nodeId, pumaNode, graph) {
  const node = graph.nodes[nodeId]
  if (!node || !pumaNode) return 999
  return Math.abs(node.x - pumaNode.x) + Math.abs(node.y - pumaNode.y)
}

// IA del puma: prioriza capturas disponibles; si no hay, se mueve hacia
// casillas con más vecinos libres para evitar quedar acorralada
export function computeAiPumaMove(state, graph) {
  const pumaPos = Object.keys(state.board).find(k => state.board[k] === 'puma')
  if (!pumaPos) return null

  const captures = getValidCaptures(pumaPos, state, graph)
  if (captures.length > 0) {
    // Encadenar: elegir la secuencia de saltos más larga disponible
    const sequences = getMultiLeapSequences(pumaPos, [], state, graph)
    let best = sequences[0]
    for (const seq of sequences) if (seq.length > best.length) best = seq
    return { type: 'capture', captures: best }
  }

  const moves = getValidMoves(pumaPos, state, graph)
  if (moves.length === 0) return null  // el puma quedó acorralado

  const scored = moves
    .map(to => ({
      to,
      freedom: graph.nodes[to].neighbors.filter(n => state.board[n] === null).length,
    }))
    .sort((a, b) => b.freedom - a.freedom)

  const topN = Math.min(3, scored.length)
  const pick = Math.floor(Math.random() * topN)
  return { type: 'move', from: pumaPos, to: scored[pick].to }
}
