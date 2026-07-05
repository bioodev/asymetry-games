// app/src/sync/transports/webrtc.js
// Transporte P2P vía y-webrtc: WebRTC real entre navegadores, con un
// servidor de signaling solo para el handshake inicial (SDP/ICE) — el
// tablero y los movimientos viajan siempre P2P, nunca por ese servidor.
//
// Prueba de concepto, deshabilitada en la UI (ver room.js) — servidor(es) y
// toggle de fallback/custom se configuran en sync/config.js.
import * as Y from 'yjs'
import { WebrtcProvider } from 'y-webrtc'
import { initGameStateDoc } from './shared.js'
import {
  WEBRTC_PUBLIC_SIGNALING,
  ENABLE_CUSTOM_WEBRTC_SIGNALING,
  CUSTOM_WEBRTC_SIGNALING_URL
} from '../config.js'

const SIGNALING_SERVERS = ENABLE_CUSTOM_WEBRTC_SIGNALING
  ? [CUSTOM_WEBRTC_SIGNALING_URL, WEBRTC_PUBLIC_SIGNALING]
  : [WEBRTC_PUBLIC_SIGNALING]

export async function createRoom(roomId, initialGameState) {
  const doc = new Y.Doc()
  const provider = new WebrtcProvider(`asymmetry-games-${roomId}`, doc, {
    signaling: SIGNALING_SERVERS
  })

  const gameState = initGameStateDoc(doc, initialGameState)

  return { doc, provider, gameState, roomId }
}

export async function joinRoom(roomId) {
  const doc = new Y.Doc()
  const provider = new WebrtcProvider(`asymmetry-games-${roomId}`, doc, {
    signaling: SIGNALING_SERVERS
  })

  const gameState = doc.getMap('gameState')

  return { doc, provider, gameState, roomId }
}
