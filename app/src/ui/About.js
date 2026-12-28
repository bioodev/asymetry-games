// app/src/ui/About.js
// Firma al pie del menú y ventana "Acerca de". Usa <dialog> nativo: Escape la
// cierra y el foco queda dentro sin código adicional.
import { html } from 'htm/preact'
import { useRef } from 'preact/hooks'
import { theme } from '../theme.js'

const REPO_URL = 'https://github.com/bioodev/asymetry-games'
const AUTHOR_URL = 'https://github.com/bioodev'

export function About() {
  const dialogRef = useRef(null)
  const link = (href, text) => html`
    <a href=${href} target="_blank" rel="noopener noreferrer" style="color:${theme.predator}">${text}</a>`

  return html`
    <div class="flex flex-col items-center gap-1">
      <button
        class="text-sm"
        style="background:transparent;border:0;color:${theme.steel};text-decoration:underline;cursor:pointer"
        onClick=${() => dialogRef.current?.showModal()}
      >Acerca de</button>
      <p class="text-xs" style="color:${theme.slate}">Hecho por ${link(AUTHOR_URL, '@bioodev')}</p>
    </div>

    <dialog
      ref=${dialogRef}
      aria-labelledby="about-title"
      class="rounded-xl p-6 max-w-xs text-sm"
      style="margin:auto;max-height:90dvh;overflow:auto;background:${theme.surface};color:${theme.ink};border:1px solid ${theme.hairline}"
    >
      <div class="flex flex-col gap-3">
        <h2 id="about-title" class="text-lg font-semibold">Acerca de Komikan</h2>
        <p>Juego de caza de origen mapuche e inca. Un puma contra 12 perros, sin azar: gana quien planifica mejor.</p>
        <p><strong>Puma:</strong> salta sobre un perro para capturarlo. Gana con 9 capturas.</p>
        <p><strong>Perros:</strong> no capturan. Ganan si dejan al puma sin movimientos.</p>
        <p>Las piezas se mueven solo por las líneas dibujadas.</p>
        <p style="color:${theme.slate}">Al jugar de a dos, la conexión es directa: tu rival puede ver tu dirección IP.</p>
        <p>Creado por ${link(AUTHOR_URL, 'Enrique Fernández Mora')}, construido con agentes de IA. ${link(REPO_URL, 'Código')} con licencia MIT.</p>
        <form method="dialog">
          <button
            class="w-full font-semibold py-2 px-4 rounded-full"
            style="background:${theme.predator};color:${theme.canvas};border:0;cursor:pointer"
          >Cerrar</button>
        </form>
      </div>
    </dialog>
  `
}
