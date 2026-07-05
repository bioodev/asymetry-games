// app/src/renderer/Board.js
import { html } from 'htm/preact'
import { buildKomikanGraph } from '../engine/graph.js'
import { theme } from '../theme.js'

const graph = buildKomikanGraph()

const S = 60   // px por unidad de grafo
const P = 45   // padding

function sx(x) { return x * S + P }
function sy(y) { return y * S + P }

const W = 4 * S + 2 * P   // 330 — x va de 0 a 4
const H = 7 * S + 2 * P   // 510 — y va de 0 a 7 (8 filas)
const ASPECT = W / H     // ancho relativo al alto, para acotar por dvh sin deformar

// Ancho máximo: el menor entre 92dvw, el ancho que cabe en 82dvh de alto (según el
// aspect ratio del tablero) y un tope de 560px para pantallas muy grandes.
const BOARD_WIDTH_CSS = `min(92dvw, calc(82dvh * ${ASPECT.toFixed(4)}), 560px)`

// Pre-calcular aristas únicas (sin duplicados)
const EDGES = []
const _seen = new Set()
for (const node of Object.values(graph.nodes)) {
  for (const nid of node.neighbors) {
    const key = [node.id, nid].sort().join('|')
    if (_seen.has(key)) continue
    _seen.add(key)
    const n2 = graph.nodes[nid]
    EDGES.push({ x1: sx(node.x), y1: sy(node.y), x2: sx(n2.x), y2: sy(n2.y) })
  }
}

const ALL_NODES = Object.values(graph.nodes)

export function Board({ board, selected, targets, cursor, onNodeClick }) {
  const selectedFaction = selected && board[selected] === 'puma' ? theme.predator : theme.prey
  const cursorNode = cursor ? ALL_NODES.find(n => n.id === cursor) : null

  return html`
    <svg
      viewBox="0 0 ${W} ${H}"
      style="display:block;width:${BOARD_WIDTH_CSS};margin-bottom:8px;touch-action:none;flex-shrink:0"
    >
      <rect width=${W} height=${H} rx="10" fill="${theme.surface}"/>

      <!-- Aristas del grafo -->
      ${EDGES.map((e, i) => html`
        <line key=${i}
          x1=${e.x1} y1=${e.y1} x2=${e.x2} y2=${e.y2}
          stroke="${theme.hairline}" stroke-width="1.5"
        />
      `)}

      <!-- Nodos y piezas -->
      ${ALL_NODES.map(node => {
        const cx = sx(node.x)
        const cy = sy(node.y)
        const piece = board[node.id]
        const isSel = node.id === selected
        const isTarget = targets?.includes(node.id)

        let r, fill, stroke, sw, icon, iconColor
        if (piece === 'puma') {
          r = 15; fill = theme.predator; stroke = isSel ? theme.inkStrong : theme.predatorDim; sw = isSel ? 3 : 2
          icon = 'ph-cat'; iconColor = theme.canvas
        } else if (piece === 'sheep') {
          r = 11; fill = theme.prey; stroke = isSel ? theme.inkStrong : theme.preyDim; sw = isSel ? 3 : 1.5
          icon = 'ph-dog'; iconColor = theme.canvas
        } else if (isTarget) {
          r = 9; fill = theme.surfaceSoft; stroke = selectedFaction; sw = 2.5
          icon = null; iconColor = null
        } else {
          r = 5; fill = theme.surfaceSoft; stroke = theme.hairline; sw = 1
          icon = null; iconColor = null
        }
        const iconSize = piece === 'puma' ? 18 : 14

        return html`
          <circle
            key=${node.id}
            cx=${cx} cy=${cy} r=${r}
            fill=${fill} stroke=${stroke} stroke-width=${sw}
            style="cursor:pointer"
            onClick=${() => onNodeClick(node.id)}
          />
          ${icon && html`
            <foreignObject
              key=${'icon-' + node.id}
              x=${cx - iconSize / 2} y=${cy - iconSize / 2}
              width=${iconSize} height=${iconSize}
              style="pointer-events:none;overflow:visible"
            >
              <i
                class="ph-bold ${icon}"
                style="display:flex;align-items:center;justify-content:center;width:${iconSize}px;height:${iconSize}px;font-size:${iconSize}px;line-height:1;color:${iconColor};user-select:none"
              ></i>
            </foreignObject>
          `}
        `
      })}

      <!-- Cursor de teclado -->
      ${cursorNode && html`
        <circle
          cx=${sx(cursorNode.x)} cy=${sy(cursorNode.y)} r="19"
          fill="none" stroke="${theme.inkStrong}" stroke-width="2"
          stroke-dasharray="3 3"
          style="pointer-events:none"
        />
      `}
    </svg>
  `
}
