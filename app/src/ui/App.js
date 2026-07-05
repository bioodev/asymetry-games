// app/src/ui/App.js
import { html } from 'htm/preact'
import { useEffect, useState } from 'preact/hooks'
import { Lobby } from './Lobby.js'
import { Game } from './Game.js'

export function App() {
  const [phase, setPhase] = useState('lobby')
  const [roomConfig, setRoomConfig] = useState(null)
  const [myRole, setMyRole] = useState(null)
  const [gameKey, setGameKey] = useState(0)

  // Regla del campeón (solo modo IA): hay que ganar dos partidas seguidas
  // jugando un rol distinto en cada una. seriesWin guarda el rol con el que
  // el humano ganó la última partida consecutiva; se resetea si pierde.
  const [seriesWin, setSeriesWin] = useState(null)
  const [champion, setChampion] = useState(false)

  // Navegar "atrás" cambia la URL (sala/IA agregan una entrada de historial vía
  // pushState); recargamos para que el estado se re-derive de los query params.
  useEffect(() => {
    const onPopState = () => window.location.reload()
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  function handleStart({ mode, roomId, humanRole, hostRole, turnDuration }) {
    setRoomConfig({ mode, roomId, turnDuration, hostRole })
    setSeriesWin(null)
    setChampion(false)
    if (mode === 'ai') {
      setMyRole(humanRole ?? 'predator')
    } else if (mode === 'create') {
      setMyRole(hostRole ?? 'predator')
    } else {
      // El invitado no elige: Game resuelve su rol (el opuesto al del
      // anfitrión) apenas sincroniza el estado de la sala.
      setMyRole(null)
    }
    setGameKey(k => k + 1)
    setPhase('game')
  }

  function handleGameEnd(winnerRole) {
    if (roomConfig?.mode !== 'ai') return
    if (winnerRole === myRole) {
      if (seriesWin && seriesWin !== myRole) {
        setChampion(true)
      } else {
        setSeriesWin(myRole)
      }
    } else {
      setSeriesWin(null)
      setChampion(false)
    }
  }

  function handleRematch() {
    setMyRole(role => role === 'predator' ? 'prey' : 'predator')
    setChampion(false)
    setGameKey(k => k + 1)
  }

  if (phase === 'lobby') return html`<${Lobby} onStart=${handleStart} />`
  if (phase === 'game') return html`
    <${Game}
      key=${gameKey}
      roomConfig=${roomConfig}
      myRole=${myRole}
      isAiSeries=${roomConfig?.mode === 'ai'}
      seriesWin=${seriesWin}
      champion=${champion}
      onGameEnd=${handleGameEnd}
      onRematch=${handleRematch}
    />`
}
