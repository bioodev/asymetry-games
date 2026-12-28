# Asymmetry Games

Colección de juegos de mesa abstractos de **caza asimétrica** (los llamados *Tiger Hunt Games*) de distintas culturas, hechos jugables en el navegador. Un bando juega al depredador (puma, tigre, jaguar…) y el otro a las presas. No hay azar y toda la información es pública: gana quien planifica mejor.

**Demo:** https://asymetrygames.netlify.app

![Una partida contra la IA: los perros avanzan y el puma los captura](docs/img/partida.gif)

![Menú, partida y sala con código QR](docs/img/capturas.png)

![Arquitectura de Komikan: interfaz, motor de reglas y sala en el navegador; redes públicas solo para encontrarse](docs/img/arquitectura.png)

Hoy está implementado un juego, **Komikan** (de origen mapuche/inca): 1 puma contra 12 perros. Es el único juego implementado.

## Qué es

- Una aplicación web **sin compilación**: HTML, JavaScript de módulos y Preact cargado desde un CDN. No hay bundler ni `node_modules` para jugar.
- Motor de reglas en JavaScript puro, sin DOM, con pruebas automáticas.
- Modo **local contra la IA** y modo **multijugador** entre dos navegadores, sin servidor propio de juego.
- Tras la primera carga, la caché del service worker permite volver a abrirlo sin red (ver límites).

## Cómo jugar Komikan

- **Bandos:** 🟠 1 Puma y 🟣 12 Perros (en el código, `sheep`). Mueve primero el Puma.
- **Movimiento:** una pieza avanza a un nodo vacío adyacente, **solo por las líneas dibujadas**. Que dos puntos estén alineados visualmente no basta.
- **Captura:** el Puma salta sobre un perro adyacente y aterriza en la casilla vacía del otro lado, siguiendo la misma línea recta. Se permiten saltos encadenados y no son obligatorios. Los perros no capturan.
- **Victoria:**
  - El Puma gana si captura 9 de los 12 perros.
  - Los Perros ganan si el Puma queda sin movimientos ni capturas en su turno.
- **Tiempo por turno:** se elige en el lobby. Si se acaba el tiempo, el juego hace una jugada automática por el jugador (la misma lógica de la IA).
- **Campeón (contra la IA):** ganar dos partidas seguidas, una con cada bando.

La guía completa, con diagramas de cada rol y del tablero, está en [`docs/guia-de-usuario.md`](docs/guia-de-usuario.md).

## Cómo ejecutar

Requisitos: un navegador moderno y, para desarrollo y pruebas, Node.js (probado con la versión 24). El juego necesita servirse por HTTP; abrir `index.html` directamente desde el disco no funciona, porque el código usa rutas absolutas y módulos ES.

```bash
git clone https://github.com/bioodev/asymetry-games.git
cd asymetry-games/app
python3 -m http.server 3000
```

Luego abre `http://localhost:3000`.

Alternativa con recarga en vivo (usa `npx`, que descarga browser-sync la primera vez):

```bash
cd app
./dev.sh
```

`dev.sh` también abre un túnel de Cloudflare si tienes `cloudflared` instalado; es opcional y sirve para probar una sala entre dos dispositivos en redes distintas.

Desde el menú:

- **Jugar vs IA**: partida local contra la máquina.
- **Crear sala**: genera un código; compártelo (o el enlace o el QR) con el otro jugador.
- **Unirse a sala**: introduce el código recibido.

### Pruebas

```bash
cd app
npm test
```

Las pruebas usan el runner nativo de Node (`node:test`), sin dependencias. Cubren el motor: el tablero, las capturas, los movimientos y las condiciones de victoria. No hay pruebas de la interfaz.

### Estructura

```
app/src/
├── engine/     # reglas puras: grafo del tablero, movimientos, capturas, IA
├── renderer/   # Board.js: tablero en SVG a partir del grafo
├── sync/       # sala y transportes P2P (Trystero por defecto, y-webrtc como alternativa)
└── ui/         # componentes Preact: lobby, partida, temporizador
```

