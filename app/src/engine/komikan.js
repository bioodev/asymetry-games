// app/src/engine/komikan.js
import { buildKomikanGraph } from './graph.js'
import { getValidMoves, getValidCaptures } from './moves.js'

export function createInitialState(turnDuration = 30) {
  const graph = buildKomikanGraph()
  const board = {}

  // Inicializar todos los nodos vacíos
  for (const id of Object.keys(graph.nodes)) {
    board[id] = null
  }

  // Puma en T2 C3 = nodo 33
  board['33'] = 'puma'

  // 12 ovejas en B3 (extremos) + B4 + B5
  const sheepPositions = [
    '11', '15',           // B3 extremos
    '6', '7', '8', '9', '10',   // B4 completo
    '1', '2', '3', '4', '5',    // B5 completo
  ]

  for (const pos of sheepPositions) {
    board[pos] = 'sheep'
  }

  return {
    board,
    currentPlayer: 'predator',  // puma mueve primero
    turn: 1,
    phase: 'playing',
    captured: 0,
    turnStartedAt: null,
    turnDuration,
    winner: null,
  }
}

export function applyMove(state, move) {
  const newBoard = { ...state.board }

  if (move.type === 'move') {
    newBoard[move.to] = newBoard[move.from]
    newBoard[move.from] = null
  }

  if (move.type === 'capture') {
    for (const cap of move.captures) {
      newBoard[cap.to] = 'puma'
      newBoard[cap.from] = null
      newBoard[cap.over] = null
    }
  }

  return {
    ...state,
    board: newBoard,
    currentPlayer: state.currentPlayer === 'predator' ? 'prey' : 'predator',
    turn: state.turn + 1,
    captured: move.type === 'capture' ? state.captured + move.captures.length : state.captured,
    turnStartedAt: Date.now(),
  }
}

export function checkWinner(state, graph) {
  const pumaPos = Object.keys(state.board).find(k => state.board[k] === 'puma')
  if (!pumaPos) return null

  const sheepCount = Object.values(state.board).filter(p => p === 'sheep').length
  if (sheepCount <= 3) return 'predator'  // puma gana al capturar al menos 9 de 12

  // El puma está atrapado solo si no puede mover *en su turno*: si se metió él
  // mismo en un rincón, las ovejas todavía deben mover y pueden liberarlo.
  if (state.currentPlayer !== 'predator') return null
  const moves = getValidMoves(pumaPos, state, graph)
  const captures = getValidCaptures(pumaPos, state, graph)
  if (moves.length === 0 && captures.length === 0) return 'prey'

  return null
}
