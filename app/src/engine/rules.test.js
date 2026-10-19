// app/src/engine/rules.test.js
// Auditoría de reglas: el puma solo salta en línea recta a lo largo de líneas
// dibujadas del tablero, con especial atención al cuello triángulo↔cuadrado
// (T3 36-37-38 → abanico → 23), donde la geometría engaña: 36 está "encima"
// de 22 en coordenadas, pero no hay línea 36-22.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildKomikanGraph } from './graph.js'
import { getValidMoves, getValidCaptures, getLandingPoint } from './moves.js'
import { applyMove, checkWinner } from './komikan.js'

const graph = buildKomikanGraph()

// Tablero vacío con las piezas indicadas: { '17': 'puma', '22': 'sheep', ... }
function boardWith(pieces) {
  const board = {}
  for (const id of Object.keys(graph.nodes)) board[id] = null
  return { board: { ...board, ...pieces }, currentPlayer: 'predator', turn: 1, captured: 0, winner: null }
}
const hasEdge = (a, b) => graph.nodes[a].neighbors.includes(b)

test('todo salto posible sigue dos líneas dibujadas consecutivas y colineales', () => {
  for (const from of Object.values(graph.nodes)) {
    for (const over of from.neighbors) {
      const to = getLandingPoint(from.id, over, graph)
      if (!to) continue
      assert.ok(hasEdge(over, to), `salto ${from.id}→${over}→${to} sin línea ${over}-${to}`)
      const o = graph.nodes[over], t = graph.nodes[to]
      assert.equal(t.x - o.x, o.x - from.x, `${from.id}→${over}→${to} no es recto (x)`)
      assert.equal(t.y - o.y, o.y - from.y, `${from.id}→${over}→${to} no es recto (y)`)
    }
  }
})

test('cuello: saltos verticales ilegales entre el cuadrado y T3 (sin línea 22-36 / 24-38)', () => {
  const cases = [
    { puma: '17', sheep: '22', bad: '36' },  // sube por la columna 1
    { puma: '19', sheep: '24', bad: '38' },  // sube por la columna 3
    { puma: '32', sheep: '36', bad: '22' },  // baja por la columna 1
    { puma: '34', sheep: '38', bad: '24' },  // baja por la columna 3
  ]
  for (const { puma, sheep, bad } of cases) {
    const s = boardWith({ [puma]: 'puma', [sheep]: 'sheep' })
    const caps = getValidCaptures(puma, s, graph)
    assert.ok(!caps.some(c => c.to === bad), `${puma}→${sheep}→${bad} no debe estar permitido`)
  }
})

test('cuello: saltos legales a través del abanico', () => {
  const cases = [
    ['37', '23', '18'],  // vertical central T3 → cuadrado
    ['18', '23', '37'],
    ['36', '23', '19'],  // diagonal del abanico continúa en la diagonal del cuadrado
    ['19', '23', '36'],
    ['38', '23', '17'],
    ['17', '23', '38'],
    ['31', '36', '23'],  // diagonal de estrechamiento T2→T3 continúa en el abanico
    ['23', '36', '31'],
    ['35', '38', '23'],
    ['23', '38', '35'],
    ['33', '37', '23'],
    ['23', '37', '33'],
    ['36', '37', '38'],  // horizontal en T3
  ]
  for (const [puma, sheep, to] of cases) {
    const s = boardWith({ [puma]: 'puma', [sheep]: 'sheep' })
    const caps = getValidCaptures(puma, s, graph)
    assert.ok(caps.some(c => c.over === sheep && c.to === to), `${puma}→${sheep}→${to} debe estar permitido`)
  }
})

test('cuello: movimientos simples solo por líneas', () => {
  const s = boardWith({})
  assert.deepEqual(getValidMoves('36', s, graph).sort(), ['23', '31', '32', '37'].sort())
  assert.deepEqual(getValidMoves('38', s, graph).sort(), ['23', '34', '35', '37'].sort())
  assert.deepEqual(getValidMoves('37', s, graph).sort(), ['23', '33', '36', '38'].sort())
  assert.ok(!getValidMoves('22', s, graph).includes('36'), '22 no conecta con 36')
  assert.ok(!getValidMoves('24', s, graph).includes('38'), '24 no conecta con 38')
  assert.ok(!getValidMoves('21', s, graph).some(id => ['31', '36'].includes(id)), '21 no sube al triángulo')
  assert.ok(!getValidMoves('25', s, graph).some(id => ['35', '38'].includes(id)), '25 no sube al triángulo')
})

test('espina Fanorona: no hay diagonal en celdas sin diagonal dibujada', () => {
  // Celda entre 22-23 / 17-18 lleva '/' (23-17), no '\' (22-18)
  assert.ok(!hasEdge('22', '18'))
  assert.ok(hasEdge('23', '17'))
  // Un puma en 22 no puede saltar en diagonal sobre 18 hacia 14
  const s = boardWith({ '22': 'puma', '18': 'sheep' })
  assert.equal(getValidCaptures('22', s, graph).length, 0)
})

test('las ovejas no capturan ni saltan', () => {
  const s = boardWith({ '18': 'sheep', '13': 'puma' })
  assert.equal(getValidCaptures('18', s, graph).length, 0)
})

test('no se salta sobre casilla vacía ni hacia casilla ocupada', () => {
  assert.equal(getValidCaptures('18', boardWith({ '18': 'puma' }), graph).length, 0)
  const s = boardWith({ '18': 'puma', '13': 'sheep', '8': 'sheep' })
  assert.ok(!getValidCaptures('18', s, graph).some(c => c.over === '13'))
})

test('puma acorralado: las ovejas ganan solo cuando le toca mover al puma', () => {
  // Puma en la esquina 26 rodeado: 27 y 31 ocupados, sin salto posible (28 y 36... ocupados)
  const pieces = { '26': 'puma', '27': 'sheep', '31': 'sheep', '28': 'sheep', '36': 'sheep' }
  assert.equal(checkWinner({ ...boardWith(pieces), currentPlayer: 'predator' }, graph), 'prey')
  // Si el puma se metió solo en el rincón, las ovejas todavía deben mover (y pueden liberarlo)
  assert.equal(checkWinner({ ...boardWith(pieces), currentPlayer: 'prey' }, graph), null)
})

test('el puma gana al dejar 3 ovejas o menos (9 capturas)', () => {
  const s = boardWith({ '18': 'puma', '13': 'sheep', '1': 'sheep', '5': 'sheep', '30': 'sheep' })
  const next = applyMove(s, { type: 'capture', captures: [{ from: '18', over: '13', to: '8' }] })
  assert.equal(checkWinner(next, graph), 'predator')
})
