// app/src/sync/transports/trystero.js
// Transporte P2P vía Trystero: usa trackers públicos de BitTorrent como
// "cartero" para el rendezvous (equivalente al servidor de signaling de
// y-webrtc), sin depender de ningún servidor propio. Una vez que los dos
// peers se encuentran, el canal de datos es P2P puro — igual que WebRTC,
// porque por debajo ES WebRTC (Trystero solo cambia cómo se resuelve el
// handshake inicial).
//
// A diferencia de y-webrtc, Trystero no trae integración con Yjs: acá se
// sincroniza el Y.Doc a mano, difundiendo los updates binarios de Yjs por
// una "acción" de Trystero. Con solo 2 peers y un documento chico (el
// tablero de Komikan) alcanza con: (1) mandar todo el estado al nuevo peer
// que se une, y (2) reenviar cada update local a los demás.
//
// La estrategia de red (qué infraestructura pública usa Trystero para el
// rendezvous) se elige en sync/config.js (TRYSTERO_STRATEGY) e importa acá
// dinámicamente — cada estrategia vive en un subpath propio de "trystero"
// (torrent/nostr/mqtt/...) que debe existir en el import map de index.html.
//
// El password (autogenerado en room.js, viaja como tercer segmento del
// código de sala) cifra el propio intercambio de rendezvous en Trystero —
// no protege el canal P2P en sí (ya va cifrado DTLS de por sí siempre), solo
// reduce qué puede inferir un observador del relay sobre la señal de conexión.
import * as Y from 'yjs'
import { initGameStateDoc } from './shared.js'
import { TRYSTERO_STRATEGY } from '../config.js'

const APP_ID = 'asymmetry-games'

async function attachTrysteroSync(roomId, doc, strategy = TRYSTERO_STRATEGY, password) {
  const { joinRoom: trysteroJoinRoom } = await import(`trystero/${strategy}`)
  const config = password ? { appId: APP_ID, password } : { appId: APP_ID }
  const trysteroRoom = trysteroJoinRoom(config, roomId)
  const updates = trysteroRoom.makeAction('y-update')

  doc.on('update', (update, origin) => {
    if (origin === 'remote') return
    updates.send(update)
  })

  updates.onMessage(update => Y.applyUpdate(doc, update, 'remote'))

  // Al conectar un peer nuevo, le mandamos el estado completo actual —
  // reemplaza al "sync step" que hace y-webrtc/y-protocols por nosotros.
  trysteroRoom.onPeerJoin(({ peerId }) => {
    updates.send(Y.encodeStateAsUpdate(doc), { target: peerId })
  })

  return {
    destroy() { trysteroRoom.leave() }
  }
}

export async function createRoom(roomId, initialGameState, strategy, password) {
  const doc = new Y.Doc()
  const gameState = initGameStateDoc(doc, initialGameState)
  const provider = await attachTrysteroSync(roomId, doc, strategy, password)

  return { doc, provider, gameState, roomId }
}

export async function joinRoom(roomId, strategy, password) {
  const doc = new Y.Doc()
  const gameState = doc.getMap('gameState')
  const provider = await attachTrysteroSync(roomId, doc, strategy, password)

  return { doc, provider, gameState, roomId }
}
