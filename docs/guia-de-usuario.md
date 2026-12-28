# Guía de usuario — Komikan

Komikan es un juego de caza de origen mapuche/inca. Juegan dos bandos con fuerzas distintas:

| Bando | Piezas | En pantalla | Objetivo |
|---|---|---|---|
| 🟠 **Puma** (Pangi) | 1 | círculo naranja con gato | Capturar **9** de las 12 presas |
| 🟣 **Perros** (Pu Trewa) | 12 | círculos con perro | **Encerrar** al puma hasta que no pueda moverse |

> En el código y en la documentación técnica las presas se llaman `sheep` / "ovejas". Son las mismas piezas.

Mueve primero el puma. Después se alternan los turnos y en cada turno se mueve **una sola pieza**.
El turno no se puede pasar: si se acaba el tiempo, el juego hace una jugada automática por ti.

---

## 1. El tablero

38 puntos (nodos) unidos por líneas. **Las piezas solo se mueven por las líneas dibujadas.** Que dos
puntos queden cerca o alineados en la pantalla no alcanza: si no hay línea, no hay paso.

```
 26────27────28────29────30        T1  ┐
  │     │     │     │     │            │ zona del triángulo
  │     │     │     │     │            │ (trapecio)
 31────32────33────34────35        T2  │ 🟠 el puma empieza en 33
    ╲   │     │     │   ╱              │
      ╲ │     │     │ ╱                │
       36────37────38              T3  ┘ ← CUELLO
          ╲   │   ╱                      (abanico: todo pasa por 23)
            ╲ │ ╱
 21────22────23────24────25        B1  ┐
  │ ╲   │   ╱ │ ╲   │   ╱ │            │
  │   ╲ │ ╱   │   ╲ │ ╱   │            │ zona del cuadrado
 16────17────18────19────20        B2  │ (diagonales alternadas:
  │   ╱ │ ╲   │   ╱ │ ╲   │            │  no todas las celdas
  │ ╱   │   ╲ │ ╱   │   ╲ │            │  tienen la misma diagonal)
 11────12────13────14────15        B3  │ 🟣 perros en 11 y 15
  │ ╲   │   ╱ │ ╲   │   ╱ │            │
  │   ╲ │ ╱   │   ╲ │ ╱   │            │
  6──── 7──── 8──── 9────10        B4  │ 🟣 perros en 6 a 10
  │   ╱ │ ╲   │   ╱ │ ╲   │            │
  │ ╱   │   ╲ │ ╱   │   ╲ │            │
  1──── 2──── 3──── 4──── 5        B5  ┘ 🟣 perros en 1 a 5
```

*(Este dibujo se generó a partir del grafo del juego, `app/src/engine/graph.js`: es exactamente el
tablero que valida el motor.)*

---

## 2. Movimientos de los Perros 🟣

Un perro avanza **un paso**, por una línea, a un punto **vacío**. Puede ir en cualquier dirección
(también hacia atrás) mientras haya línea.

```
   Perro en 13 (punto con 8 líneas):      Perro en 12 (punto con 4 líneas):

    17    18    19                          17
       ╲  │  ╱                              │
    12 ── P ── 14                     11 ── P ── 13
       ╱  │  ╲                              │
     7    8     9                           7

   puede ir a los 8 vecinos si están      solo arriba, abajo y a los costados:
   vacíos                                 la celda de 12 no tiene diagonal
```

Los perros **nunca saltan ni capturan**. Su única arma es rodear al puma.

---

## 3. Movimientos del Puma 🟠

El puma tiene dos opciones en su turno:

### 3.1 Paso simple

Igual que un perro: un paso por una línea a un punto vacío.

### 3.2 Captura por salto

Si un perro está **pegado** al puma sobre una línea, y el punto siguiente **en esa misma línea
recta** está vacío, el puma salta por encima y el perro sale del tablero.

```
   ANTES                     DESPUÉS

   🟠 ── 🟣 ── ·              · ──  · ── 🟠
   18    13    8              18    13    8

   El puma en 18 salta sobre el perro de 13 y cae en 8. El perro se elimina.
```

Para que el salto sea válido se tienen que cumplir **las tres** condiciones:

1. El perro está en un punto vecino (unido por línea).
2. El punto de aterrizaje está **justo detrás** del perro, siguiendo la **misma línea recta**.
3. El punto de aterrizaje está vacío.

```
   ✗ Sin aterrizaje vacío:      ✗ No es línea recta:          ✗ Sin línea detrás:
   🟠 ── 🟣 ── 🟣                🟠 ── 🟣                       🟠 ── 🟣
                                       ╲
                                        ·   (dobla: no vale)   (borde del tablero)
```

### 3.3 Saltos encadenados

