// app/src/ui/RoomShare.js
// Código de sala + QR + botones de compartir. Vive como modal en Game.js
// mientras el host espera al rival (la sala ya está anunciada en la red
// para ese momento — ver handleCreate en Lobby.js).
import { html } from 'htm/preact'
import { useState } from 'preact/hooks'
import { getRoomUrl, parseRoomCode } from '../sync/room.js'
import { theme } from '../theme.js'
import { RoomQr } from './RoomQr.js'

const SHARE_TEXT = '¡Juega Komikan conmigo, el juego mapuche de Puma vs Perros!'

const STRATEGY_LABELS = { nostr: 'Nostr', torrent: 'BitTorrent', mqtt: 'MQTT' }

export function RoomShare({ roomId }) {
  const [copied, setCopied] = useState(false)
  const [codeCopied, setCodeCopied] = useState(false)
  const url = getRoomUrl(roomId)
  const { transport, strategy } = parseRoomCode(roomId)

  function copyUrl() {
    navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function copyCode() {
    navigator.clipboard.writeText(roomId)
    setCodeCopied(true)
    setTimeout(() => setCodeCopied(false), 2000)
  }

  function shareWhatsApp() {
    const text = encodeURIComponent(`${SHARE_TEXT} ${url}`)
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer')
  }

  function shareTelegram() {
    const text = encodeURIComponent(SHARE_TEXT)
    window.open(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${text}`, '_blank', 'noopener,noreferrer')
  }

  // Instagram (y cualquier otra app) no tiene una URL de "compartir" pública;
  // se resuelve con el share sheet nativo del dispositivo, que sí las lista.
  // Si el navegador no lo soporta (típicamente desktop), se cae a copiar el link.
  async function shareOther() {
    if (navigator.share) {
      try { await navigator.share({ title: 'Komikan', text: SHARE_TEXT, url }) } catch {}
    } else {
      copyUrl()
    }
  }

  return html`
    <div class="flex flex-col items-center gap-4 w-full">
      <p class="text-sm" style="color:${theme.slate}">Comparte este código con tu rival:</p>
      <button
        class="flex items-center gap-2 rounded-lg px-3 py-1.5 transition-colors"
        style="background:${theme.surfaceSoft};border:1px solid ${theme.hairline}"
        onClick=${copyCode}
        aria-label="Copiar código"
      >
        <span class="text-base font-bold tracking-[2px] break-all text-center" style="color:${theme.predator}">${roomId}</span>
        <i class="ph-bold ${codeCopied ? 'ph-check' : 'ph-copy'} text-sm" style="color:${theme.slate}"></i>
      </button>
      <p class="text-xs" style="color:${theme.slate}">
        ${transport === 'trystero' ? `Trystero · ${STRATEGY_LABELS[strategy]}` : 'WebRTC'}
      </p>

      <${RoomQr} value=${url} size=${152} />

      <div class="flex gap-2 w-full">
        <button
          class="flex-1 flex items-center justify-center gap-2 text-sm py-2 px-4 rounded-full transition-colors"
          style="background:${theme.surfaceSoft};color:${theme.ink};border:1px solid ${theme.hairline}"
          onClick=${copyUrl}
        ><i class="ph-bold ${copied ? 'ph-check' : 'ph-copy'} text-base"></i>${copied ? 'Copiado' : 'Copiar enlace'}</button>
      </div>

      <div class="flex gap-3">
        <button
          class="flex items-center justify-center rounded-full"
          style="width:44px;height:44px;background:#25D366;color:#0a0a0b"
          onClick=${shareWhatsApp}
          aria-label="Compartir por WhatsApp"
        ><i class="ph-bold ph-whatsapp-logo text-xl"></i></button>
        <button
          class="flex items-center justify-center rounded-full"
          style="width:44px;height:44px;background:#26A5E4;color:#0a0a0b"
          onClick=${shareTelegram}
          aria-label="Compartir por Telegram"
        ><i class="ph-bold ph-telegram-logo text-xl"></i></button>
        <button
          class="flex items-center justify-center rounded-full"
          style="width:44px;height:44px;background:${theme.surfaceSoft};color:${theme.ink};border:1px solid ${theme.hairline}"
          onClick=${shareOther}
          aria-label="Compartir por Instagram u otra app"
        ><i class="ph-bold ph-share-network text-xl"></i></button>
      </div>
    </div>
  `
}
