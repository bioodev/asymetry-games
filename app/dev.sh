#!/bin/bash

# Túnel público de la app (necesario para probar salas P2P desde otro
# dispositivo/red, ya que WebRTC igual requiere que ambos lados carguen la
# app por HTTPS). Su log es ruidoso (warnings de ICMP/buffer UDP sin impacto
# real), así que se manda a un archivo y solo se imprime la URL apenas aparece.
CLOUDFLARED_PID=""
WATCH_PID=""
CLOUDFLARED_LOG="$(mktemp -t cloudflared-komikan.XXXXXX.log)"

# No se levanta signaling propio: por decisión del proyecto no se mantiene
# ningún servidor para esta app. El transporte por defecto es Trystero (usa
# trackers públicos de BitTorrent, sin servidor propio); y-webrtc queda como
# prueba de concepto deshabilitada en la UI, apuntando solo al servidor
# público wss://y-webrtc-eu.fly.dev (ver README § "Signaling de WebRTC").
cleanup() {
  [ -n "$CLOUDFLARED_PID" ] && kill "$CLOUDFLARED_PID" 2>/dev/null
  [ -n "$WATCH_PID" ]       && kill "$WATCH_PID" 2>/dev/null
  rm -f "$CLOUDFLARED_LOG"
}
trap cleanup EXIT

if command -v cloudflared >/dev/null 2>&1; then
  cloudflared tunnel --url http://localhost:3000 > "$CLOUDFLARED_LOG" 2>&1 &
  CLOUDFLARED_PID=$!
  ( grep -m1 -oE 'https://[a-zA-Z0-9.-]*\.trycloudflare\.com' <(tail -n +1 -f "$CLOUDFLARED_LOG") \
    | sed 's#^#🌐 Túnel público: #' ) &
  WATCH_PID=$!
else
  echo "⚠ cloudflared no está instalado, se omite el túnel (https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/)"
fi

npx browser-sync start \
  --server "." \
  --files "**/*.js" "**/*.html" "**/*.css" \
  --no-notify \
  --no-ghost-mode \
  --port 3000 \
  --open
