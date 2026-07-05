// app/src/ui/Lobby.js
import { html } from 'htm/preact'
import { useState, useEffect } from 'preact/hooks'
import { generateRoomId, getRoomIdFromUrl, getRoomUrl, getModeFromUrl, setRoomUrlParam, setAiModeUrlParam, clearUrlParams, parseRoomCode } from '../sync/room.js'
import { DEFAULT_TRANSPORT, TRYSTERO_STRATEGY, TRYSTERO_STRATEGIES } from '../sync/config.js'
import { theme } from '../theme.js'
import { RoomQr } from './RoomQr.js'

const SHARE_TEXT = '¡Jugá Komikan conmigo, el juego mapuche de Puma vs Perros!'

const TURN_DURATIONS = [15, 30, 60, 90]

const STRATEGY_LABELS = { nostr: 'Nostr', torrent: 'BitTorrent', mqtt: 'MQTT' }

export function Lobby({ onStart }) {
  const [mode, setMode] = useState(null)         // 'create' | 'join' | 'ai'
  const [roomId, setRoomId] = useState('')
  const [inputCode, setInputCode] = useState('')
  const [copied, setCopied] = useState(false)
  const [turnDuration, setTurnDuration] = useState(30)
  const [hostRole, setHostRole] = useState('predator')
  const [transport, setTransport] = useState(DEFAULT_TRANSPORT)
  const [strategy, setStrategy] = useState(TRYSTERO_STRATEGY)
  const [showAdvanced, setShowAdvanced] = useState(false)

  // Auto-join si hay ?room= en la URL. El modo IA siempre pasa por la
  // selección de rol, así que ?mode=ai solo preselecciona la pantalla.
  useEffect(() => {
    const urlRoom = getRoomIdFromUrl()
    if (urlRoom) {
      onStart({ mode: 'join', roomId: urlRoom })
      return
    }
    if (getModeFromUrl() === 'ai') {
      setMode('ai')
    }
  }, [])

  function handlePickAiRole(humanRole) {
    setAiModeUrlParam()
    onStart({ mode: 'ai', humanRole, turnDuration })
  }

  function RolePicker() {
    return html`
      <div class="flex flex-col items-center gap-2 w-full">
        <p class="text-xs" style="color:${theme.slate}">Tu rol</p>
        <div class="flex gap-2 w-full">
          <button
            class="flex-1 flex items-center justify-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold transition-colors"
            style=${hostRole === 'predator'
              ? `background:${theme.predator};color:${theme.canvas}`
              : `background:${theme.surfaceSoft};color:${theme.ink};border:1px solid ${theme.hairline}`}
            onClick=${() => setHostRole('predator')}
          ><i class="ph-bold ph-paw-print"></i>Puma/Pangi</button>
          <button
            class="flex-1 flex items-center justify-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold transition-colors"
            style=${hostRole === 'prey'
              ? `background:${theme.prey};color:${theme.canvas}`
              : `background:${theme.surfaceSoft};color:${theme.ink};border:1px solid ${theme.hairline}`}
            onClick=${() => setHostRole('prey')}
          ><i class="ph-bold ph-footprints"></i>Perros/Pu Trewa</button>
        </div>
      </div>
    `
  }

  function TurnDurationPicker() {
    return html`
      <div class="flex flex-col items-center gap-2 w-full">
        <p class="text-xs" style="color:${theme.slate}">Tiempo por turno</p>
        <div class="flex gap-2">
          ${TURN_DURATIONS.map(secs => html`
            <button
              key=${secs}
              class="rounded-full px-4 py-1.5 text-sm font-semibold transition-colors"
              style=${turnDuration === secs
                ? `background:${theme.predator};color:${theme.canvas}`
                : `background:${theme.surfaceSoft};color:${theme.ink};border:1px solid ${theme.hairline}`}
              onClick=${() => setTurnDuration(secs)}
            >${secs}s</button>
          `)}
        </div>
      </div>
    `
  }

  function TransportPicker() {
    return html`
      <div class="flex flex-col items-center gap-2 w-full">
        <button
          class="text-xs underline"
          style="color:${theme.slate}"
          onClick=${() => setShowAdvanced(v => !v)}
        >Opciones avanzadas ${showAdvanced ? '▴' : '▾'}</button>
        ${showAdvanced && html`
          <div class="flex flex-col items-center gap-2 w-full">
            <div class="flex gap-2 w-full">
              ${['trystero', 'webrtc'].map(t => html`
                <button
                  key=${t}
                  class="flex-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors"
                  style=${transport === t
                    ? `background:${theme.predator};color:${theme.canvas}`
                    : `background:${theme.surfaceSoft};color:${theme.ink};border:1px solid ${theme.hairline}`}
                  onClick=${() => setTransport(t)}
                >${t === 'trystero' ? 'Trystero' : 'WebRTC'}</button>
              `)}
            </div>
            ${transport === 'trystero' && html`
              <div class="flex gap-2 w-full">
                ${TRYSTERO_STRATEGIES.map(s => html`
                  <button
                    key=${s}
                    class="flex-1 rounded-full px-2 py-1 text-xs font-semibold transition-colors"
                    style=${strategy === s
                      ? `background:${theme.prey};color:${theme.canvas}`
                      : `background:${theme.surfaceSoft};color:${theme.ink};border:1px solid ${theme.hairline}`}
                    onClick=${() => setStrategy(s)}
                  >${STRATEGY_LABELS[s]}</button>
                `)}
              </div>
            `}
          </div>
        `}
      </div>
    `
  }

  function handleCreate() {
    const id = generateRoomId(transport, strategy)
    setRoomId(id)
    setMode('create')
    setRoomUrlParam(id)
  }

  function copyUrl() {
    navigator.clipboard.writeText(getRoomUrl(roomId))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function shareWhatsApp() {
    const text = encodeURIComponent(`${SHARE_TEXT} ${getRoomUrl(roomId)}`)
    window.open(`https://wa.me/?text=${text}`, '_blank')
  }

  function shareTelegram() {
    const url = encodeURIComponent(getRoomUrl(roomId))
    const text = encodeURIComponent(SHARE_TEXT)
    window.open(`https://t.me/share/url?url=${url}&text=${text}`, '_blank')
  }

  // Instagram (y cualquier otra app) no tiene una URL de "compartir" pública;
  // se resuelve con el share sheet nativo del dispositivo, que sí las lista.
  // Si el navegador no lo soporta (típicamente desktop), se cae a copiar el link.
  async function shareOther() {
    const url = getRoomUrl(roomId)
    if (navigator.share) {
      try { await navigator.share({ title: 'Komikan', text: SHARE_TEXT, url }) } catch {}
    } else {
      copyUrl()
    }
  }

  function handleJoin() {
    if (inputCode.trim().length > 0) {
      const code = inputCode.trim().toUpperCase()
      setRoomUrlParam(code)
      onStart({ mode: 'join', roomId: code })
    }
  }

  function handleBack() {
    clearUrlParams()
    setMode(null)
  }

  return html`
    <div class="flex flex-col items-center justify-center h-[100dvh] w-[100dvw] gap-8 p-8" style="background:${theme.canvas}">
      ${!!mode && html`
        <button
          class="fixed flex items-center justify-center rounded-full"
          style="top:16px;left:16px;width:36px;height:36px;background:transparent;color:${theme.steel};border:1px solid ${theme.hairline}"
          onClick=${handleBack}
          aria-label="Volver"
        ><i class="ph-bold ph-arrow-left"></i></button>
      `}
      ${!mode && html`
        <div class="flex flex-col items-center gap-1">
          <h1 class="text-4xl font-semibold tracking-tight" style="color:${theme.inkStrong}">🐆 KOMIKAN 🐕</h1>
          <p class="text-base font-medium" style="color:${theme.slate}">Cómelo todo</p>
          <p class="text-sm text-center" style="color:${theme.slate}">Juego asimétrico Mapuche<br />1 Puma/Pangi vs 12 Perros/Pu Trewa</p>
        </div>
      `}

      ${!mode && html`
        <div class="flex flex-col gap-4 w-full max-w-xs">
          <${TransportPicker} />
          <button
            class="flex items-center justify-center gap-2 font-semibold py-3 px-6 rounded-full transition-colors"
            style="background:${theme.predator};color:${theme.canvas}"
            onClick=${handleCreate}
          ><i class="ph-bold ph-plus-circle text-lg"></i>Crear sala</button>
          <button
            class="flex items-center justify-center gap-2 font-semibold py-3 px-6 rounded-full transition-colors"
            style="background:${theme.prey};color:${theme.canvas}"
            onClick=${() => setMode('join')}
          ><i class="ph-bold ph-sign-in text-lg"></i>Unirse a sala</button>
          <button
            class="flex items-center justify-center gap-2 font-semibold py-3 px-6 rounded-full transition-colors"
            style="background:transparent;color:${theme.predator};border:1px solid ${theme.predator}"
            onClick=${() => { setAiModeUrlParam(); setMode('ai') }}
          ><i class="ph-bold ph-robot text-lg"></i>Jugar vs IA</button>
        </div>
      `}

      ${mode === 'ai' && html`
        <div class="flex flex-col items-center gap-4 w-full max-w-xs">
          <${TurnDurationPicker} />
          <p class="text-sm text-center" style="color:${theme.slate}">¿Con quién quieres jugar?</p>
          <button
            class="w-full flex items-center justify-center gap-2 font-semibold py-3 px-6 rounded-full transition-colors"
            style="background:${theme.predator};color:${theme.canvas}"
            onClick=${() => handlePickAiRole('predator')}
          ><i class="ph-bold ph-paw-print text-lg"></i>Puma/Pangi</button>
          <button
            class="w-full flex items-center justify-center gap-2 font-semibold py-3 px-6 rounded-full transition-colors"
            style="background:${theme.prey};color:${theme.canvas}"
            onClick=${() => handlePickAiRole('prey')}
          ><i class="ph-bold ph-footprints text-lg"></i>Perros/Pu Trewa</button>
        </div>
      `}

      ${mode === 'create' && html`
        <div class="flex flex-col items-center gap-4 w-full max-w-sm rounded-xl p-8" style="background:${theme.surface};border:1px solid ${theme.hairline}">
          <p class="text-sm" style="color:${theme.slate}">Comparte este código con tu rival:</p>
          <div class="text-3xl font-bold tracking-[2px] break-all text-center" style="color:${theme.predator}">${roomId}</div>
          <p class="text-xs" style="color:${theme.slate}">
            ${roomId && (parseRoomCode(roomId).transport === 'trystero'
              ? `Trystero · ${STRATEGY_LABELS[parseRoomCode(roomId).strategy]}`
              : 'WebRTC')}
          </p>

          <${RoomQr} value=${getRoomUrl(roomId)} size=${152} />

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

          <${RolePicker} />
          <${TurnDurationPicker} />
          <button
            class="mt-2 w-full flex items-center justify-center gap-2 font-semibold py-3 px-8 rounded-full transition-colors"
            style="background:${theme.predator};color:${theme.canvas}"
            onClick=${() => onStart({ mode: 'create', roomId, turnDuration, hostRole })}
          >Esperar rival<i class="ph-bold ph-arrow-right text-lg"></i></button>
        </div>
      `}

      ${mode === 'join' && html`
        <div class="flex flex-col items-center gap-4 w-full max-w-xs">
          <p class="text-xs text-center" style="color:${theme.slate}">Jugarás con el rol que el anfitrión no eligió</p>
          <input
            class="text-center text-2xl font-bold tracking-[4px] py-3 px-4 rounded-lg w-full uppercase focus:outline-none"
            style="background:${theme.surfaceSoft};color:${theme.ink};border:1px solid ${theme.hairline}"
            placeholder="CÓDIGO"
            value=${inputCode}
            onInput=${e => setInputCode(e.target.value)}
            onFocus=${e => e.target.style.borderColor = theme.prey}
            onBlur=${e => e.target.style.borderColor = theme.hairline}
            maxLength="6"
          />
          <button
            class="w-full flex items-center justify-center gap-2 font-semibold py-3 px-6 rounded-full transition-colors"
            style="background:${theme.prey};color:${theme.canvas}"
            onClick=${handleJoin}
          >Unirse<i class="ph-bold ph-arrow-right text-lg"></i></button>
        </div>
      `}
    </div>
  `
}
