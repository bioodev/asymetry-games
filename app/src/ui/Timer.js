// app/src/ui/Timer.js
import { html } from 'htm/preact'
import { useState, useEffect } from 'preact/hooks'
import { theme } from '../theme.js'

export function Timer({ turnStartedAt, turnDuration, isMyTurn, onTimeout, accentColor }) {
  const [remaining, setRemaining] = useState(turnDuration)

  useEffect(() => {
    if (!turnStartedAt) return

    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - turnStartedAt) / 1000)
      const left = Math.max(0, turnDuration - elapsed)
      setRemaining(left)

      if (left === 0 && isMyTurn) {
        clearInterval(interval)
        onTimeout()
      }
    }, 500)

    return () => clearInterval(interval)
  }, [turnStartedAt, isMyTurn])

  const pct = (remaining / turnDuration) * 100
  const color = remaining > 10 ? (accentColor ?? theme.ink) : theme.danger

  return html`
    <div class="flex flex-col items-center gap-1">
      <div class="w-32 h-1 rounded-full overflow-hidden" style="background:${theme.hairline}">
        <div
          class="h-full transition-all"
          style=${{ width: `${pct}%`, background: color }}
        ></div>
      </div>
      <span class="text-xs font-medium" style="color:${color}">${remaining}s</span>
    </div>
  `
}
