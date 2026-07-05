// app/src/main.js
import { render, h } from 'preact'
import { App } from './ui/App.js'

// Precachea libs de CDN (esm.sh/unpkg/jsdelivr) y código propio para carga
// offline/rápida en visitas siguientes. No bloquea el render inicial.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

const app = document.getElementById('app')

try {
  render(h(App, null), app)
} finally {
  // Doble rAF: da tiempo al MutationObserver de @unocss/runtime a procesar
  // las clases recién montadas y pintarlas antes de revelar #app (un-cloak).
  requestAnimationFrame(() => requestAnimationFrame(() => {
    app?.removeAttribute('un-cloak')
    document.getElementById('boot-spinner')?.remove()
  }))
}
