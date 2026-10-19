# 🐯 Asymmetry Games

Colección de **juegos de mesa abstractos de caza asimétrica** (Tiger Hunt Games) de distintas culturas del mundo, preservados y hechos jugables en el navegador. Un jugador lleva al depredador (puma, tigre, jaguar…); el otro, a las presas. Sin azar, información perfecta: pura estrategia.

![Tablero Komikan](docs/board-screenshot.png)

> **Estado:** juego **Komikan** implementado y jugable (1 de 9). Los 8 restantes están documentados y planificados.

---

## ✨ Características

- **Buildless / zero-build** — Preact + Import Maps + [esm.sh](https://esm.sh), sin bundler ni `node_modules`. Abre el HTML y funciona.
- **Multijugador P2P** — sincronización en tiempo real con **YJS + Trystero** (rendezvous vía redes públicas descentralizadas, sin servidor propio). Compartís un código y jugás.
- **Oponente IA** — modo local contra la máquina cuando no hay rival.
- **Renderer SVG** — el tablero se dibuja como un grafo (nodos + aristas), reutilizable para los 9 juegos.
- **100 % client-side** — ideal para deploys estáticos (Cloudflare Pages / Netlify).
- **PWA** — instalable y jugable offline una vez cargada. El service worker (`app/sw.js`) precachea
  tanto el código propio como las libs de CDN del importmap. En el hosting estático, configurar como
  build command `bash app/scripts/stamp-sw-cache.sh` — reemplaza `CACHE_NAME` por el commit hash del
  deploy, así cada deploy invalida sola la caché anterior (sin bundler, es todo el "build").

## 🎮 Los 9 juegos

Juegos asimétricos 2P: un depredador contra varias presas, captura por salto corto.

| # | Juego | Origen | Bandos |
|---|-------|--------|--------|
| ✅ | **Komikan** | Mapuche / Inca | 1 puma vs 12 ovejas |
| ⬜ | Lambs and Tigers | India (sur) | 3 tigres vs 15 ovejas |
| ⬜ | Catch the Hare | España (1283) | 1 liebre vs 10–12 cazadores |
| ⬜ | Sua Ghin Gnua | Tailandia | 3 tigres vs 12 bueyes |
| ⬜ | Buga-shadara | Tuva / Siberia | 2 venados vs 24 perros |
| ⬜ | Rimau | Malasia | 1 tigre vs 24 hombres |
| ⬜ | Rimau-rimau | Malasia | 2 tigres vs 22–24 hombres |
| ⬜ | Adugo | Brasil (Bororó) | 1 jaguar vs 14 perros |
| ⬜ | Kaooa | India (central) | 1 buitre vs 7 cuervos |

## 🚀 Cómo ejecutar

Cualquier servidor estático sobre la carpeta `app/` alcanza. La forma recomendada:

```bash
cd app
./dev.sh          # browser-sync en http://localhost:3000 (recarga en vivo)
```

Sin dependencias (Python):

```bash
cd app
python3 -m http.server 3000
# abrí http://localhost:3000
```

Desde el menú: **Crear sala** (multijugador, compartí el código) o **Jugar vs IA** (local).

`dev.sh` además levanta un túnel de [Cloudflare](https://github.com/cloudflare/cloudflared) automáticamente
si tenés `cloudflared` instalado, para poder probar una sala entre dos dispositivos/redes distintas
(WebRTC igual necesita que ambos carguen la app por HTTPS).

### Signaling de WebRTC (multijugador)

El multijugador P2P necesita, además de la conexión directa entre los dos navegadores, algún
mecanismo de **rendezvous**: un canal para que los dos peers se encuentren e intercambien el
handshake inicial (SDP/ICE) antes de poder hablar directo. El tablero y los movimientos siempre
viajan P2P — ese canal nunca ve el estado del juego, solo sirve para el descubrimiento inicial.

**Transporte por defecto: Trystero (`src/sync/transports/trystero.js`).** Usa una infraestructura
pública ya existente como "cartero" para el rendezvous — **sin ningún servidor propio que levantar ni
mantener**, ni en dev ni en producción. Por debajo sigue siendo WebRTC real; Trystero solo cambia
cómo se resuelve el handshake. Como Trystero no trae integración con Yjs, `transports/trystero.js`
sincroniza el `Y.Doc` a mano: reenvía cada update local por una "acción" de Trystero
(`makeAction('y-update')`) y, al detectar un peer nuevo (`onPeerJoin`), le manda el estado completo
(`Y.encodeStateAsUpdate`).

**Estrategia de rendezvous de Trystero — configurable, default `nostr`:**

| Estrategia | Relays por defecto | Redundancia | Notas |
|---|---|---|---|
| `nostr` (default) | 45 relays públicos (conecta a 5) | Alta | Recomendada primero por la propia librería |
| `torrent` | Solo 2 trackers BitTorrent | Media | Docs de Trystero: "fewer active trackers than Nostr and DHT can be less reliable" |
| `mqtt` | 5 brokers públicos | Media | No descentralizado (depende de brokers) |

Las tres tienen velocidad de conexión similar ("good speed" en los tres casos según la doc de
Trystero) — la diferencia real está en redundancia/estabilidad, no en latencia.

**El código de sala codifica transporte + estrategia**, no solo un ID: el host elige en el Lobby
(botón "Opciones avanzadas" al crear sala) y eso queda como una letra después de un guión —
`XY3Z9Q-N` (Nostr), `-B` (BitTorrent), `-M` (MQTT), `-W` (WebRTC/y-webrtc). Esto es la única fuente
de verdad — no hay query params `?transport=`/`?strategy=` por separado — precisamente para que
funcione igual si la sala se comparte por **link/QR** (`?room=XY3Z9Q-N`) o si el código se **dicta o
tipea a mano** sin pasar por la URL: antes, ese segundo camino ignoraba silenciosamente qué transporte
había elegido el host y el invitado podía terminar en una red distinta sin conectar nunca. Un código
sin sufijo reconocible (typo, código viejo) cae de forma segura al default (`trystero`+`nostr`), nunca
rompe el join. Lógica en `parseRoomCode()`/`generateRoomId()`, `src/sync/room.js`.

**Password de Trystero (autogenerado, tercer segmento del código):** al crear una sala con
transporte Trystero, se agrega un tercer segmento aleatorio — `XY3Z9Q-N-8FK2MQ` — que se pasa como
`password` a `joinRoom({appId, password}, roomId)`. Cifra el propio intercambio de rendezvous (no
el canal P2P, que ya va cifrado DTLS de por sí siempre); reduce qué puede inferir un observador del
relay público sobre la señal de conexión. No aplica a `y-webrtc` (no soporta este parámetro). Códigos
sin ese tercer segmento (viejos, o transporte `webrtc`) se conectan igual, simplemente sin password.

**Transporte alternativo: `y-webrtc` (`src/sync/transports/webrtc.js`)**, deshabilitado en la UI
(solo accesible con `?transport=webrtc` en la URL) — prueba de concepto que sí depende de un
servidor de signaling (`wss://y-webrtc-eu.fly.dev`, el default que trae la propia librería; los
signaling públicos viejos `signaling.yjs.dev` y `y-webrtc-signaling-eu.herokuapp.com` están caídos).
Ya no se levanta signaling propio vía `dev.sh` — se descartó esa vía en favor de Trystero.

**Bugs encontrados y corregidos armando todo esto** (dejarlos documentados porque no son obvios,
y varios se preservan igual con Trystero porque están en `transports/shared.js`, compartido entre
transportes):

1. **`createRoom` rompía la sincronización del rival** (`src/sync/room.js`): el tablero se creaba con
   `doc.getMap('board')`, que registra `'board'` como **tipo raíz** del documento Yjs, y después esa
   misma instancia se insertaba *también* anidada dentro de `gameState` (`gameState.set('board', ...)`).
   Yjs no soporta que un tipo compartido tenga doble padre (raíz + anidado); el peer remoto reventaba
   al integrar la actualización (`TypeError: Cannot read properties of undefined (reading 'forEach')`
   en `YMap.js:_integrate`). Solución: usar un `new Y.Map()` suelto (no `doc.getMap`) para el tablero,
   pensado desde el vamos para vivir anidado.

2. **Condición de carrera entre el fetch del signaling propio y el click de "crear/unirse"**
   (`src/sync/room.js` + `src/ui/Game.js`): el `fetch('/signaling.local.json')` era asíncrono y no
   bloqueante — si el usuario creaba/se unía a una sala antes de que resolviera (más lento por un
   túnel real que en pruebas locales), `WebrtcProvider` se armaba solo con los servidores públicos
   (agotados). Solución: `createRoom`/`joinRoom` son `async` y hacen `await` de esa promesa antes de
   conectar; `Game.js` maneja la promesa con un flag `cancelled` para no pisar un provider ya
   destruido si el componente se desmonta antes de que resuelva.

3. **El host nunca veía su propio tablero ni reconocía al invitado como oponente** (`src/ui/Game.js`):
   `createRoom` puebla el estado inicial dentro de un `doc.transact()` **antes** de que `Game.js`
   registre el `gameState.observe(obs)`. Como `.observe()` solo dispara para cambios *futuros*, esa
   población inicial nunca disparaba el callback — `gameState` quedaba en `null` para siempre (tablero
   vacío) salvo que ocurriera algún cambio posterior. Mismo riesgo para el invitado si el estado
   completo llegaba a sincronizar antes de que su observer se registrara. Solución: después de
   `s.gameState.observe(obs)`, si `s.gameState.size > 0` se llama `obs()` una vez a mano para levantar
   lo que ya esté presente en ese momento.

**Sobre "reemplazar" el signaling — resuelto para la versión web, pendiente para APK:**
importante no confundir dos cosas: *WebRTC* (P2P real entre navegadores) siempre necesita algún
mecanismo de intercambio inicial de SDP/ICE — eso es un requisito del protocolo. Lo que sí es
reemplazable es *cómo* se resuelve ese intercambio, y eso es justo lo que hace Trystero (arriba):
resuelve el rendezvous con infraestructura pública sin dueño (trackers BitTorrent/Nostr/MQTT) en vez
de un servidor propio. Con esto la **versión web ya es 100 % client-side de punta a punta** — deploy
estático (Cloudflare Pages/Netlify), sin backend, sin túneles.

Pendiente (solo anotado, no iniciado) para cuando se empaquete como app nativa:

- **Versión APK (Capacitor/Tauri, mencionado como ejemplo):** un backend mínimo con WebSockets como
  servidor de juego central (reenvía movimientos entre los dos jugadores) en vez de P2P — más simple y
  confiable que WebRTC detrás de NATs/firewalls variados, aceptable ahí porque una app empaquetada ya
  suele implicar tener infraestructura propia de todos modos.

Alternativas descartadas: intercambio manual de offer/answer por URL/QR (cero servidor ni siquiera de
rendezvous, pero requiere dos idas y vueltas — el host genera una "oferta", el invitado le responde con
una "respuesta" que tiene que volver al host de algún modo — y URLs/QR más pesados porque el SDP no es
chico); Gun.js para el estado compartido (no elimina la necesidad de descubrimiento/conexión inicial
entre pares, solo cambia cómo se sincroniza el estado una vez conectados). Trystero cubre el mismo
objetivo con mejor UX (un solo código de sala, como ahora) y sin escribir un protocolo de signaling a mano.

## 🐾 Cómo se juega Komikan

- **Bandos:** 🟠 1 Puma vs 🟣 12 Ovejas. Mueve primero el Puma.
- **Movimiento:** una pieza se desplaza a un nodo adyacente vacío, **solo por las líneas dibujadas**.
- **Captura:** el Puma **salta** por encima de una oveja adyacente hasta la casilla vacía del otro lado, siguiendo la **misma línea recta** (como damas). Se permiten saltos encadenados y no son obligatorios. Las ovejas **no capturan**.
- **Victoria:**
  - 🟠 El Puma gana capturando **9 de las 12 ovejas** (quedan 3 o menos).
  - 🟣 Las Ovejas ganan si **atrapan al Puma** (le toca mover y no tiene movimientos ni capturas posibles).

Guía ilustrada (ASCII) de los movimientos de cada rol, incluido el cuello triángulo↔cuadrado: [`docs/guia-de-usuario.md`](docs/guia-de-usuario.md).

El tablero (38 nodos) combina un **trapecio invertido** arriba, un **abanico** que lo conecta con un **cuadrado 5×5 en espina de Fanorona** (una diagonal por celda, alternando). El Puma arranca en el nodo 33 (T2, fila justo arriba del abanico); las ovejas, en el bloque inferior.

## 🧩 Arquitectura

Monolito modular en Preact. El **motor es puro JS** (sin dependencias) y el **renderer lee del grafo**, así el mismo patrón sirve para los 9 juegos.

```
app/src/
├── engine/        # lógica pura, testeable sin DOM
│   ├── graph.js       # topología del tablero (lista de adyacencia)
│   ├── komikan.js     # estado inicial + reglas + condición de victoria
│   ├── moves.js       # movimientos válidos + capturas por salto (+ multisolto)
│   └── ai.js          # IA que controla las ovejas
├── renderer/
│   └── Board.js       # SVG genérico: dibuja nodos y aristas del grafo
├── sync/
│   ├── room.js        # fachada de sala: crear/unirse/publicar, agnóstica del transporte
│   ├── config.js      # transporte y estrategia de rendezvous por defecto
│   └── transports/    # trystero.js (default) + webrtc.js (alternativo) + shared.js
└── ui/               # componentes Preact (App, Lobby, Game, Timer)
```

> `renderer/board.js` y `renderer/scene.js` son código de prototipo con **Babylon.js** que no está en uso; el renderer activo es `Board.js` (SVG).

## 🧪 Tests

Tests del motor con el runner nativo de Node (`node:test` + `node:assert`, sin dependencias ni
`node_modules`; el `package.json` de `app/` existe solo para el script):

```bash
cd app
npm test          # = node --test "src/**/*.test.js"
```

`src/engine/rules.test.js` audita las reglas: recorre **todos** los saltos posibles del tablero y
exige que cada uno siga dos líneas dibujadas consecutivas y colineales, más casos explícitos del
cuello triángulo↔cuadrado (saltos legales e ilegales), movimientos de las presas y condiciones de
victoria.

## 📚 Documentación

- [`docs/guia-de-usuario.md`](docs/guia-de-usuario.md) — reglas y movimientos permitidos de cada rol, con diagramas ASCII.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — arquitectura completa (diagramas Mermaid + ASCII), modelo de estado Yjs, y análisis de privacidad/seguridad.
- [`docs/Marco-Teórico-…`](docs/) — investigación y contexto de los juegos de caza asimétrica.
- [`docs/Reglas-…-Formato-Algorítmico.yaml`](docs/) — especificación formal de las reglas de los 9 juegos.
- [`docs/plans/`](docs/plans) — diseño y planes de implementación.

## 🗺️ Roadmap

- [ ] Implementar los 8 juegos restantes reutilizando `engine` + `renderer`.
- [ ] Selector de juegos en el lobby.
- [ ] Afilar la IA (heurística por juego, niveles de dificultad).
- [ ] Refinar el siluetado del trapecio (offset de solo-render, sin tocar el grafo).
- [ ] Backend WebSocket para la versión APK empaquetada (la versión web ya es 100 % client-side vía Trystero, ver README § "Signaling de WebRTC").
- [ ] Mensajes de voz push-to-talk en partidas multijugador — diseñado, no implementado (ver [`docs/plans/2026-07-04-mensajes-de-voz-design.md`](docs/plans/2026-07-04-mensajes-de-voz-design.md)).

## 📄 Licencia

Por definir. Proyecto personal de preservación de juegos históricos.

## 👤 Autor

Creado por [bioodev](https://github.com/bioodev/).