Después de capturar, si desde el punto donde cayó hay **otra** captura posible, el puma puede seguir
saltando en el mismo turno, y cambiar de dirección entre un salto y otro. El tablero marca los
siguientes destinos posibles. Para terminar la cadena antes, toca cualquier otro punto (o `Esc`).

```
   🟠 ── 🟣 ── · ── 🟣 ── ·         →   ·  ── · ── · ── · ── 🟠
   1º salto     2º salto                 2 perros capturados en un turno
```

Saltar no es obligatorio: el puma puede preferir un paso simple aunque tenga una captura disponible.

---

## 4. El cuello: dónde se junta el triángulo con el cuadrado ⚠️

Esta es la zona con la geometría más especial y la que más confunde. Los tres puntos de la fila
estrecha (**36, 37, 38**) bajan **todos al mismo punto, 23**. No hay ninguna otra conexión entre las
dos zonas.

```
        32    33    34
          ╲   │   ╱   ...
       36────37────38
          ╲   │   ╱
            ╲ │ ╱
 21────22────23────24────25
```

- Para entrar al cuadrado desde arriba, o subir al triángulo desde abajo, **hay que pasar por 23**.
- **36 queda dibujado justo encima de 22, pero no están unidos.** Lo mismo pasa con 38 y 24.
  21 y 25 tampoco suben.

### 4.1 Pasos simples en el cuello

| Desde | Puede ir a |
|---|---|
| 36 | 31, 32, 37, **23** |
| 37 | 33, 36, 38, **23** |
| 38 | 34, 35, 37, **23** |
| 23 | 22, 24, 17, 18, 19, **36, 37, 38** (8 líneas: el punto con más salidas del tablero) |
| 22 | 21, 23, 17 (**no** 36) |
| 24 | 23, 25, 19 (**no** 38) |

### 4.2 Saltos permitidos a través del cuello

Las tres líneas del abanico **continúan en línea recta** hacia el cuadrado y hacia el triángulo, así
que el puma sí puede saltar a lo largo de ellas:

```
   Por la vertical central:     Por la diagonal izquierda:     Por la diagonal derecha:

            33                       31                                   35
            │                          ╲                                ╱
            37                          36                            38
            │                             ╲                         ╱
            23                             23                     23
            │                                ╲                  ╱
            18                                19              17

   37 → 23 → 18  (y al revés)   31 → 36 → 23  (y al revés)     35 → 38 → 23  (y al revés)
   33 → 37 → 23  (y al revés)   36 → 23 → 19  (y al revés)     38 → 23 → 17  (y al revés)
```

También vale el salto horizontal en la fila estrecha: **36 → 37 → 38** y **38 → 37 → 36**.

### 4.3 Saltos PROHIBIDOS en el cuello ✗

Parecen verticales en la pantalla, pero **no hay línea** entre 22 y 36 ni entre 24 y 38:

```
        32                 34
        │                  │
        36   ✗             38   ✗
        ┆  (sin línea)      ┆  (sin línea)
        22                 24
        │                  │
        17                 19

   ✗ 17 → 22 → 36          ✗ 19 → 24 → 38
   ✗ 32 → 36 → 22          ✗ 34 → 38 → 24
```

> **Nota de versión:** en versiones anteriores el juego permitía por error estos cuatro saltos
> (calculaba el aterrizaje solo por geometría, sin verificar que la línea siguiera). Está corregido
> y cubierto por tests (`app/src/engine/rules.test.js`).

---

## 5. Cómo termina la partida

| Gana | Cuándo |
|---|---|
| 🟠 **Puma** | Captura 9 perros (quedan 3 o menos en el tablero). |
| 🟣 **Perros** | Le toca mover al puma y **no tiene ningún paso ni salto posible**. |

```
   Puma encerrado en la esquina 26 (le toca mover):

   🟠 ── 🟣 ── 🟣          26 → 27: ocupado        26 → 27 → 28: aterrizaje ocupado
   │                      26 → 31: ocupado        26 → 31 → (nada): sin línea detrás
   🟣                                             → ¡ganan los perros!
```

El encierro se evalúa **cuando le toca al puma**: si el puma se mete solo en un rincón, los perros
todavía tienen que mover, y ese movimiento puede liberarlo.

---

## 6. Controles

| Acción | Mouse / táctil | Teclado |
|---|---|---|
| Elegir pieza | tocar la pieza | mover cursor (`↑↓←→` / `WASD`) + `Espacio` |
| Mover / saltar | tocar un destino marcado | cursor al destino + `Enter` |
| Cancelar / terminar cadena de saltos | tocar otro punto | `Esc` |

Al elegir una pieza, el tablero marca con un anillo **solo** los destinos legales. Si un punto no se
marca, ese movimiento no está permitido.
