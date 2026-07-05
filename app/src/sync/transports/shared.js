// app/src/sync/transports/shared.js
// Lógica común a cualquier transporte: inicializar el Y.Map de estado del
// juego. Cada transporte solo decide CÓMO viajan los updates (WebRTC P2P,
// Trystero P2P vía trackers BitTorrent, WebSocket, etc.) — el modelado del
// estado en Yjs es el mismo para todos.
import * as Y from 'yjs'
export function initGameStateDoc(doc, initialGameState) {
  const gameState = doc.getMap('gameState')

  doc.transact(() => {
    for (const [key, value] of Object.entries(initialGameState)) {
      if (key === 'board') {
        // Y.Map "suelto" (no doc.getMap): un tipo compartido obtenido con
        // doc.getMap() queda registrado como raíz del documento y no puede
        // integrarse *también* como valor anidado dentro de otro Y.Map —
        // eso rompía la sincronización al llegarle la actualización al rival.
        const boardMap = new Y.Map()
        gameState.set('board', boardMap)
        for (const [nodeId, piece] of Object.entries(value)) {
          boardMap.set(nodeId, piece)
        }
      } else {
        gameState.set(key, value)
      }
    }
    gameState.set('hostId', doc.clientID)
    gameState.set('phase', 'waiting')  // esperando segundo jugador
  })

  return gameState
}