## Despliegue

Es un sitio estático: se publica la carpeta `app/` en cualquier hosting con HTTPS (Netlify, Cloudflare Pages). El comando de build es opcional y solo sirve para renovar la caché del service worker en cada despliegue:

```bash
bash scripts/stamp-sw-cache.sh   # se ejecuta dentro de app/
```

Sin él, el código propio se sigue actualizando cuando hay red, pero las cachés antiguas no se borran. La [demo](https://asymetrygames.netlify.app) se vuelve a desplegar sola con cada cambio en `main`.

## Límites

- **Un solo juego.** Komikan está completo; no hay otros juegos implementados.
- **La IA es sencilla.** Cuando juega los perros, elige al azar entre los movimientos válidos; cuando juega el puma, prefiere la secuencia de capturas más larga. No tiene niveles de dificultad ni busca jugadas a varios turnos.
- **Multijugador sin servidor propio.** La conexión inicial usa redes públicas de terceros (relays Nostr, trackers BitTorrent o brokers MQTT, según la estrategia elegida en el lobby) solo para el intercambio de señalización. Si esas redes caen o si alguno de los dos está detrás de un NAT o firewall restrictivo, la conexión puede no establecerse. Las jugadas viajan directamente entre navegadores.
- **Sin persistencia.** No hay cuentas, historial, ranking ni guardado de partidas en ningún servidor.
- **Dependencias externas por CDN.** Preact, Yjs, Trystero, UnoCSS, Phosphor Icons, la tipografía de Google Fonts y otras librerías se cargan desde esm.sh, unpkg, jsDelivr y Google Fonts. La primera visita necesita internet; después el service worker sirve la caché, pero una actualización del CDN o una caché vacía sí requieren red.
- **Versión web únicamente.** No hay build para Android ni otras plataformas. Un backend WebSocket para una versión empaquetada está pendiente y no iniciado.
- **Pruebas parciales.** Solo se prueba el motor de reglas; la interfaz y la sincronización no tienen pruebas automáticas.
- **Mensajes de voz no implementados.** Están diseñados en la documentación interna, pero no existen en el código.
- **Interfaz en español.** No hay traducciones.

## Seguridad y privacidad

No hay cuentas, servidor propio ni datos guardados fuera del navegador. Conviene saber:

- **Tu rival ve tu dirección IP**, porque la conexión es directa entre los dos navegadores. Las redes públicas que sirven para encontrarse también la ven.
- **Juega con gente de confianza.** No hay árbitro: el juego no verifica las jugadas que llegan del rival, así que alguien que modifique su copia puede hacer trampa o romper la partida.
- **El código de sala es la llave.** Quien lo tenga puede entrar; el control de asientos ocurre en el navegador y no resiste a un cliente modificado.
- **Librerías desde CDN.** Las versiones están fijas, pero solo UnoCSS se verifica con `integrity` (SRI). No hay Content Security Policy.

## Versiones de las librerías

| Librería | Versión |
|---|---|
| Preact | 11.3.0 |
| htm | 3.1.1 |
| Yjs / y-webrtc | 13.6.33 / 10.3.0 |
| Trystero (`@trystero-p2p/*`) | 0.27.0 |
| qrcode-generator | 2.0.4 |
| canvas-confetti | 1.9.4 |
| UnoCSS runtime | 66.15.0 |
| Phosphor Icons | 2.1.2 |

Se cambian en `app/index.html` y en `app/sw.js`, que deben coincidir. Los dos jugadores necesitan la misma versión de la aplicación.

## Licencia

Código bajo la [licencia MIT](LICENSE).

## Autoría

Creado por **Enrique Fernández Mora** ([bioodev](https://github.com/bioodev)), construido con agentes de IA.
