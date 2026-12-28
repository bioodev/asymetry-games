// app/src/ui/Lobby.js
import { html } from 'htm/preact'
import { About } from './About.js'
import { useState, useEffect } from 'preact/hooks'
import { generateRoomId, getRoomIdFromUrl, getModeFromUrl, setRoomUrlParam, setAiModeUrlParam, clearUrlParams } from '../sync/room.js'
import { DEFAULT_TRANSPORT, TRYSTERO_STRATEGY, TRYSTERO_STRATEGIES } from '../sync/config.js'
import { theme } from '../theme.js'

const TURN_DURATIONS = [15, 30, 60, 90]

const STRATEGY_LABELS = { nostr: 'Nostr', torrent: 'BitTorrent', mqtt: 'MQTT' }

export function Lobby({ onStart }) {
  const [mode, setMode] = useState(null)         // 'join' | 'ai'
  const [inputCode, setInputCode] = useState('')
  const [turnDuration, setTurnDuration] = useState(30)
  const [hostRole, setHostRole] = useState('predator')
  const [transport, setTransport] = useState(DEFAULT_TRANSPORT)
  const [strategy, setStrategy] = useState(TRYSTERO_STRATEGY)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [showCreateModal, setShowCreateModal] = useState(false)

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
          class="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors"
          style="background:${showAdvanced ? theme.surfaceSoft : 'transparent'};color:${theme.slate};border:1px solid ${theme.hairline}"
          onClick=${() => setShowAdvanced(v => !v)}
        ><i class="ph-bold ph-sliders-horizontal"></i>Opciones avanzadas<i class="ph-bold ${showAdvanced ? 'ph-caret-up' : 'ph-caret-down'}"></i></button>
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

  // Rol/duración/transporte ya están elegidos en la pantalla inicial (no hay
  // paso intermedio): crear sala conecta al toque, para que el código/QR que
  // se comparta ya esté anunciado en la red y el rival no tenga que esperar
  // a que el host confirme un paso extra.
  function handleCreate() {
    const id = generateRoomId(transport, strategy)
    setRoomUrlParam(id)
    onStart({ mode: 'create', roomId: id, turnDuration, hostRole })
  }

  function CreateModal() {
    return html`
      <div
        class="fixed inset-0 flex items-center justify-center p-6 z-10"
        style="background:rgba(0,0,0,0.5)"
        onClick=${() => setShowCreateModal(false)}
      >
        <div
          class="flex flex-col items-center gap-4 w-full max-w-xs rounded-xl p-6"
          style="background:${theme.surface};border:1px solid ${theme.hairline}"
          onClick=${e => e.stopPropagation()}
        >
          <div class="flex items-center justify-between w-full">
            <p class="text-xs" style="color:${theme.slate}">Antes de crear sala:</p>
            <button
              class="flex items-center justify-center rounded-full"
              style="width:28px;height:28px;background:transparent;color:${theme.steel}"
              onClick=${() => setShowCreateModal(false)}
              aria-label="Cerrar"
            ><i class="ph-bold ph-x"></i></button>
          </div>
          <${RolePicker} />
          <${TurnDurationPicker} />
          <${TransportPicker} />
          <button
            class="w-full flex items-center justify-center gap-2 font-semibold py-3 px-6 rounded-full transition-colors"
            style="background:${theme.predator};color:${theme.canvas}"
            onClick=${handleCreate}
          ><i class="ph-bold ph-plus-circle text-lg"></i>Crear sala</button>
        </div>
      </div>
    `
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
          <button
            class="w-full flex items-center justify-center gap-2 font-semibold py-3 px-6 rounded-full transition-colors"
            style="background:${theme.predator};color:${theme.canvas}"
            onClick=${() => setShowCreateModal(true)}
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

      ${!mode && html`<${About} />`}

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

      ${mode === 'join' && html`
        <div class="flex flex-col items-center gap-4 w-full max-w-xs">
          <p class="text-xs text-center" style="color:${theme.slate}">Jugarás con el rol que el anfitrión no eligió</p>
          <input
            class="text-center text-xl font-bold tracking-[1px] py-3 px-4 rounded-lg w-full uppercase focus:outline-none"
            style="background:${theme.surfaceSoft};color:${theme.ink};border:1px solid ${theme.hairline}"
            placeholder="CÓDIGO"
            value=${inputCode}
            onInput=${e => setInputCode(e.target.value)}
            onFocus=${e => e.target.style.borderColor = theme.prey}
            onBlur=${e => e.target.style.borderColor = theme.hairline}
            maxLength="20"
          />
          <button
            class="w-full flex items-center justify-center gap-2 font-semibold py-3 px-6 rounded-full transition-colors"
            style="background:${theme.prey};color:${theme.canvas}"
            onClick=${handleJoin}
          >Unirse<i class="ph-bold ph-arrow-right text-lg"></i></button>
        </div>
      `}

      ${showCreateModal && html`<${CreateModal} />`}
    </div>
  `
}
