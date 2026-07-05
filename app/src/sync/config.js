// app/src/sync/config.js
// Configuración centralizada del transporte P2P — todo lo que se suele
// necesitar tocar para testear/ajustar sync está acá, sin tocar la lógica
// de los transportes en sync/transports/*.

// Transporte por defecto al crear una sala (elegible en el Lobby, detrás de
// "Opciones avanzadas"). 'trystero' no requiere mantener ningún servidor
// propio (usa redes públicas para el rendezvous); 'webrtc' (y-webrtc) queda
// disponible como alternativa/prueba de concepto. El código de sala codifica
// el transporte+estrategia elegidos (ver SUFFIX_BY_CONFIG en room.js), así
// que este valor solo aplica como default al generar un código nuevo, o
// como fallback si un código viejo/mal tipeado no trae sufijo reconocible.
export const DEFAULT_TRANSPORT = 'trystero'

// Estrategia de red de Trystero — cada una usa una infraestructura pública
// distinta para el rendezvous (nunca para el tablero/jugadas, eso es P2P
// siempre). Debe existir la entrada "trystero/<strategy>" en el import map
// de index.html. 'nostr' es el default recomendado por la propia librería:
// 45 relays públicos (conecta a 5) vs solo 2 trackers de 'torrent' — mucha
// más redundancia si algún relay/tracker cae. 'mqtt' usa brokers públicos
// (no descentralizado). Elegible en el Lobby; queda codificado en el
// código de sala (letra N/B/M), no depende de query params.
export const TRYSTERO_STRATEGY = 'nostr'
export const TRYSTERO_STRATEGIES = ['nostr', 'torrent', 'mqtt']

// Servidor de signaling público por defecto de y-webrtc (solo handshake
// SDP/ICE, nunca ve el estado del juego). `signaling.yjs.dev` y
// `y-webrtc-signaling-eu.herokuapp.com` están caídos; este sí responde.
export const WEBRTC_PUBLIC_SIGNALING = 'wss://y-webrtc-eu.fly.dev'

// Servidor de signaling propio/adicional (ej. un túnel cloudflared local
// mientras testeás: `cloudflared tunnel --url http://localhost:4444` con
// `npx -p y-webrtc y-webrtc-signaling` corriendo). Se antepone al público
// como primera opción SOLO si ENABLE_CUSTOM_WEBRTC_SIGNALING es true —
// dejarlo en false usa únicamente el servidor público de arriba.
export const ENABLE_CUSTOM_WEBRTC_SIGNALING = false
export const CUSTOM_WEBRTC_SIGNALING_URL = 'wss://CAMBIAME.trycloudflare.com'
