// app/src/ui/Game.js
import { html } from 'htm/preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { Board } from '../renderer/Board.js'
import { Timer } from './Timer.js'
import { buildKomikanGraph } from '../engine/graph.js'
import { createInitialState, applyMove, checkWinner } from '../engine/komikan.js'
import { getValidMoves, getValidCaptures } from '../engine/moves.js'
import { computeAiMove, computeAiPumaMove } from '../engine/ai.js'
import { createRoom, joinRoom, publishMove, clearUrlParams, getPeerId, seatKey, claimSeat } from '../sync/room.js'
import { theme, factionColor } from '../theme.js'
import { RoomShare } from './RoomShare.js'
import confetti from 'canvas-confetti'

const graph = buildKomikanGraph()

export function Game({ roomConfig, myRole: myRoleProp, isAiSeries, seriesWin, champion, onGameEnd, onRematch }) {
  const [gameState, setGameState]   = useState(null)
  const [selected,  setSelected]    = useState(null)
  const [targets,   setTargets]     = useState([])
  const [cursor,    setCursor]      = useState(null)
  const [showHelp,  setShowHelp]    = useState(false)
  const [showShare, setShowShare]   = useState(false)
  const [status,    setStatus]      = useState('Iniciando...')
  const [seatRejected, setSeatRejected] = useState(false)
  const seatClaimedRef = useRef(false)
  const peerIdRef = useRef(null)
  if (peerIdRef.current === null) peerIdRef.current = getPeerId()
  const [chainState, setChainState] = useState(null)  // tablero provisorio durante una cadena de capturas sin confirmar
  const stateRef    = useRef(null)
  const syncRef     = useRef(null)
  const aiTimerRef  = useRef(null)
  const selectedRef = useRef(null)
  const targetsRef  = useRef([])
  const cursorRef   = useRef(null)
  const chainCapturesRef = useRef([])   // saltos ya ejecutados en la cadena actual
  const chainStateRef    = useRef(null) // tablero provisorio (espejo de chainState, legible sin esperar el re-render)
  const chainStartGsRef  = useRef(null) // estado sincronizado previo al inicio de la cadena

  const isAiMode = roomConfig.mode === 'ai'

  // El host elige rol al crear la sala; el invitado no elige, hereda el
  // contrario apenas sincroniza el estado (myRoleProp llega null hasta entonces).
  const myRole = myRoleProp ?? (gameState?.hostRole
    ? (gameState.hostRole === 'predator' ? 'prey' : 'predator')
    : null)

  // Aplica movimiento local y sincroniza con YDoc si existe conexión
  function applyAndSync(move, gs) {
    const next = applyMove(gs, move)
    next.winner = checkWinner(next, graph)
    next.turnStartedAt = Date.now()
    stateRef.current = next
    setGameState(next)
    const s = syncRef.current
    if (s?.gameState) publishMove(s.gameState, next)
    return next
  }

  useEffect(() => {
    const initial = {
      ...createInitialState(roomConfig.turnDuration ?? 30),
      // En PvP el reloj arranca recién cuando ambos confirman estar listos
      // (ver efecto "ambos listos" más abajo) — evita que el turno del host
      // empiece a correr mientras el rival todavía está conectando.
      turnStartedAt: isAiMode ? Date.now() : null,
      hostRole: roomConfig.hostRole ?? 'predator',
      // El host reclama su propio asiento al crear la sala (ver claimSeat en
      // sync/room.js): así el "seat lock" cubre ambos roles, no solo al
      // invitado.
      ...(isAiMode ? {} : { [seatKey(roomConfig.hostRole ?? 'predator')]: peerIdRef.current }),
    }
    let sync = null
    let unobserve = null
    let cancelled = false

    function readYDoc(ydoc) {
      const boardMap = ydoc.get('board')
      const board = {}
      if (boardMap) boardMap.forEach((v, k) => { board[k] = v })
      return {
        board,
        currentPlayer: ydoc.get('currentPlayer') ?? 'predator',
        turn:          ydoc.get('turn')          ?? 1,
        captured:      ydoc.get('captured')      ?? 0,
        turnStartedAt: ydoc.get('turnStartedAt'),
        turnDuration:  ydoc.get('turnDuration')  ?? 30,
        winner:        ydoc.get('winner')        ?? null,
        hostRole:      ydoc.get('hostRole')      ?? null,
        readyPredator: ydoc.get('readyPredator') ?? false,
        readyPrey:     ydoc.get('readyPrey')     ?? false,
        predatorPeerId: ydoc.get('predatorPeerId') ?? null,
        preyPeerId:     ydoc.get('preyPeerId')     ?? null,
      }
    }

    if (isAiMode) {
      stateRef.current = initial
      setGameState(initial)
      setStatus('')
    } else {
      setStatus(roomConfig.mode === 'create' ? 'Esperando rival...' : 'Conectando...')

      // createRoom/joinRoom son async (esperan a resolver el signaling propio,
      // ver sync/room.js): si el componente se desmonta antes de que resuelvan,
      // "cancelled" evita que se pise un provider ya destruido.
      const setup = roomConfig.mode === 'create'
        ? createRoom(roomConfig.roomId, initial)
        : joinRoom(roomConfig.roomId)

      setup.then(s => {
        if (cancelled) { s.provider.destroy(); return }
        sync = s
        syncRef.current = s

        const obs = () => {
          const gs = readYDoc(s.gameState)
          stateRef.current = gs
          setGameState(gs)
          setStatus('')

          // El invitado reclama el asiento del rol que no es el del host
          // apenas conoce ese hostRole (una sola vez): si ya está tomado por
          // otro peerId, esta pestaña queda como espectador rechazado en vez
          // de heredar el rol y poder jugar movimientos ajenos.
          if (roomConfig.mode === 'join' && !seatClaimedRef.current && gs.hostRole) {
            seatClaimedRef.current = true
            const joinRole = gs.hostRole === 'predator' ? 'prey' : 'predator'
            if (!claimSeat(s.gameState, joinRole, peerIdRef.current)) {
              setSeatRejected(true)
            }
          }
        }
        s.gameState.observe(obs)
        unobserve = () => s.gameState.unobserve(obs)

        // .observe() solo dispara para cambios *futuros*: el host ya pobló su
        // propio estado inicial dentro de createRoom (antes de que este observer
        // existiera), y si el invitado llega a sincronizar el estado completo
        // antes de este punto tampoco vería el disparo. Se llama una vez a mano
        // para levantar lo que ya esté presente en ese momento.
        if (s.gameState.size > 0) obs()
      })
    }

    return () => {
      cancelled = true
      if (unobserve) unobserve()
      if (sync) sync.provider.destroy()
      if (aiTimerRef.current) clearTimeout(aiTimerRef.current)
    }
  }, [])

  // Turno de la IA (controla el rol que el humano no eligió)
  useEffect(() => {
    if (!isAiMode) return
    const aiRole = myRole === 'predator' ? 'prey' : 'predator'
    const gs = stateRef.current
    if (!gs || gs.currentPlayer !== aiRole || gs.winner) return

    aiTimerRef.current = setTimeout(() => {
      const fresh = stateRef.current
      if (!fresh || fresh.currentPlayer !== aiRole || fresh.winner) return
      const aiMove = aiRole === 'predator'
        ? computeAiPumaMove(fresh, graph)
        : computeAiMove(fresh, graph)
      if (aiMove) {
        applyAndSync(aiMove.type === 'capture'
          ? aiMove
          : { type: 'move', from: aiMove.from, to: aiMove.to }, fresh)
      } else {
        const next = { ...fresh, currentPlayer: myRole, turnStartedAt: Date.now(), turn: fresh.turn + 1 }
        stateRef.current = next
        setGameState(next)
      }
    }, 700)

    return () => clearTimeout(aiTimerRef.current)
  }, [gameState?.turn, gameState?.currentPlayer, myRole])

  // Cuando ambos jugadores confirmaron estar listos, el host (único escritor,
  // para no pisarse con timestamps distintos) arranca el reloj del turno 1.
  useEffect(() => {
    if (isAiMode || roomConfig.mode !== 'create') return
    const gs = gameState
    if (!gs || gs.turnStartedAt || gs.winner) return
    if (gs.readyPredator && gs.readyPrey) {
      const s = syncRef.current
      if (!s?.gameState) return
      s.gameState.doc.transact(() => {
        s.gameState.set('turnStartedAt', Date.now())
      })
    }
  }, [gameState?.readyPredator, gameState?.readyPrey])

  function markReady() {
    const s = syncRef.current
    if (!s?.gameState || !myRole || seatRejected) return
    const key = myRole === 'predator' ? 'readyPredator' : 'readyPrey'
    s.gameState.doc.transact(() => { s.gameState.set(key, true) })
  }

  // Inicializa el cursor de teclado al llegar el turno local, si no había uno
  useEffect(() => {
    const gs = gameState
    if (!gs || cursorRef.current || !isLocalTurn(gs)) return
    const myPiece = myRole === 'prey' ? 'sheep' : 'puma'
    const first = Object.keys(gs.board).find(id => gs.board[id] === myPiece)
    if (first) { cursorRef.current = first; setCursor(first) }
  }, [gameState?.turn, gameState?.currentPlayer])

  function isLocalTurn(gs) {
    if (seatRejected) return false  // espectador: alguien más ya ocupa este rol
    if (!gs || !gs.turnStartedAt) return false  // partida no arrancó (sala de espera)
    return gs.currentPlayer === myRole
  }

  function selectPiece(nodeId, gs) {
    const moves = getValidMoves(nodeId, gs, graph)
    const caps  = getValidCaptures(nodeId, gs, graph)
    setSelected(nodeId)
    setTargets([...moves, ...caps.map(c => c.to)])
    selectedRef.current = nodeId
    targetsRef.current  = [...moves, ...caps.map(c => c.to)]
  }

  // Aplica la cadena de capturas acumulada (si existe) como un único movimiento
  // y limpia el estado provisorio de la cadena
  function finalizeChain() {
    if (chainCapturesRef.current.length === 0) return
    applyAndSync({ type: 'capture', captures: chainCapturesRef.current }, chainStartGsRef.current)
    chainCapturesRef.current = []
    chainStartGsRef.current = null
    chainStateRef.current = null
    setChainState(null)
  }

  function deselect() {
    setSelected(null)
    setTargets([])
    selectedRef.current = null
    targetsRef.current  = []
    finalizeChain()  // si había una cadena de capturas sin confirmar, se cierra el turno
  }

  function confirmMove(nodeId, gs) {
    const chaining = chainCapturesRef.current.length > 0
    const activeGs = chaining ? chainStateRef.current : gs
    const from = selectedRef.current
    const moves = chaining ? [] : getValidMoves(from, activeGs, graph)
    const caps  = getValidCaptures(from, activeGs, graph)

    if (!chaining && moves.includes(nodeId)) {
      applyAndSync({ type: 'move', from, to: nodeId }, gs)
      deselect()
      return
    }

    const cap = caps.find(c => c.to === nodeId)
    if (!cap) { deselect(); return }

    if (!chaining) chainStartGsRef.current = gs

    const board = { ...activeGs.board }
    board[cap.to] = 'puma'
    board[cap.from] = null
    board[cap.over] = null
    const nextGs = { ...activeGs, board, captured: activeGs.captured + 1 }

    chainCapturesRef.current = [...chainCapturesRef.current, cap]
    chainStateRef.current = nextGs
    setChainState(nextGs)

    const further = getValidCaptures(cap.to, nextGs, graph)
    if (further.length > 0) {
      // El puma puede seguir encadenando: queda seleccionado, solo se ofrecen más capturas
      setSelected(cap.to)
      setTargets(further.map(c => c.to))
      selectedRef.current = cap.to
      targetsRef.current  = further.map(c => c.to)
    } else {
      finalizeChain()
      deselect()
    }
  }

  function handleNodeClick(nodeId) {
    const gs = stateRef.current  // ref: nunca closure stale
    if (!gs || gs.winner) return
    if (!isLocalTurn(gs)) return

    const chaining = chainCapturesRef.current.length > 0
    const myPiece = myRole === 'prey' ? 'sheep' : 'puma'
    const board = chaining ? chainStateRef.current.board : gs.board

    // Click en propia pieza → seleccionar (deshabilitado a mitad de una cadena)
    if (!chaining && board[nodeId] === myPiece) {
      selectPiece(nodeId, gs)
      return
    }

    // Click en destino válido → mover / seguir capturando
    if (selectedRef.current && targetsRef.current.includes(nodeId)) {
      confirmMove(nodeId, gs)
      return
    }

    // Click en otro lugar → deseleccionar (o terminar la cadena de capturas)
    deselect()
  }

  // Navegación por teclado: cursor sobre el grafo + Espacio/Enter/Escape
  useEffect(() => {
    const DIRS = {
      ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
      ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
      ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
      ArrowRight: [1, 0], d: [1, 0], D: [1, 0],
    }
    // cos(67.5°) ≈ 0.3827 — cono de alineación para elegir el vecino
    const MIN_ALIGN = Math.cos(67.5 * Math.PI / 180)

    function moveCursor(dx, dy) {
      const node = graph.nodes[cursorRef.current]
      if (!node) return
      const len = Math.hypot(dx, dy)
      let best = null, bestAlign = -Infinity
      for (const nid of node.neighbors) {
        const n = graph.nodes[nid]
        const vx = n.x - node.x, vy = n.y - node.y
        const vlen = Math.hypot(vx, vy)
        const align = (vx * dx + vy * dy) / (vlen * len)
        if (align > bestAlign) { bestAlign = align; best = nid }
      }
      if (best && bestAlign >= MIN_ALIGN) {
        cursorRef.current = best
        setCursor(best)
      }
    }

    function onKeyDown(e) {
      const gs = stateRef.current
      if (!gs || gs.winner) return
      if (!isLocalTurn(gs)) return

      if (e.key in DIRS) {
        e.preventDefault()
        if (!cursorRef.current) {
          const myPiece = myRole === 'prey' ? 'sheep' : 'puma'
          const first = Object.keys(gs.board).find(id => gs.board[id] === myPiece)
          if (first) { cursorRef.current = first; setCursor(first) }
          return
        }
        const [dx, dy] = DIRS[e.key]
        moveCursor(dx, dy)
        return
      }

      if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault()
        if (selectedRef.current || !cursorRef.current) return
        const myPiece = myRole === 'prey' ? 'sheep' : 'puma'
        if (gs.board[cursorRef.current] === myPiece) selectPiece(cursorRef.current, gs)
        return
      }

      if (e.key === 'Enter') {
        e.preventDefault()
        if (!selectedRef.current || !cursorRef.current) return
        if (targetsRef.current.includes(cursorRef.current)) confirmMove(cursorRef.current, gs)
        return
      }

      if (e.key === 'Escape') {
        e.preventDefault()
        deselect()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isAiMode, myRole])

  // Notifica al contenedor cuando termina la partida (para la regla del campeón)
  useEffect(() => {
    if (gameState?.winner) onGameEnd?.(gameState.winner)
  }, [gameState?.winner])

  // Confetti al ganar la partida
  useEffect(() => {
    if (gameState?.winner && gameState.winner === myRole) {
      confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } })
    }
  }, [gameState?.winner])

  function handleTimeout() {
    const gs = stateRef.current
    const isMyTurn = gs?.currentPlayer === myRole
    if (!gs || !isMyTurn || gs.winner) return

    // Si el tiempo se acaba en medio de una cadena de capturas, se confirma lo
    // ya capturado (finalizeChain ya cambia de turno) en vez de duplicar el cambio
    if (chainCapturesRef.current.length > 0) {
      finalizeChain()
      return
    }

    // El movimiento es obligatorio: si se acaba el tiempo, se ejecuta uno al azar
    // entre los válidos (el puma reutiliza la heurística de la IA, que encadena
    // capturas si puede). Solo se pasa el turno si no hay ningún movimiento legal.
    const forcedMove = gs.currentPlayer === 'predator'
      ? computeAiPumaMove(gs, graph)
      : computeAiMove(gs, graph)

    if (forcedMove) {
      applyAndSync(forcedMove.type === 'capture'
        ? forcedMove
        : { type: 'move', from: forcedMove.from, to: forcedMove.to }, gs)
      return
    }

    const next = {
      ...gs,
      currentPlayer: gs.currentPlayer === 'predator' ? 'prey' : 'predator',
      turnStartedAt: Date.now(),
      turn: gs.turn + 1,
    }
    stateRef.current = next
    setGameState(next)
    const s = syncRef.current
    if (s?.gameState) publishMove(s.gameState, next)
  }

  const gs = gameState
  const displayGs = chainState ?? gs  // durante una cadena de capturas, refleja el tablero provisorio
  const isMyTurn = gs?.currentPlayer === myRole

  const turnLabel = gs?.currentPlayer === 'predator'
    ? `Puma/Pangi${isMyTurn ? ' (tú)' : isAiMode ? ' (IA)' : ''}`
    : `Perros/Pu Trewa${isMyTurn ? ' (tú)' : isAiMode ? ' (IA)' : ''}`

  const turnColor = gs?.currentPlayer ? factionColor(gs.currentPlayer) : theme.ink
  const winnerColor = gs?.winner ? factionColor(gs.winner) : theme.ink

  const myReadyKey = myRole === 'predator' ? 'readyPredator' : 'readyPrey'
  const rivalReadyKey = myRole === 'predator' ? 'readyPrey' : 'readyPredator'
  const amIReady = !!gs?.[myReadyKey]
  const isRivalReady = !!gs?.[rivalReadyKey]
  const showWaitingRoom = !isAiMode && !!gs && !!myRole && !gs.turnStartedAt && !gs.winner && !seatRejected
  const isConnected = isRivalReady

  if (seatRejected) {
    return html`
      <div class="flex flex-col items-center justify-center h-[100dvh] w-[100dvw] gap-4 p-8 text-center" style="background:${theme.canvas}">
        <i class="ph-bold ph-users-three text-4xl" style="color:${theme.slate}"></i>
        <div class="text-xl font-semibold" style="color:${theme.ink}">Sala llena</div>
        <p class="text-sm max-w-xs" style="color:${theme.slate}">Ya hay dos jugadores en esta sala. No puedes jugar movimientos aquí.</p>
        <button
          class="flex items-center justify-center gap-2 font-semibold py-3 px-6 rounded-full transition-colors"
          style="background:${theme.surfaceSoft};color:${theme.ink};border:1px solid ${theme.hairline}"
          onClick=${() => { clearUrlParams(); window.location.reload() }}
        ><i class="ph-bold ph-house"></i>Volver al menú</button>
      </div>
    `
  }

  return html`
    <div class="flex flex-col items-center w-[100dvw] min-h-[100dvh] overflow-auto py-4 gap-3" style="background:${theme.canvas}">

      <button
        class="fixed flex items-center justify-center rounded-full"
        style="top:16px;left:16px;width:36px;height:36px;background:${theme.surface};color:${theme.steel};border:1px solid ${theme.hairline};z-index:40"
        onClick=${() => { clearUrlParams(); window.location.reload() }}
        aria-label="Volver al menú"
      ><i class="ph-bold ph-arrow-left"></i></button>

      <!-- HUD superior -->
      <div class="flex gap-2 flex-wrap justify-center px-2">
        ${!isAiMode && html`
          <div
            class="rounded-lg px-3 py-2 text-sm text-center min-w-[80px]"
            style="background:${theme.surface}"
            title=${isConnected ? 'Conectado con el rival' : 'Conectando con el rival...'}
          >
            <div class="text-xs mb-0.5" style="color:${theme.slate}">Rival</div>
            <div class="flex items-center justify-center gap-1.5 font-semibold" style="color:${isConnected ? theme.success : theme.predator}">
              <span
                class="rounded-full ${isConnected ? '' : 'animate-pulse'}"
                style="width:9px;height:9px;background:${isConnected ? theme.success : theme.predator}"
              ></span>
              ${isConnected ? 'Conectado' : 'Conectando'}
            </div>
          </div>
        `}

        <div class="rounded-lg px-3 py-2 text-sm text-center min-w-[80px]" style="background:${theme.surface}">
          <div class="text-xs mb-0.5" style="color:${theme.slate}">Jugador</div>
          <div class="flex items-center justify-center gap-1 font-semibold" style="color:${turnColor}">
            <i class="ph-bold ${gs?.currentPlayer === 'predator' ? 'ph-paw-print' : 'ph-footprints'}"></i>
            ${turnLabel}
          </div>
        </div>

        ${gs?.turnStartedAt && html`
          <${Timer}
            turnStartedAt=${gs.turnStartedAt}
            turnDuration=${gs.turnDuration ?? 30}
            isMyTurn=${isMyTurn}
            onTimeout=${handleTimeout}
            accentColor=${turnColor}
          />
        `}

        <div class="rounded-lg px-3 py-2 text-sm text-center min-w-[70px]" style="background:${theme.surface}">
          <div class="text-xs mb-0.5" style="color:${theme.slate}">Capturas</div>
          <div class="flex items-center justify-center gap-1 font-semibold" style="color:${theme.predator}">
            <i class="ph-bold ph-target"></i>${displayGs?.captured ?? 0} / 9
          </div>
        </div>

        <div class="rounded-lg px-3 py-2 text-sm text-center min-w-[55px]" style="background:${theme.surface}">
          <div class="text-xs mb-0.5" style="color:${theme.slate}">Turno</div>
          <div class="flex items-center justify-center gap-1 font-semibold" style="color:${theme.ink}">
            <i class="ph-bold ph-hourglass-medium"></i>${gs?.turn ?? 1}
          </div>
        </div>

        ${!isAiMode && roomConfig.mode === 'create' && html`
          <button
            class="rounded-lg px-3 py-2 text-sm font-semibold min-w-[40px]"
            style="background:${theme.surface};color:${theme.ink};border:1px solid ${theme.hairline}"
            onClick=${() => setShowShare(true)}
            aria-label="Compartir sala"
          ><i class="ph-bold ph-share-network"></i></button>
        `}

        <button
          class="rounded-lg px-3 py-2 text-sm font-semibold min-w-[40px]"
          style="background:${theme.surface};color:${theme.ink};border:1px solid ${theme.hairline}"
          onClick=${() => setShowHelp(true)}
          aria-label="Ayuda de controles"
        ><i class="ph-bold ph-question"></i></button>
      </div>

      ${isAiSeries && seriesWin && html`
        <div class="rounded-lg px-3 py-1.5 text-xs font-semibold flex items-center gap-1" style="background:${theme.surface};color:${theme.predator}">
          <i class="ph-bold ph-trophy"></i>Partida decisiva: gana también como ${seriesWin === 'predator' ? 'Perros/Pu Trewa' : 'Puma/Pangi'} para ser Campeón
        </div>
      `}

      <!-- Tablero SVG -->
      <${Board}
        board=${displayGs?.board ?? {}}
        selected=${selected}
        targets=${targets}
        cursor=${cursor}
        onNodeClick=${handleNodeClick}
      />

      <!-- Mensaje de estado de red -->
      ${!!status && html`
        <div class="flex items-center gap-1.5 text-sm" style="color:${theme.muted}">
          <span class="rounded-full animate-pulse" style="width:8px;height:8px;background:${theme.predator}"></span>
          ${status}
        </div>
      `}

      <!-- Sala de espera: ambos deben confirmar antes de arrancar el reloj.
           Mientras el rival no esté listo, el host ve el código/QR para
           compartir (o resolver a mano si algo falló) — antes esto vivía en
           un modal aparte gated por "status", que se limpiaba casi al
           instante (apenas el propio host terminaba de crear su sala, sin
           relación real con que el rival se haya conectado) y por eso
           desaparecía enseguida. isRivalReady sí es una señal real: no puede
           ponerse en true sin que el rival ya esté conectado y haya
           confirmado. -->
      ${showWaitingRoom && html`
        <div class="fixed inset-0 flex items-center justify-center bg-black/80 z-50 p-4">
          <div class="rounded-2xl p-8 text-center mx-4 max-w-xs" style="background:${theme.surface};border:1px solid ${theme.hairline};box-shadow:0 12px 24px -4px rgba(0,0,0,0.5)">
            <div class="text-2xl font-semibold mb-4" style="color:${theme.ink}">Sala lista</div>
            ${roomConfig.mode === 'create' && !isRivalReady && html`
              <div class="mb-6">
                <${RoomShare} roomId=${roomConfig.roomId} />
              </div>
            `}
            <div class="flex flex-col gap-2 text-sm mb-6" style="color:${theme.slate}">
              <div class="flex items-center justify-between gap-4">
                <span>Tú</span>
                <span class="flex items-center gap-1.5 font-semibold" style="color:${amIReady ? theme.success : theme.predator}">
                  <span class="rounded-full ${amIReady ? '' : 'animate-pulse'}" style="width:8px;height:8px;background:${amIReady ? theme.success : theme.predator}"></span>
                  ${amIReady ? 'Listo' : 'Esperando...'}
                </span>
              </div>
              <div class="flex items-center justify-between gap-4">
                <span>Rival</span>
                <span class="flex items-center gap-1.5 font-semibold" style="color:${isRivalReady ? theme.success : theme.predator}">
                  <span class="rounded-full ${isRivalReady ? '' : 'animate-pulse'}" style="width:8px;height:8px;background:${isRivalReady ? theme.success : theme.predator}"></span>
                  ${isRivalReady ? 'Listo' : 'Esperando...'}
                </span>
              </div>
            </div>
            ${amIReady
              ? html`
                <div class="flex items-center justify-center gap-1.5 text-sm" style="color:${theme.muted}">
                  <span class="rounded-full animate-pulse" style="width:8px;height:8px;background:${theme.predator}"></span>
                  Esperando a que el rival confirme...
                </div>
              `
              : html`
                <button
                  class="w-full flex items-center justify-center gap-2 font-semibold py-2 px-8 rounded-full transition-colors"
                  style="background:${theme.predator};color:${theme.canvas}"
                  onClick=${markReady}
                ><i class="ph-bold ph-check-circle"></i>Estoy listo</button>
              `}
          </div>
        </div>
      `}

      <!-- Pantalla de fin de juego -->
      ${gs?.winner && html`
        <div class="fixed inset-0 flex items-center justify-center bg-black/80 z-50">
          <div class="rounded-2xl p-8 text-center mx-4 max-w-xs" style="background:${theme.surface};border:1px solid ${theme.hairline};box-shadow:0 12px 24px -4px rgba(0,0,0,0.5)">
            <div class="text-5xl mb-3">${champion ? '🏆' : gs.winner === 'predator' ? '🐆' : '🐕'}</div>
            <div class="text-2xl font-semibold mb-2" style="color:${champion ? theme.predator : winnerColor}">
              ${champion ? '¡Eres el Campeón!' : gs.winner === myRole ? '¡Ganaste!' : 'Perdiste'}
            </div>
            <div class="text-sm mb-6" style="color:${theme.slate}">
              ${champion
                ? 'Ganaste como Puma/Pangi y como Perros/Pu Trewa de forma consecutiva'
                : gs.winner === 'predator'
                  ? 'El Puma/Pangi capturó 9 Trewa'
                  : 'Los Perros/Pu Trewa atraparon al Puma/Pangi'}
            </div>
            <div class="flex flex-col gap-2">
              ${isAiSeries && !champion && gs.winner === myRole && html`
                <button
                  class="flex items-center justify-center gap-2 font-semibold py-2 px-8 rounded-full transition-colors"
                  style="background:${theme.predator};color:${theme.canvas}"
                  onClick=${onRematch}
                ><i class="ph-bold ph-arrows-clockwise"></i>Revancha (roles invertidos)</button>
              `}
              <button
                class="flex items-center justify-center gap-2 font-semibold py-2 px-8 rounded-full transition-colors"
                style="background:${theme.surfaceSoft};color:${theme.ink};border:1px solid ${theme.hairline}"
                onClick=${() => { clearUrlParams(); window.location.reload() }}
              ><i class="ph-bold ph-house"></i>Volver al menú</button>
            </div>
          </div>
        </div>
      `}

      <!-- Modal para volver a compartir la sala -->
      ${showShare && html`
        <div
          class="fixed inset-0 flex items-center justify-center bg-black/80 z-50 p-4"
          onClick=${() => setShowShare(false)}
        >
          <div
            class="rounded-2xl p-6 mx-4 max-w-xs w-full text-center"
            style="background:${theme.surface};border:1px solid ${theme.hairline};box-shadow:0 12px 24px -4px rgba(0,0,0,0.5)"
            onClick=${e => e.stopPropagation()}
          >
            <div class="text-lg font-semibold mb-4" style="color:${theme.ink}">Compartir sala</div>
            <${RoomShare} roomId=${roomConfig.roomId} />
            <button
              class="flex items-center justify-center gap-2 font-semibold py-2 px-8 rounded-full transition-colors w-full mt-6"
              style="background:${theme.surfaceSoft};color:${theme.ink};border:1px solid ${theme.hairline}"
              onClick=${() => setShowShare(false)}
            ><i class="ph-bold ph-x"></i>Cerrar</button>
          </div>
        </div>
      `}

      <!-- Modal de ayuda de controles -->
      ${showHelp && html`
        <div
          class="fixed inset-0 flex items-center justify-center bg-black/80 z-50"
          onClick=${() => setShowHelp(false)}
        >
          <div
            class="rounded-2xl p-6 mx-4 max-w-xs w-full"
            style="background:${theme.surface};border:1px solid ${theme.hairline};box-shadow:0 12px 24px -4px rgba(0,0,0,0.5)"
            onClick=${e => e.stopPropagation()}
          >
            <div class="text-lg font-semibold mb-4" style="color:${theme.ink}">Controles de teclado</div>
            <div class="flex flex-col gap-2 text-sm mb-6" style="color:${theme.slate}">
              <div class="flex justify-between gap-4">
                <span>Mover cursor</span>
                <span class="font-semibold" style="color:${theme.ink}">↑↓←→ / WASD</span>
              </div>
              <div class="flex justify-between gap-4">
                <span>Seleccionar ficha</span>
                <span class="font-semibold" style="color:${theme.ink}">Espacio</span>
              </div>
              <div class="flex justify-between gap-4">
                <span>Confirmar movimiento</span>
                <span class="font-semibold" style="color:${theme.ink}">Enter</span>
              </div>
              <div class="flex justify-between gap-4">
                <span>Cancelar selección</span>
                <span class="font-semibold" style="color:${theme.ink}">Esc</span>
              </div>
            </div>
            <button
              class="flex items-center justify-center gap-2 font-semibold py-2 px-8 rounded-full transition-colors w-full"
              style="background:${theme.surfaceSoft};color:${theme.ink};border:1px solid ${theme.hairline}"
              onClick=${() => setShowHelp(false)}
            ><i class="ph-bold ph-x"></i>Cerrar</button>
          </div>
        </div>
      `}
    </div>
  `
}
