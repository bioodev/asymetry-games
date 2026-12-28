// app/src/sync/room.js
// Fachada de sync: elige el transporte P2P (WebRTC vía y-webrtc, o Trystero
// vía redes públicas descentralizadas) sin que Game.js/Lobby.js necesiten
// saber cuál es. Ambos transportes exponen la misma forma:
// { doc, provider, gameState, roomId }, con provider.destroy() para cerrar.
import * as webrtcTransport from './transports/webrtc.js'
import * as trysteroTransport from './transports/trystero.js'
import { DEFAULT_TRANSPORT, TRYSTERO_STRATEGY } from './config.js'

const TRANSPORTS = {
  webrtc: webrtcTransport,
  trystero: trysteroTransport
}

// Sin 0/O, 1/I/L (se confunden fácil al tipear el código a mano)
const ROOM_ID_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const ROOM_ID_LENGTH = 6

// El código de sala lleva, después de un guión, una letra que identifica
// transporte+estrategia (ej. "XY3Z9Q-N"). Así el código es la única fuente
// de verdad: sirve tanto para compartir por URL (?room=XY3Z9Q-N) como para
// dictarlo/tipearlo a mano, sin depender de query params aparte que se
// pierden en ese segundo camino. N=nostr (default), B=bittorrent/torrent,
// M=mqtt, W=webrtc (y-webrtc, sin estrategia propia).
const SUFFIX_BY_CONFIG = {
  'trystero:nostr': 'N',
  'trystero:torrent': 'B',
  'trystero:mqtt': 'M',
  'webrtc:': 'W'
}
const CONFIG_BY_SUFFIX = Object.fromEntries(
  Object.entries(SUFFIX_BY_CONFIG).map(([config, suffix]) => [suffix, config])
)

function randomAlphabetString(length) {
  const bytes = new Uint32Array(length)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, b => ROOM_ID_ALPHABET[b % ROOM_ID_ALPHABET.length]).join('')
}

export function generateRoomId(transport = DEFAULT_TRANSPORT, strategy = TRYSTERO_STRATEGY) {
  const base = randomAlphabetString(ROOM_ID_LENGTH)
  const suffix = SUFFIX_BY_CONFIG[`${transport}:${transport === 'trystero' ? strategy : ''}`] ?? SUFFIX_BY_CONFIG[`${DEFAULT_TRANSPORT}:${TRYSTERO_STRATEGY}`]
  // Trystero soporta un password opcional que cifra el propio intercambio de
  // rendezvous (no el canal P2P, que ya va cifrado DTLS de por sí) — reduce
  // qué puede inferir un observador del relay sobre la señal de conexión.
  // Se autogenera siempre para trystero y viaja como tercer segmento del
  // código, mismo criterio que transporte/estrategia: el código es la única
  // fuente de verdad, no depende de query params que se pierden si se tipea
  // a mano en vez de abrir el link. y-webrtc no soporta este parámetro.
  const password = transport === 'trystero' ? randomAlphabetString(ROOM_ID_LENGTH) : null
  return password ? `${base}-${suffix}-${password}` : `${base}-${suffix}`
}

// Decodifica transporte/estrategia/password desde el código de sala. Si
// falta el sufijo o no se reconoce (código viejo, typo al tipear a mano),
// cae a los defaults — nunca rompe el join, en el peor caso usa la red por
// defecto sin password.
export function parseRoomCode(roomCode) {
  const [, suffix, password] = roomCode?.split('-') ?? []
  // Object.hasOwn: el código viene de la URL, y un sufijo como "constructor"
  // no debe resolverse contra las propiedades heredadas del objeto.
  const config = Object.hasOwn(CONFIG_BY_SUFFIX, suffix ?? '') ? CONFIG_BY_SUFFIX[suffix] : `${DEFAULT_TRANSPORT}:${TRYSTERO_STRATEGY}`
  const [transport, strategy] = config.split(':')
  return { transport, strategy: strategy || undefined, password: transport === 'trystero' ? (password || undefined) : undefined }
}

function resolveTransport(name) {
  return TRANSPORTS[name] ?? TRANSPORTS[DEFAULT_TRANSPORT]
}

export async function createRoom(roomId, initialGameState) {
  const { transport, strategy, password } = parseRoomCode(roomId)
  return resolveTransport(transport).createRoom(roomId, initialGameState, strategy, password)
}

export async function joinRoom(roomId) {
  const { transport, strategy, password } = parseRoomCode(roomId)
  return resolveTransport(transport).joinRoom(roomId, strategy, password)
}

export function getRoomUrl(roomId) {
  return `${window.location.origin}?room=${roomId}`
}

export function getRoomIdFromUrl() {
  return new URLSearchParams(window.location.search).get('room')
}

export function getModeFromUrl() {
  return new URLSearchParams(window.location.search).get('mode')
}

export function setRoomUrlParam(roomId) {
  const url = new URL(window.location.href)
  url.searchParams.set('room', roomId)
  url.searchParams.delete('mode')
  window.history.pushState({}, '', url)
}

export function setAiModeUrlParam() {
  const url = new URL(window.location.href)
  url.searchParams.set('mode', 'ai')
  url.searchParams.delete('room')
  window.history.pushState({}, '', url)
}

export function clearUrlParams() {
  const url = new URL(window.location.href)
  url.search = ''
  window.history.replaceState({}, '', url)
}

// Identifica a este tab/pestaña frente al resto de peers de la sala, para el
// "seat lock" de abajo. sessionStorage (no localStorage): cada pestaña nueva
// es un peer distinto, pero un refresh de la misma pestaña conserva su lugar.
const PEER_ID_KEY = 'komikan-peer-id'

export function getPeerId() {
  let id = sessionStorage.getItem(PEER_ID_KEY)
  if (!id) {
    id = crypto.randomUUID()
    sessionStorage.setItem(PEER_ID_KEY, id)
  }
  return id
}

export function seatKey(role) {
  return role === 'predator' ? 'predatorPeerId' : 'preyPeerId'
}

// Sin servidor que arbitre, cualquiera con el código de sala puede conectarse
// al mismo canal P2P: sin esto, un tercero heredaría igual el rol "no-host" y
// podría escribir movimientos como si fuera el segundo jugador. Reclama el
// asiento del rol dentro de una sola transacción Yjs: si ya está tomado por
// otro peerId, no lo pisa y devuelve false (mismo peerId reclamando de nuevo,
// ej. tras un refresh, sí es válido).
export function claimSeat(gameState, role, peerId) {
  const key = seatKey(role)
  let claimed = true
  gameState.doc.transact(() => {
    const current = gameState.get(key)
    if (current && current !== peerId) { claimed = false; return }
    gameState.set(key, peerId)
  })
  return claimed
}

// Transporte-agnóstico: publicar un movimiento es siempre escribir en el
// Y.Map compartido, sin importar cómo viajen los updates por debajo.
export function publishMove(gameState, nextState) {
  gameState.doc.transact(() => {
    const boardMap = gameState.get('board')
    if (boardMap) {
      for (const [nodeId, piece] of Object.entries(nextState.board)) {
        boardMap.set(nodeId, piece ?? null)
      }
    }
    gameState.set('currentPlayer', nextState.currentPlayer)
    gameState.set('turn', nextState.turn)
    gameState.set('captured', nextState.captured)
    gameState.set('turnStartedAt', nextState.turnStartedAt)
    if (nextState.winner) gameState.set('winner', nextState.winner)
  })
}
