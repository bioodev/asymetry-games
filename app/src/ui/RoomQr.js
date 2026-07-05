// app/src/ui/RoomQr.js
import { html } from 'htm/preact'
import qrcode from 'qrcode-generator'

// Código QR como SVG puro (sin canvas): fondo blanco fijo con quiet zone,
// necesario para que los lectores de cámara lo reconozcan sin importar el
// tema oscuro del resto de la app.
export function RoomQr({ value, size = 160 }) {
  const qr = qrcode(0, 'L')
  qr.addData(value)
  qr.make()

  const count = qr.getModuleCount()
  const quietZone = 2  // módulos de margen blanco alrededor
  const totalModules = count + quietZone * 2
  const cell = size / totalModules

  const rects = []
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (!qr.isDark(row, col)) continue
      rects.push(html`
        <rect
          key=${`${row}-${col}`}
          x=${(col + quietZone) * cell}
          y=${(row + quietZone) * cell}
          width=${cell}
          height=${cell}
          fill="#0a0a0b"
        />
      `)
    }
  }

  return html`
    <svg
      width=${size} height=${size}
      viewBox="0 0 ${size} ${size}"
      style="border-radius:8px;flex-shrink:0"
      role="img"
      aria-label="Código QR para unirse a la sala"
    >
      <rect width=${size} height=${size} fill="#ffffff" />
      ${rects}
    </svg>
  `
}
