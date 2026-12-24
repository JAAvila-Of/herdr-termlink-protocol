# herdr-termlink-protocol: notas de desarrollo

Layout propio para [herdr](https://herdr.dev): una terminal de fósforo verde retro.
Este repo es la fuente de verdad; la carpeta de herdr (`~/.config/herdr-app`)
solo recibe copias.

## Estructura

Igual que la carpeta de herdr, que es lo que pide la tienda herdr.dev/layouts:

- `layouts/termlink-protocol.json` (+ `termlink-protocol.svg`, vista previa que enseña herdr)
- `themes/termlink-protocol.json` (verde, modo oscuro), `themes/termlink-protocol-claro.json`
  (tinta verde sobre papel, modo claro) y `themes/termlink-protocol-ambar.json` (ámbar)
- `mods/termlink-protocol/`: un mod con roles (`header`, `tree`, `monitor`, `pane`, `cmd`, `tile`,
  `colocar`, `slot`, `formas`, `ayuda`, `casilla`, `aviso`)
  - `fonts/`: VT323 (interfaz) e IBM Plex Mono (terminales), ambas OFL.
  - `sounds/`: pitidos propios generados con ffmpeg (boot, tick, key).
  - `img/scanlines.png`: líneas de barrido + viñeteado, fondo de `header` y `sidebar`.
- `keys.json`: los atajos de la sección `layout:termlink-protocol`.
- `RECIPE.md`, `preview.png` (oscuro) y `preview-claro.png` (claro): lo que pide
  la tienda para publicar.
- `tools/sync.mjs`: instala y sincroniza con herdr.
- `tools/capturas.mjs` (+ `tools/demo/`): rehace las dos vistas previas.

## Cómo se trabaja

```sh
node tools/sync.mjs --watch
```

Copia el mod, los temas y los atajos a herdr y sigue copiando cada archivo que
guardes; herdr recarga al momento. **No uses un enlace (junction/symlink)** en
`mods/termlink-protocol`: está probado que herdr no recarga a través de él.

`layouts/termlink-protocol.json` solo se copia si falta (`--layout` para forzarlo): herdr
reescribe su copia mientras se usa (ancho de la barra, terminal del monitor,
tema elegido con el selector). Un cambio al layout del repo hay que llevarlo a
mano o con `--layout`, que pisa esas preferencias.

Comprobaciones:

```sh
cd mods/termlink-protocol && node --test test/dir.test.mjs test/live.test.mjs test/chatter.test.mjs test/demo.test.mjs test/mosaic.test.mjs test/place.test.mjs test/prompt.test.mjs test/lengua.test.mjs test/mensajes.test.mjs
node --test tools/sync.test.mjs
python mods/termlink-protocol/test/contrast.py themes/termlink-protocol.json themes/termlink-protocol-ambar.json themes/termlink-protocol-claro.json
herdr-app check ~/.config/herdr-app/mods/termlink-protocol
herdr-app status        # "errors": [] tras guardar
herdr-app shot x.png    # captura de la ventana
```

Pasa los archivos de test uno a uno: `node --test test/` cuenta mal. Son 175
en el mod y 7 en `tools/sync.test.mjs`.

## MOSAICO y menú COLOCAR

- `pane.js`: `[+]` `[Z]` `[X]`. `[+]` abre el rol `colocar` (`placemenu.js`,
  lógica pura en `place.js`): lado y qué poner. herdr solo abre a la derecha o
  abajo; izquierda y arriba se hacen intercambiando después (`pane.swap`), y
  eso lo termina la cabecera del panel de origen (`kit.js:finishPlacing`)
  porque la emergente ya se cerró. Traer una terminal existente es
  `terminal.park` + `terminal.keep`; si era la única de su proyecto, herdr
  cierra el proyecto (el menú lo avisa).
- **`run()` desde un mod no espera** a que herdr aplique la orden (devuelve
  null). Dos órdenes que dependen una de otra seguidas fallan aunque por
  `herdr-app do` funcionen: `terminal.park` + `terminal.keep` dejó terminales
  sin panel, y el proyecto, al quedarse vacío, se cerró. Por eso colocar va por
  pasos que esperan a verse en `panes()` (`placingStep`), con salida de
  emergencia: nunca dejar una terminal apartada.
- `herdr-app` no lee `shared.json` en vivo: para probar lo pendiente de
  `termlink-protocol.colocar` hace falta lanzarlo desde el mod (una orden temporal en
  la copia instalada, que `sync` quita después).
- MOSAICO: lógica pura en `mosaic.js` (qué terminales, formas, huecos,
  escenas, edición del layout), cabecera de casilla en `tile.js` (rol `tile`),
  hueco en `slot.js`, menú DISTRIBUCIÓN en `formas.js`, acciones en `kit.js`.
  El estado del mosaico vive en el propio layout y se lee con `mosaicState`:
  no hay otra copia que pueda desincronizarse.
  El nodo `mosaic` lo pone y lo quita el mod con `layout.set` junto a `main`.
- Ir a una terminal que el mosaico no enseña (barra lateral, monitor, IR,
  ATENDER, línea de comando) lo guarda en `termlink-protocol.mosaico-guardado`
  antes de quitarlo (`kit.js:parkMosaic`), y MOSAICO lo devuelve. Todo lo que
  lleve a una terminal pasa por `goToAgent` o `goToTarget`, nunca por
  `agent.focus` suelto: con el mosaico abierto, el panel quedaría tapado.
- **Límite de herdr: los argumentos de una orden lanzada desde un mod no pueden
  anidar más de 16 niveles**, y `layout.set` lleva el layout entero. El del repo
  tiene 15 sin mosaico y 16 con 6 casillas: por eso las casillas no llevan
  envoltorio, y `test/mosaic.test.mjs` mide la profundidad con el layout real. Si
  añades anidación al layout, ese test avisa. `herdr-app do` no tiene el límite:
  probar por la línea de comandos no lo demuestra.
- **herdr borra del layout un bloque `{ terminal }` cuando su terminal se
  cierra.** Nada del mod puede contar con que `monitor-term` o un `mosaic-b`
  sigan ahí: `withMonitor` lo vuelve a poner y `mosaicState` cuenta las
  casillas por su cabecera. Sin eso, el monitor se abría vacío.
- El bucle de `nextCommand` (`tree.js`) captura los errores de cada orden: una
  excepción sin capturar lo mataba y dejaba sin respuesta todas las teclas.
- Lo mismo con la línea de comando (`cmd.js`): si algo lanza dentro de
  `next()`, las ráfagas se paran para siempre y `herdr-app status` no informa
  de nada. Pasó con dos métodos `remember` en la clase (el segundo tapó al
  primero): mira que un método nuevo no repita nombre.
- La cola de la línea de comando (`cmd.js`) tira lo inventado cuando entra algo
  real (`push`, `announce`). Lo que pide la persona (las órdenes `archivo` y
  `responder`) va marcado `keep` para sobrevivir, y los mensajes de fuera
  (`msg`, de `mensajes.js`) también: si se perdieran, se perdería la pregunta
  que piden contestar. Y `this.wait` se cancela con cada
  interrupción: lo que no deba cancelarse va con `cx.timer.after`.

## Modo demo y capturas

`herdr-app do termlink-protocol.demo` alterna el modo demo: `world.js` da a los roles los
datos inventados de `demo.js` en vez de los de herdr (los roles importan
`spaces`, `panes`, `agents` y `focused` de `world.js`, **nunca de "herdr"**; si
no, la demo enseñaría proyectos reales). Las terminales del centro siguen siendo
reales: `pane.js` las pasa por `paneView()`.

`node tools/capturas.mjs` usa la ventana unos 20 s: pone el layout del repo, cuyo
`"toast": "termlink-protocol"` manda los avisos a `aviso.js` (en modo demo cierra los
de herdr para que no salgan en la foto), crea un espacio temporal con `tools/demo/agente.mjs` y `shell.mjs`,
activa la demo, captura en `appearance` oscura y clara, y lo restaura todo.
Rehazlas cuando cambie el aspecto.

## Decisiones que conviene no deshacer

- Lógica pura (sin imports de herdr) en `dir.js`, `live.js`, `chatter.js`,
  `mensajes.js`, `lengua.js` y `lineas.js`, con tests; los roles solo dibujan.
- Ruido de la máquina (`chatter.js`) y mensajes de fuera (`mensajes.js`) van
  aparte (2026-12-20): el ruido sigue con silencios cortos; los mensajes
  tienen su propio reloj (`gap`: rachas, silencios de horas, más de
  madrugada) y un búfer para lo que llega con la ventana cerrada. No metas un
  mensaje nuevo en los `KINDS` del ruido, que volvería a salir cada pocos
  segundos. Los hilos (`THREADS`) siguen horas o días después y algunos piden
  respuesta (orden `responder`, con plazo); la lengua ajena (`lengua.js`) se
  genera desde `st.seed`, la misma semilla que el mundo (`world`): no cambies
  el orden de las listas de raíces ni la generación sin pensar que la
  lengua y lo aprendido de cada instalación cambiarían.
- Toda etiqueta de agente es logo del harness + título (`agentEntry` en `dir.js`):
  `svg(icon)` teñido si `tint`, si no `image(icon)`. Ninguna pestaña tiene
  fila en DIRECTORIO, tampoco las que tienen nombre (2026-12-16): lo que importa
  es el nombre de la terminal; una raya tenue separa una pestaña de la siguiente.
- Paleta "fósforo con acentos": casi todo verde, pero rojo y amarillo conservan
  tono para errores, avisos y diffs. El tema claro sigue la misma idea con tinta
  verde oscura sobre papel; la imagen de barrido (negra) se cubre con un velo del
  color del papel (`kit.js:paper`), porque el layout no puede cambiar de imagen
  según la apariencia. `contrast.py` exige texto ≥ 10:1, `muted` y
  `ansi[8]` ≥ 7:1, `dim` ≥ 4.5:1, `border` ≥ 3:1. Verde principal `#86d79f` y ámbar `#ddb575`, apagados a propósito (2026-12-15: el
  `#5ff08c` y el `#ffb641` de antes cansaban); saturación al 60 % y el
  contraste del principal un 15 % por debajo, sin bajar de 10,5:1.
- Terminales en IBM Plex Mono 14 px (400/600): PxPlus IBM VGA no tiene negrita
  real y solo es nítida a 16/32 px.
- Monitor: nodo `monitor` (oculto, weight 1) con el rol `monitor` y el bloque
  `monitor-term` `{terminal}`. `showMonitor()` en `kit.js` usa `layout.set`, que
  reescribe el layout instalado. Al arrancar el monitor empieza cerrado y el mosaico
  busca sus terminales por la huella (`onBoot`).
- Teclas (`keys.json`, sección `layout:termlink-protocol` → `termlink-protocol.<orden>`, despacho en
  `kit.js:monitorCommand`): Ctrl+Shift+M monitor, Alt+Shift+←/→ anterior/siguiente,
  Ctrl+Shift+I ir al panel, Ctrl+Shift+A fijar o soltar (`terminal.pin`),
  Ctrl+Shift+G mosaico, Ctrl+Shift+D distribuciones, Ctrl+Shift+J menú
  COLOCAR, Ctrl+Shift+Espacio línea de comando (`prompt.js`), F1 ayuda (toda orden nueva va también en `live.js:HELP`; un test lo
  exige), Ctrl+Shift+R al agente que espera (`esperando` y
  `atenderTarget` en `live.js`). herdr ya suena y avisa cuando un agente se
  bloquea o termina (`settings.json` → `sounds`): el layout no lo duplica.
- Preguntas de Codex (2026-12-24): con `request_user_input_async` pregunta y sigue
  trabajando, y reporta `working` hasta que se para. La señal es el título, que
  empieza por `[ ! ] Action Required` mientras hay una pregunta abierta
  (`withAsk` en `dir.js`, aplicado en `world.js`). Depende de que `activity` siga
  en `tui.terminal_title` de Codex, como viene de serie. Aquí sí avisa el layout
  (`kit.js:askNotice`), porque herdr no lo sabe. No leas los registros de sesión:
  se probó, y es más lento, solo local y no se entera de las preguntas saltadas.
- Animaciones con las nativas de herdr (`.frames`, `.loop`): no redibujan la
  barra en cada paso. Pásalas por `blink()` y `frames()` de `kit.js`, nunca
  directas: así respetan el modo calma (`calm()`, opción `calma` del layout en
  Ajustes > Aspecto). Lo que anime con temporizador mira `calm()` también.
- `tools/sync.mjs` no pisa el layout instalado, pero sí le lleva `options` del
  repo (`withOptions`): son declaraciones; lo elegido vive en `settings.json`.
- La línea de comandos escribe lo que reporta cada agente (`report.msg` de
  `terminals()`, vía `world.js:reports`; en la demo, `demo.js:SAYS`) por
  delante de las transmisiones inventadas de `chatter.js:burst`, que siguen
  entre medias. Esos textos son originales: nada de nombres ni frases de
  juegos u otras obras.
- Archivos con CRLF en su mayoría y `core.autocrlf=false` en este repo: no
  normalizar finales de línea (`sed -i` en Git Bash quita el CRLF).

## Publicación

Público desde 2026-12-14, con el topic `herdr-layout`: la tienda
(herdr.dev/layouts) lista repos públicos con ese topic, `RECIPE.md` y
`preview.png`. Todo lo que se sube se ve: nada de nombres de proyectos reales,
rutas de usuario ni conversaciones, tampoco en tests ni mensajes de commit.

Se llama Termlink Protocol (id `termlink-protocol`) porque la galería ya tiene
un layout "Termlink" de otro autor con `layouts/termlink.json` y `mods/termlink`:
nada de este repo puede volver a usar `termlink` a secas, o chocan al instalar
los dos. El rótulo de la cabecera, "VAULT" y "ACCESO DENEGADO." se quedan:
son términos de uso común en la estética de terminal retro. Lo que
no va en ningún sitio (código, documentos, commits) es el nombre de un juego u
otra obra concreta.

**`RECIPE.md` no puede pasar de 64 KB:** el índice de la galería
(`assets.herdr.dev/layouts/index.json`, se rehace cada hora) lo salta con el
aviso «RECIPE.md exceeds 64 KB» y el layout deja de salir. Pasó el
2026-12-15 con 73 KB. Lo largo (tiempos, archivos, trampas) va en
`docs/receta-detalle.md`; `tools/sync.test.mjs` falla por encima de 60 KB.
Para ver si salimos y por qué no: `source.warnings` de ese índice.

Hecho: vistas previas reales con el modo demo, en oscuro y claro, y nombres de
proyectos reales y rutas de usuario quitados de los tests, los documentos y todo
el historial (2026-12-13).

## Commits

Conventional Commits en español, explicando el porqué. Sin ninguna atribución a
asistentes de IA.
