# Termlink Protocol

Una terminal de fósforo verde retro. Toda la
interfaz va en letra pixelada VT323, hay líneas de barrido en la cabecera y en
la barra lateral, y al arrancar el rótulo «HERDR INDUSTRIES (TM) TERMLINK
PROTOCOL» se teclea solo. A la izquierda, un DIRECTORIO en árbol (proyecto ›
terminal) con el logo y el estado de cada agente, las listas FIJADOS
y EN CURSO, un flujo de datos animado y un REGISTRO de eventos. En el centro,
las terminales en marcos rectos con una cabecera de texto. A la derecha, un
monitor que se abre a voluntad y enseña en vivo la terminal de otro agente; y
un MOSAICO que cambia el centro por una cuadrícula con hasta seis agentes a la
vez. Abajo,
una línea de comando que va escribiendo, como un teletipo, lo que está haciendo
cada agente y, entre medias, transmisiones inventadas y, de vez en cuando,
alguna misteriosa. Sigue el modo claro u oscuro del sistema: fósforo
verde sobre negro en oscuro, tinta verde sobre papel en claro. Todo está en
español, hay una variante ámbar del tema y un modo demo con proyectos
inventados para enseñarlo sin datos reales.

![Termlink Protocol](preview.png)

![Termlink Protocol en modo claro](preview-claro.png)

**Al añadirlo desde la galería**, además del layout y de `mods/termlink-protocol/`,
copia `themes/termlink-protocol*.json` a `themes/` (sin ellos no hay verde: el
layout cae en los temas de herdr), `layouts/termlink-protocol.svg` a `layouts/`
(la miniatura de Ajustes) y fusiona la sección `layout:termlink-protocol` de
`keys.json` en el de la persona. El mod no usa la red, no ejecuta programas
(`exec`, `hc`) ni lee archivos fuera de su carpeta.

## Qué se ve

**Aspecto general.** El tema sigue la apariencia del sistema (o el
`appearance` de los ajustes): `termlink-protocol-claro` en claro y `termlink-protocol` en oscuro.
Las terminales no tienen fondo propio (`terminal_opacity` 0, fondo del marco
`#00000000`) y quedan sobre el fondo liso de la ventana (`#020a04` en oscuro,
`#eef4e8` en claro). Las líneas de barrido solo están en la cabecera y en la
barra lateral, nunca detrás del texto de las terminales. Con un tema claro, esas
dos zonas llevan encima un velo del color del papel con alfa `d9` (`#eef4e8d9`,
un 85 %), que deja las rayas apenas insinuadas. La letra de la interfaz
es VT323 a 20 px (con interlineado de 21 px), salvo donde se indica. Las terminales
van en IBM Plex Mono de 14 px, peso 400 y 600 en negrita, con un margen interior
de 10 px en vertical y 8 px en horizontal. No hay barra de título del sistema
(`titlebar: "none"`).

Paleta: `termlink-protocol` en verde, `termlink-protocol-claro` en modo claro y `termlink-protocol-ambar`
en ámbar, que se elige a mano. Los tres temas usan las mismas claves con otros
valores:

| papel | clave del tema | verde | claro | ámbar |
|---|---|---|---|---|
| fondo | `background`, `canvas`, `chrome` | `#020a04` | `#eef4e8` | `#0a0602` |
| texto encendido, trabajando, hecho | `foreground`, `working`, `done` | `#86d79f` | `#0b3d1c` | `#ddb575` |
| acento (borde del panel con foco) | `accent` | `#86d79f` | `#0b6b2c` | `#ddb575` |
| texto secundario | `muted`, `input` | `#80bf96` | `#1f5c33` | `#b99463` |
| texto apagado, inactivo | `dim`, `idle`, `unknown` | `#449760` | `#3e7550` | `#9a794b` |
| líneas y marcos | `border` | `#3c8757` | `#5c8c6a` | `#8e6f44` |
| bloqueado | `blocked` | `#ff6b4a` | `#b3261e` | `#ff5a3c` |
| fondo suave (línea de comando, paso del ratón) | `raised` | `#102d1a` | `#dbe8d2` | `#2a1f11` |
| selección | `selected`, `selection` | `#24693c` | `#b9d8c0` | `#70532d` |
| superficies | `surface` / `popover` | `#031008` / `#041409` | `#e6efdf` / `#f5f9f1` | `#100a03` / `#140d04` |

ANSI verde: `#0a1f10 #ff6b4a #4cf582 #ffd24a #3fd8b0 #c8ff5a #7dffd8 #8fe8a8`
y en brillante `#2fbf62 #ff8a6a #6bff9a #ffe38a #6fe8c8 #dcff8a #a8ffe6 #c8ffd8`.
ANSI ámbar: `#1f1408 #ff5a3c #c8e05a #ffd24a #e0a050 #ff9a5a #ffe2b0 #e0b070`
y `#d8963c #ff7a5c #dcf07a #ffe38a #f0b870 #ffb87a #fff0d0 #ffe8c0`.
ANSI claro: `#0b2414 #b3261e #11692f #7d5200 #0d6363 #556400 #0a6655 #4d6b57`
y `#34553f #c43a2c #167d3e #8f6200 #127272 #647500 #0e7564 #d9e6d6`. Todo es
casi monocromo; solo el rojo y el amarillo conservan su tono, para errores,
avisos y diffs. El texto «invertido» que aparece más abajo es el color de fondo
sobre una barra del color de texto encendido.

De arriba abajo hay tres franjas: la cabecera, el cuerpo y la línea de comando.
No se pueden arrastrar para cambiarles el tamaño.

### 1. Cabecera (58 px)

Lleva el fondo de barrido y arrastra la ventana. Tiene un borde inferior de 1 px
en `border` y un margen lateral de 16 px, y sus grupos van separados por 22 px.
En macOS sin barra de título y fuera de pantalla completa, el margen izquierdo
deja sitio a los botones de la ventana: `(traffic_lights[0] + 64) / zoom` px
(78 px a zoom 1). De izquierda a derecha:

- **Rótulo** en dos líneas. Arriba, `HERDR INDUSTRIES (TM) TERMLINK PROTOCOL`
  en color encendido, con un cursor `█` mientras se escribe. Debajo, a 17 px
  y en color secundario, el subtítulo: vacío mientras se teclea el rótulo,
  después `VAULT LOCAL-01 · ACCESO CONCEDIDO` en color encendido durante 2,2 s
  y, a partir de ahí, `VAULT LOCAL-01 · ENTER COMMAND`. «LOCAL-01» es la máquina
  del proyecto activo en mayúsculas, o `LOCAL-01` si es esta.
- **Iconos en vez de palabras.** Los botones y contadores de la cabecera son
  iconos de pixel de 16×16 (`img/iconos/*.svg`, `fill="currentColor"` y
  `shape-rendering="crispEdges"`, dibujados con `svg()`, que los tiñe con el
  color del texto), para que la cabecera ocupe menos. Su nombre sale en el aviso
  al pasar el ratón, y F1 los lista bajo CABECERA. Los iconos son: `mosaico`
  (cuatro casillas llenas), `formas` (una columna en contorno y dos casillas
  llenas), `archivos` (carpeta), `cambios` (`+` sobre `−`), `bloqueados`
  (triángulo con `!`) y `trabajando` (rayo).
- **`[mosaico]` `[formas]` `[archivos]` `[cambios]`**: cada icono entre
  corchetes de VT323, en color secundario y separados 8 px. `[mosaico]` se ve
  invertido mientras el mosaico está abierto, y con un mosaico guardado lleva
  `◂` dentro (`[mosaico ◂]`). Si el abierto es el automático, sigue `[↻]`.
  De `[archivos]` y `[cambios]`, el que está abierto se ve invertido.
- **Contador de bloqueados**: el icono `bloqueados` y, a su lado, cuatro celdas de 12×13 px
  separadas 2 px dentro de un marco de 1 px en color secundario. Cada agente
  bloqueado enciende una celda (las apagadas quedan al 14 % de opacidad). Si
  hay más de cuatro, se añade `+N` detrás.
- **Contador de trabajando**: igual, con el icono `trabajando`. El aviso de
  cada contador dice su nombre y cuántos son (`Bloqueados: 2`).
- **Hora** `HH:MM`, en color secundario.
- **Botones de ventana** `[_]`, `[■]` (o `[▫]` con la ventana maximizada) y `[X]`,
  en color secundario. Solo aparecen cuando la plataforma pide que el layout
  los dibuje.

### 2. Cuerpo

Es una fila con la barra lateral a la izquierda y la zona de trabajo a la
derecha.

**Barra lateral (300 px; se puede arrastrar entre 58 y 520 px).** Tiene el
fondo de barrido, un borde derecho de 1 px en `border`, 10 px de margen interior
y 10 px entre sus bloques. De arriba abajo:

- `> DIRECTORIO` en color secundario y, a la derecha, el botón `[<]`.
- **El árbol**, con filas de 22 px y desplazamiento vertical:
  - Una fila por proyecto (espacio): una dirección hexadecimal en color
    apagado (`0xF4A0`, `0xF4AC`, `0xF4B8`…, sumando 12 por proyecto), `▼ ` si
    está desplegado o `▶ ` si no, y su nombre. El activo va en color encendido y
    los demás en secundario. Un proyecto plegado lleva al final su estado más
    urgente: `[TRAB...]`, `[BLOQ]` o `[HECHO]` (si está en reposo, nada).
    Entre un proyecto y el siguiente (con sus terminales) hay un hueco de
    8 px, para distinguirlos de un vistazo.
  - De entrada solo está desplegado el proyecto activo; un clic en la fila de
    cualquier proyecto lo despliega o lo pliega, sin seleccionarlo.
  - Las pestañas no tienen fila, tampoco las que tienen nombre: lo que cuenta es
    el nombre de cada terminal. Las terminales cuelgan directamente del
    proyecto con `├─ `. Entre una pestaña y la siguiente se dibuja una raya
    tenue de 1 px en `border`, con 24 px de sangría, en una fila de 7 px, para
    que las terminales de una pestaña dividida se vean juntas. Las pestañas
    guardadas (`settled`) y las que no tienen terminales no salen.
  - La fila de una terminal lleva el logo del harness a 14 px, el título y, a la
    derecha, la etiqueta de estado. El logo es un glifo de un solo color teñido
    del color de la fila, o la imagen tal cual cuando no es de un color. Se
    quita del título el indicador que le ponen los agentes delante (`✳`, `⠂`…).
    Si la terminal tiene nombre puesto a mano, se usa ese nombre. Sin título,
    o en un shell, se ve el nombre del programa. Sin logo, el texto es
    `programa · título`. Las filas de la pestaña activa van en color encendido
    y el resto en secundario. Las ramas `├─` van en color apagado.
  - Cierra el proyecto la fila `└─ [ + terminal ]`, en color apagado.
  - **Barra de selección**: un bloque de 22 px en color encendido, a todo el
    ancho, detrás de la terminal con foco. El texto de esa fila se invierte.
    Si ninguna terminal tiene foco, la barra se pone en la primera terminal de
    la pestaña activa.
- **`> FIJADOS (n)`**: solo aparece si hay alguna terminal fijada. Muestra cuatro
  filas y, si hay más, se desplaza.
- **`> EN CURSO (n)`**: agentes bloqueados, después los que trabajan y después
  los que acaban de terminar, sin repetir los fijados. Muestra seis filas y,
  si hay más, se desplaza. Sin ninguno, dice `sin actividad` en color apagado.
  Cada fila (22 px) de FIJADOS y de EN CURSO lleva el logo, `proyecto · título`,
  la etiqueta de estado y el tiempo en ese estado (`ahora`, `3m`, `1h`) en una
  columna de 40 px en color secundario. Los terminados y los inactivos van en
  color secundario. La fila del agente que está en el monitor va invertida.
- **Flujo de datos**: una línea de 72 caracteres sacados de
  `....$#{}[]<>%!*'";:|/` que corre hacia la izquierda (ver «Cómo se comporta»).
- **`> REGISTRO`** (18 px): los cinco últimos eventos. Cada uno lleva
  `HH:MM`, el logo (13 px), `proyecto · título` recortado si no cabe y el evento
  siempre a la vista.

**Barra lateral estrecha (riel).** Por debajo de 160 px de ancho, la barra se
dibuja como riel: una columna centrada de celdas de 40×22 px. Hay una celda por
proyecto con sus dos primeras letras o cifras en mayúsculas (`··` si no tiene
ninguna) y un indicador de estado. El proyecto activo va invertido. Debajo, una
raya `──` en color apagado y una celda por agente con su indicador (la del
agente con foco va invertida). Abajo del todo, `[>]`.

**Zona de trabajo.** Tiene 16 px de margen arriba y abajo, 12 px a los lados y
12 px entre sus columnas. De izquierda a derecha:

- **Terminales de la pestaña activa.** Marco recto (radio 0) con borde de 1 px
  en `border`, que pasa a 2 px en `accent` (`#86d79f`; `#0b6b2c` en claro) en
  el panel con foco.
  Hay 12 px entre paneles y los que no tienen foco llevan un velo del 35 %. Hay
  marco aunque la pestaña tenga un solo panel. Cada panel lleva arriba una
  cabecera de 26 px, siempre a la vista, en VT323 de 19 px, que dice lo mismo
  que la casilla del mosaico de esa terminal: el logo de 14 px y
  `proyecto · título` (`dir.js:paneHead`; una shell, `proyecto · powershell`),
  de 560 px como máximo y recortado, con `[ZOOM]` detrás si el panel está
  ampliado. La carpeta y la rama salen al pasar el ratón por el título
  (`~/carpeta :: rama`). Después, una raya de 1 px que ocupa el resto del ancho
  y, al final, la etiqueta de estado corta (`[TRAB...]`, `[BLOQ]`, `[HECHO]`,
  `[--]`). Detrás van los botones `[+]`
  (poner otra terminal a un lado, ver «Cabecera de panel» en «Clics»), `[Z]`
  (ampliar; `[z]` si ya lo está) y `[X]` (cerrar), en color apagado. En el panel con foco se ven
  siempre; en los demás, solo al pasar el ratón. En el panel con foco, la
  cabecera va en color encendido y la raya también, al 60 %. En los demás, el
  texto va en color secundario y la raya en `border`.
- **Mosaico** (no existe hasta que se abre; ocupa el sitio de las terminales).
  Es una cuadrícula de hasta 6 casillas iguales, con 12 px de margen y 12 px
  entre columnas. Hasta 3 casillas van en una columna cada una; 4 van en 2×2;
  5 y 6 van en tres columnas de dos (con 5, la última columna solo tiene una).
  Dentro de una columna, las casillas se separan 12 px. Cada casilla es una
  cabecera de 26 px con borde de 1 px (VT323 de 19 px: logo de 14 px,
  `proyecto · título` recortable, la etiqueta de estado corta, `[IR]` y `[X]`)
  y, debajo, la terminal en vivo con borde de 1 px en `border`, que pasa a 2 px
  en `accent` cuando tiene el foco. La cabecera de la casilla con foco va
  invertida.
- **Monitor** (oculto al empezar). Es una columna con borde de 1 px que se reparte
  el ancho a medias con las terminales (`weight` 1) y no baja de 320 px. Arriba,
  una cabecera de 26 px en VT323 de 19 px con borde inferior:
  `[◄] [►]`, el logo de 14 px, `proyecto · título` recortable, la etiqueta de
  estado corta, `[*]` (en color encendido si la terminal está fijada), `[IR]` y
  `[X]`. Debajo se ve la terminal en vivo, a tamaño normal.
- **Panel de archivos y cambios** (oculto al empezar). Mide 368 px (se puede
  arrastrar entre 280 y 900) y tiene borde de 1 px. Enseña uno de los dos mods
  que trae Herdr, `files` o `changes`.

### 3. Línea de comando (32 px)

Tiene fondo `raised` (`#102d1a`), borde superior de 1 px en color encendido y
14 px de margen lateral. De izquierda a derecha:

- `>`.
- El texto: lo que dice un agente (`docs · Guía de instalación › Leyendo
  docs/instalar.md`), un aviso o la transmisión en curso; en reposo,
  `escribe una orden o a dónde ir` en color secundario.
- Un cursor de bloque de 10×18 px en color encendido.
- A la derecha, los recuentos que no son cero: `1 BLOQ` en rojo,
  `· 2 TRAB` y `· 1 HECHO` en color encendido.
- En color apagado, `DD.MM.AAAA · F1 ayuda`. La tecla se lee de `keys()`, la
  de `termlink-protocol.ayuda`; sin tecla, solo la fecha. Las demás están en la
  ayuda: aquí ocupaban media línea.

## Cómo se comporta

### Estados de los agentes

La etiqueta de estado es la misma en todas partes (DIRECTORIO, FIJADOS, EN CURSO,
monitor; las cabeceras de panel usan la palabra larga):

| estado | etiqueta | cómo se ve |
|---|---|---|
| trabajando (`working`) | `[TRAB...]` / `[TRABAJANDO...]` | color encendido; los puntos cuentan `` → `.` → `..` → `...` cada 350 ms |
| bloqueado (`blocked`) | `[BLOQ]` / `[BLOQUEADO]` | rojo, parpadea entre 15 % y 100 % de opacidad cada 900 ms |
| pregunta (Codex) | `[PREG]` / `[PREGUNTA]` | como bloqueado, y cuenta como tal en todas partes. Codex puede preguntar sin pararse: reporta `working`, pero su título empieza por `[ ! ] Action Required` |
| terminado (`done`) | `[HECHO]` | color encendido y fijo. Herdr lo pasa a inactivo cuando lo miras, y verlo en el monitor cuenta como mirarlo |
| inactivo (`idle`) | `[--]` / `[INACTIVO]` | color apagado |

En una fila invertida, la etiqueta toma el color del fondo. En el riel, los
estados son glifos: trabajando `▖▘▝▗` girando cada 220 ms, bloqueado `!` rojo
parpadeando, terminado `✓` e inactivo `·` en color apagado.

Con agentes bloqueados, el contador de bloqueados pone su marco y su icono en
rojo, la palabra parpadea entre 35 % y 100 % y sus celdas entre 20 % y 100 %,
cada 900 ms. Las celdas se encienden y se apagan con un fundido de 450 ms,
escalonado 70 ms entre una y otra.

### Clics

- **Cabecera.** `[mosaico]` abre o cierra el mosaico (ver «Mosaico» más
  abajo), `[formas]` abre junto al puntero el menú DISTRIBUCIÓN, y `[↻]` vuelve a
  montar el automático con quien esté en curso en ese momento. Con un mosaico
  guardado (ver «Mosaico»), el botón lleva `◂` y su aviso dice «Mosaico:
  volver al que dejaste».
  `[archivos]` y `[cambios]` abren ese panel a la derecha, y
  pulsar otra vez el que está abierto lo cierra. El contador de bloqueados, solo
  cuando marca algo, abre en el monitor la primera bloqueada que no tienes
  delante (con el aviso «Ver la bloqueada en el monitor (Ctrl+Shift+M)»).
  La tecla que aparece entre paréntesis en este aviso y en los del monitor se
  lee de `keys()`: primero la de la sección `layout:termlink-protocol`, después la
  `global`, con el formato `Ctrl+Shift+M` o `Alt+Shift+←`. Si la acción no tiene
  tecla, el aviso sale sin paréntesis.
  El de trabajando no se pulsa. Los botones de ventana minimizan, maximizan y cierran.
- **DIRECTORIO.** Un proyecto solo se pliega y despliega: no cambia lo que
  tienes delante (así un clic no deshace una pestaña dividida). Solo una terminal abre algo: selecciona su pestaña,
  también de otro proyecto, y enfoca su panel. Con el mosaico abierto, si la
  terminal está en él, solo le da el teclado en su casilla; si no, guarda el
  mosaico, lo quita y va a su panel (`kit.js:goToTarget`). `[ + terminal ]`, solo bajo el
  proyecto activo porque el menú crea allí, abre el menú de nuevo de Herdr como ventana emergente de
  250×512 px. `[<]` pliega la barra a riel de 58 px y `[>]` la devuelve al ancho
  que tenía (300 px la primera vez).
- **`[mosaico]` en una fila.** Con un mosaico abierto o guardado, al pasar el
  ratón por una terminal del DIRECTORIO, de FIJADOS o de EN CURSO aparece
  el icono del mosaico entre corchetes, de 14 px («Elegir en qué casilla del
  mosaico va»). Abre junto al puntero una
  emergente de 420×250 (rol `casilla`, `casilla.js`): `> ¿EN QUÉ CASILLA?`
  con el nombre de la terminal y el mosaico en miniatura, con sus columnas a
  escala y en cada casilla `[ n ]` y quién la ocupa (`hueco` si nadie, y
  `ya está aquí` invertida si es ella). Un clic la pone en esa casilla
  (`mosaic.js:placeInSlot`): si ya estaba en otra, se cambian; si no, la de
  antes sale del mosaico. Un mosaico automático elegido así pasa a ser a mano
  (si no, al reiniciar se reharía sin ella), y mientras tenga menos de 6
  casillas ofrece `[ + CASILLA ]` para añadirla en una nueva. Si el mosaico
  estaba guardado, vuelve con ella dentro. Abajo, en color apagado, qué pasará:
  «en una ocupada, la de antes sale del mosaico», «se cambia de sitio con la
  que haya» o «el mosaico guardado vuelve con ella». En la demo no aparece.
- **Riel.** Una celda de proyecto lo selecciona y una de agente va a su
  terminal (`goToAgent`, como ATENDER). Cada una tiene un aviso al pasar el ratón con el nombre (y el
  estado del proyecto, p. ej. `web · bloqueado`).
- **FIJADOS y EN CURSO.** Un clic enseña ese agente en el monitor y otro clic
  en la misma fila cierra el monitor. Un doble clic cierra el monitor y va a su
  panel. Al pasar el ratón, la fila se pinta con fondo `raised` y aparece el
  aviso «Ver en el monitor · doble clic: abrir su panel». El doble clic,
  con el mosaico abierto, va como ATENDER: a su casilla o guardando el mosaico.
- **Monitor.** `[◄]` y `[►]` pasan al anterior o al siguiente de la ronda: primero
  los fijados y luego los que están en curso, en el orden de Herdr y dando la
  vuelta. Se salta la terminal que ya tienes delante, salvo que sea la única.
  `[*]` fija o suelta la terminal. `[IR]` cierra el monitor y va a su panel.
  `[X]` cierra el monitor. Si la terminal del monitor desaparece, a los 50 ms
  pasa a la siguiente de la ronda (o se cierra si no queda ninguna). Si eso no
  la cambia, a los 50 ms siguientes lo cierra, y si tampoco se puede, deja de
  intentarlo. Si el agente solo termina, el monitor se queda en él.
- **Cabecera de panel.** Un clic enfoca el panel. `[Z]` lo amplía o lo devuelve
  a la vista dividida (`pane.zoom`) y `[X]` lo cierra, terminando su terminal
  (`pane.close`); sus avisos llevan entre paréntesis la tecla que `keys()`
  tenga para esas órdenes. `[+]` (aviso «Poner otra terminal a un lado: shell,
  agente, otro proyecto o una que ya existe») abre junto al puntero el menú
  **COLOCAR**, una emergente de 360 px de ancho (rol `colocar`):
  - Arriba, `> COLOCAR` y `[←] [→] [↑] [↓]`: el lado elegido va invertido (de
    serie, `[→]`).
  - Filas numeradas: `shell aquí`, `shell en otro proyecto…`, `traer una que
    ya existe…` y, después, `<agente> nuevo` por cada agente instalado
    (`knownAgents()`, con su logo; la última lista se guarda en
    `shared("termlink-protocol.agentes")` para enseñarla al momento la vez siguiente).
  - «shell en otro proyecto…» lista los otros proyectos de la misma máquina,
    con la última carpeta de su ruta en color apagado; «traer una que ya
    existe…» lista las terminales de otras pestañas de la misma máquina,
    agentes primero, como `proyecto · título` con su logo y su estado, y
    `cierra «proyecto»` en rojo si es la única terminal de su proyecto (herdr
    cierra un proyecto que se queda vacío). `[<]` vuelve atrás.
  - Teclado: las flechas eligen el lado, 1-9 elige fila, Intro la primera,
    Retroceso vuelve atrás y Esc cierra.
  - Qué hace: shell, `pane.split {pane, direction}`; agente, lo mismo con
    `argv`; otro proyecto, `pane.focus` y `terminal.open {folder, place}`;
    traer, `terminal.park`, `pane.focus` y `terminal.keep {terminal, place}`.
    Desde un mod, `run()` no espera a que herdr aplique la orden, así que cada
    paso espera a verse el anterior en `panes()`: la terminal que se trae ya
    sin panel, luego el panel de origen con el foco, luego el panel nuevo
    (`place.js:placingStep`). Lo lleva la cabecera del panel de origen, según
    lo pendiente en `shared("termlink-protocol.colocar")`, redibujándose cada segundo
    mientras espera. herdr solo abre a la derecha o abajo: con `[←]` o `[↑]`
    el panel nuevo se intercambia con el de origen al aparecer
    (`pane.swap {pane, target}`). Si un paso no llega en 6 s, se abandona; y
    si la terminal traída se quedó sin panel, va a una pestaña nueva con el
    aviso «No pude ponerla al lado».
  - `herdr-app do termlink-protocol.colocar` (sin tecla) lo abre para el panel con foco.
- **Casilla del mosaico.** Un clic en la cabecera da el teclado a esa terminal
  (`pane.focus {terminal}`), y el aviso dice «Clic: escribir aquí · doble clic:
  ir a su panel». Un doble clic o `[IR]` guarda el mosaico, lo quita y va a
  su panel.
  `[X]` la quita del mosaico, y si no queda ninguna, el mosaico se cierra.
- **Línea de comando.** Un clic en cualquier punto, o Ctrl+Shift+Espacio, le
  da el teclado: lo que hubiera se aparta y queda `>` con lo que escribes y, a la
  derecha, la opción elegida (`Claude · proyecto (1/2)`) y `Tab completa ·
  ↑↓ · Intro · Esc`. Vacía, sugiere `una orden (mosaico, atender, escena…) o a
  dónde ir`; si nada casa, `nada coincide`. Lo escrito es una orden
  (`atender`, `mosaico`, `monitor`, `distribucion`, `colocar`, `fijar`,
  `ajustes` abre Ajustes > Aspecto, `archivo` repasa lo que recuerdan las
  transmisiones, `responder <algo>` contesta a un mensaje que lo pide,
  `ayuda`, `escena <nombre>`, `ir <algo>`) o,
  si no empieza por ninguna, lo que buscas: proyectos y terminales cuyo nombre
  (`proyecto › pestaña con nombre › terminal`) contenga todas las palabras, sin
  tildes ni mayúsculas. Arriba van las órdenes que empiezan así, luego lo que
  casa al principio de una palabra, y a igualdad, lo bloqueado y lo más corto;
  9 opciones como mucho. Tab completa la elegida; Intro la ejecuta, o la
  completa si espera algo detrás (`escena `); Esc cierra y devuelve el teclado
  al panel de antes, igual que tras una orden. Ir a una terminal la busca en su
  casilla si el mosaico la tiene; si no, guarda el mosaico y lo quita, cierra
  el monitor si la enseña, y va a su panel (`tab.select` + `pane.focus`). Ir a un proyecto es
  `space.select`. La paleta de Herdr sigue en su tecla.

### Teclas (solo con este layout a la vista)

| tecla | orden | qué hace |
|---|---|---|
| Ctrl+Shift+M | `termlink-protocol.monitor` | abre el monitor (en la primera bloqueada que no tienes delante, o en la primera de la ronda) o lo cierra |
| Alt+Shift+← / → | `termlink-protocol.prev` / `termlink-protocol.next` | anterior o siguiente en el monitor; si está cerrado, lo abre |
| Ctrl+Shift+I | `termlink-protocol.ir` | va al panel de la terminal del monitor y lo cierra |
| Ctrl+Shift+A | `termlink-protocol.fijar` | fija o suelta la terminal en la que estás si es un agente; si no, muestra el aviso «Solo se fijan agentes» («Esta terminal no tiene un agente: herdr no la puede fijar.», 3 s) |
| Ctrl+Shift+G | `termlink-protocol.mosaico` | abre o cierra el mosaico |
| Ctrl+Shift+J | `termlink-protocol.colocar` | abre el menú COLOCAR del panel con foco, centrado (`kind: "dialog"`) |
| Ctrl+Shift+Espacio | `termlink-protocol.comando` | da el teclado a la línea de comando (ver «Línea de comando» arriba) |
| F1 | `termlink-protocol.ayuda` | abre la ayuda (ver «Ayuda») |
| Ctrl+Shift+D | `termlink-protocol.distribucion` | abre el menú DISTRIBUCIÓN centrado (ver «Distribuciones y escenas») |
| Ctrl+Shift+R | `termlink-protocol.atender` | va al agente que te espera: los bloqueados primero y luego los terminados sin mirar, cada grupo del que más lleva esperando (`since` de herdr). Desde uno de ellos, pasa al siguiente, con vuelta. Si la terminal está en el mosaico abierto, le da el teclado en su casilla; si no, cierra el mosaico, y el monitor si la enseña, y va a su panel (`agent.focus`). Sin nadie esperando avisa «Nadie te espera»; si solo espera la que tienes delante, «Solo te espera esta» |
| (sin tecla) | `termlink-protocol.demo` | entra o sale del modo demo: `herdr-app do termlink-protocol.demo` |

`Ctrl+Shift+B` (ocultar la barra) y `Ctrl+Shift+L` (cambiar de layout) son de
Herdr.

### Mosaico

Enseña a la vez las terminales de FIJADOS y luego las de EN CURSO, sin repetir
y hasta 6, en el orden de esas listas. Al abrirse oculta las terminales de la
pestaña (`main`) y el monitor. Al cerrarse, vuelven las terminales y el monitor
sigue cerrado.

- Las casillas se fijan al abrir, para que no salten cada vez que un agente
  cambia de estado. `[↻]` las vuelve a calcular.
- Sin nada fijado ni en curso, no se abre y avisa «Nada que enseñar en el
  mosaico» («No hay agentes fijados ni en curso.», 3 s).
- Si hay más de 6, se abre con 6 y avisa «El mosaico enseña 6» («N más no
  caben: fija las que quieras ver siempre.», 3,5 s).
- Con la demo activa no se abre, porque enseñaría terminales reales. Avisa «El
  mosaico enseña terminales reales» («Clic aquí para salir del modo demo y
  usarlo.», 4 s); el clic en el aviso lanza `termlink-protocol.demo`.
- Cuando la terminal de una casilla deja de existir, a los 50 ms sale sola del
  mosaico, y si era la última, el mosaico se cierra.
- **Ir a otra terminal no lo pierde.** Abrir el monitor (con un clic en EN
  CURSO, en BLOQUEADOS o con sus teclas), `[IR]` en una casilla, ATENDER, una
  terminal del DIRECTORIO o de la línea de comando que el mosaico no enseña:
  todo eso quita el mosaico, pero antes lo guarda con la huella de cada casilla
  (`termlink-protocol.mosaico-guardado`). `[mosaico ◂]` (o Ctrl+Shift+G) lo
  devuelve igual: cada casilla con su terminal, o con la que más se le parezca
  si cambió la dirección (`place.js:unparkMosaic`, como una escena); el
  automático se queda con las que encuentre. Si no encuentra ninguna, abre el
  automático de siempre. Cerrar el mosaico con `[mosaico]`, o abrir otro
  (forma, escena, automático), olvida el guardado.
- Al arrancar Herdr con el mosaico abierto, el mosaico se queda, pero sus
  direcciones pueden ser ya otras terminales. Cada vez que el mosaico cambia
  se apunta la huella de cada casilla (proyecto, carpeta, programa y nombre,
  en `termlink-protocol.mosaico`); al arrancar, una distribución busca sus
  terminales por ella como una escena (`place.js:restoreMosaic`) y el
  automático se rehace con quien esté fijado o en curso. Si nada casa, se
  cierra. Las terminales tardan en aparecer al arrancar: se esperan hasta
  unos 6 s, y mientras tanto una casilla sin terminal no se quita sola
  (`kit.js:mosaicSettled`), o el mosaico se vaciaría antes de recuperarlo.
  El monitor sí empieza cerrado.

### Ayuda

F1 abre un diálogo de 640×800 (rol `ayuda`): `TERMLINK · AYUDA` con «Esc cierra»
a la derecha, y las secciones `> AGENTES`, `> VARIAS TERMINALES` y `> HERDR`
(`live.js:HELP`), cada fila con la tecla que `keys()` tenga para esa orden
(columna de 210 px; «sin tecla» en color apagado si no tiene) y qué hace.
Al final, `> CLICS`: proyecto o pestaña, terminal en DIRECTORIO, FIJADOS / EN
CURSO, `[+]`, `[mosaico]` en una fila y casilla del mosaico; antes, CABECERA, con
cada icono de la cabecera y su nombre. Toda orden `termlink-protocol.*` de
`keys.json` tiene que estar en `HELP` (lo comprueba `test/live.test.mjs`).

### Distribuciones y escenas

Formas fijas del mosaico, como las de Windows. El mosaico pasa a ser
`{ cols: [{ w, n }], slots, auto? }`: columnas con su peso y cuántas casillas
apiladas lleva cada una, y qué terminal va en cada casilla (null: hueco). Se
guarda en el propio layout (pesos en `size.weight` de cada `mosaic-cK`, la
casilla y `auto` en las props de su cabecera) y se lee de vuelta con
`mosaicState`. Formas (`SHAPES`, en este orden): `2 columnas`, `66 / 33`,
`3 columnas`, `2×2`, `grande + 2`, `grande + 3` (pesos 3:2) y `3×2`.

- **Menú DISTRIBUCIÓN** (rol `formas`, 470 px de ancho): `> DISTRIBUCIÓN` con la
  pista «clic en una zona: ahí va la terminal que tienes delante», las siete
  formas en miniatura (100×60 px, zonas en color secundario que se encienden al
  pasar el ratón, el nombre debajo) y `> ESCENAS`.
- **Clic en una zona** abre esa forma con la terminal que tienes delante en esa
  zona; las demás quedan como huecos. Abrirla cierra el monitor y reemplaza el
  mosaico que hubiera.
- **Hueco**: su cabecera dice `[ HUECO n ] elige abajo qué terminal va aquí`, y
  debajo, en vez de una terminal, el rol `slot` lista `> ¿QUÉ VA AQUÍ?` con
  todas las terminales de cualquier proyecto que no estén ya en el mosaico,
  agentes primero, como `proyecto · título`, con su estado y, en color apagado,
  la última carpeta de su ruta. Un clic la pone ahí.
- **`[X]` en una casilla**: en el automático, la quita y lo rehace con las que
  quedan; en una distribución, deja el hueco. Sin ninguna terminal, el mosaico
  se cierra.
- **Escenas** (`shared("termlink-protocol.escenas")`): `{ name, cols, slots, who }`. Con el
  mosaico abierto, el menú enseña «guardar el actual como» con un campo y
  `[ GUARDAR ]` (o Intro); el mismo nombre reemplaza. Cada escena es una fila
  con su nombre, su forma en color apagado y `[X]` para borrarla; un clic la
  abre.
- **Tras reiniciar**: las direcciones (`t13`) cambian al reiniciar herdr, o pasan
  a otra terminal. Por eso cada casilla guarda también su huella (`who`:
  proyecto, carpeta, programa y nombre del panel; `place.js:fingerprints`). Al
  abrir, vale la dirección si su terminal aún se parece a la huella; si no, la
  terminal libre más parecida (mismo programa, y carpeta o proyecto iguales;
  `matchScene`); si ninguna, hueco. Una terminal no se repite en dos casillas.
  Las escenas guardadas antes de existir la huella usan la dirección si sigue
  viva. Sin escenas: «aún no hay
  escenas: abre un mosaico y guárdalo aquí».
- Con la demo activa, abrir una forma o una escena solo avisa, como el mosaico.
- Profundidad: cualquier forma, llena o con huecos, cabe en los 16 niveles de
  `layout.set` (`test/mosaic.test.mjs` lo mide con el layout real).

### Avisos

El layout lleva en la raíz `"toast": "termlink-protocol"`: los avisos de Herdr
(un agente que termina o te espera mientras no miras) y los de `notify()` los
dibuja el rol `aviso` (`aviso.js`) en vez del de serie, que sobre el fósforo
no se distinguía del resto. La caja la pone Herdr (unos 370×70 px, apilados
abajo a la derecha; `mod.json` no la cambia).

- Fondo `background`, borde de 1 px y una franja de 4 px a la izquierda del
  color del nivel: `blocked` (rojo) para `error` y `warning`, fósforo para
  `info` y `success`. Al pasar el ratón, fondo `raised`.
- Arriba, una etiqueta corta invertida del mismo color (`ERR`, `!!`, `OK`,
  `>>`; la de `error` y `warning` parpadea, salvo en modo calma), el logo
  si el aviso lo trae, el título en VT323 de 20 px y `[X]`. Debajo, el cuerpo
  a todo lo ancho en 18 px y color secundario. Los dos, en una línea y
  recortados; con `fitHeight`, enteros. El aviso al pasar el ratón dice el
  nivel, el título y el cuerpo completos.
- Un clic ejecuta su acción y lo cierra; si la acción lleva a una terminal
  (`agent.focus` o `pane.focus` con `terminal`), va como ATENDER, sin que el
  mosaico la tape. `[X]` solo lo cierra.
- En la demo, los de Herdr se cierran al momento (dirían nombres de proyectos
  reales), también los que ya estaban a la vista al activarla; los del layout
  (acción `termlink-protocol.*`) sí salen.
- `tools/sync.mjs` lleva `toast` al layout ya instalado, como `options`.

### Modo claro y oscuro

El layout sigue la apariencia del sistema, o el `appearance` (`"light"` o
`"dark"`) de `settings.json`. El cambio se hace en vivo: todo el mod lee los
colores del tema en cada dibujo. El velo de papel sobre las líneas de barrido
se pone o se quita según la luminancia del fondo del tema
(`0,2126·R + 0,7152·G + 0,0722·B > 0,5`), no según su nombre. Así, cualquier
tema claro que se elija a mano también lo lleva.

### Modo demo

`herdr-app do termlink-protocol.demo` lo activa y otra vez lo apaga. El estado se guarda
en el valor compartido `termlink-protocol.demo`, pero la demo se apaga sola al arrancar
Herdr. Con la demo activa, la cabecera, el DIRECTORIO, el riel, FIJADOS, EN
CURSO, el flujo, el REGISTRO, el monitor y la línea de comando enseñan un mundo
inventado en lugar del real. Los clics en las filas del DIRECTORIO, del riel, de
FIJADOS y de EN CURSO y en el contador BLOQUEADOS solo suenan, sin hacer nada,
y el mosaico no se abre (`[ + terminal ]` sí abre el menú). El mundo inventado
es este:

- `tienda-web` (rama `main`), desplegado. Tiene la pestaña `api` con `claude`
  (Claude Code, «Refactor del carrito», trabajando, 4 min) y `pwsh` (shell,
  `npm test`), y dos pestañas sin nombre: Codex «Migrar tests a vitest»
  (bloqueado, 2 min) y Pi «Revisar PR #42» (hecho, 1 min). Su primera
  terminal tiene el foco.
- `docs` (`guia`): Claude Code «Guía de instalación», trabajando, fijado, 12 min.
- `infra` (`staging`): Codex «Desplegar staging», bloqueado, 6 min.
- `app-movil` (`login`): Pi «Corregir el login», hecho, 9 min.
- `notas`: una shell sola.

Los tiempos cuentan desde el momento en que se mira, y el mundo se recalcula
como mucho una vez por segundo. El REGISTRO se vacía al entrar y al salir de la
demo. Dentro, empieza con su propio registro de ejemplo: `conectado`, `HECHO.`,
dos `ACCESO DENEGADO.` y `trabajando`. Las terminales del centro siguen siendo
las reales. La cabecera de un panel real que se llame como un panel de ejemplo
de la pestaña con foco (`claude`, `pwsh`) toma de este la carpeta
(`~/tienda-web`), la rama y el estado, para que case con la barra lateral.

### Sonidos

Hay tres pitidos propios: `boot` cuando termina de teclearse el rótulo, `tick`
al pulsar filas y botones, y `key` al pulsar la línea de comando. Callan si los
sonidos están desactivados en los ajustes. Los avisos de Herdr de terminado y
bloqueado no se tocan.

### Modo calma

Opción del layout (`options.calma`, un interruptor «Modo calma» en Ajustes >
Aspecto, apagado de serie). Encendido:

- Nada parpadea: `[BLOQ]`, `!`, el indicador BLOQUEADOS, la última línea roja
  del REGISTRO, el aviso rojo de la línea de comando y su cursor quedan fijos.
  El rojo sigue marcando lo bloqueado.
- Los fotogramas se quedan en el primero: `[TRAB]` sin puntos, el `▖` del riel
  y el flujo de datos quietos.
- El rótulo sale entero, sin teclearse ni pitar, y las filas del árbol no
  aparecen escalonadas.
- La línea de comando no tiene ráfagas, fallos de señal ni mensajes
  misteriosos. Lo último que dijo un agente sale entero y se queda a la vista
  hasta que alguno diga otra cosa; los avisos de terminar o bloquearse salen
  enteros y quietos el tiempo de siempre (4 s o 5 s) y luego vuelve lo último
  de los agentes.
- La cabecera y la barra lateral pierden la imagen de barrido: el `set` de la
  opción les pone `"background": "background"`.

Los fundidos cortos de un solo paso (barra de selección, líneas nuevas del
REGISTRO, celdas de los indicadores) se mantienen. Al cambiar la opción, herdr
vuelve a dibujar los roles al momento.

### Lo que se mueve

- **Arranque.** El rótulo se teclea a una letra cada 28 ms; a los 1,25 s las
  filas del árbol entran con un fundido de 160 ms, escalonado 35 ms por fila.
  El monitor empieza cerrado.
- **Barra de selección:** se desliza a la fila nueva en 160 ms (`ease-out`).
- **Flujo de datos.** Cada fotograma corre la línea un paso a la izquierda y
  cambia hasta dos caracteres. Sin nadie trabajando, quieto y apagado; con 1,
  2, 3, 4 o 5+ trabajando, un paso cada 220, 170, 120, 70 o 50 ms. Con algún
  bloqueado, rojo y parpadeando cada 900 ms (260 ms por paso si nadie trabaja).
- **REGISTRO:** `sesión iniciada`, `conectado`, `trabajando`, `ACCESO
  DENEGADO.` (rojo), `HECHO.` y `desconectado`, con un fundido de 450 ms.
- **Tiempos de EN CURSO**, cada 30 s; la hora, con el minuto.
- **Línea de comando.** Teclea como un teletipo (de 6 a 40 ms por letra, con
  un rastro de basura delante del cursor), deja leer y borra a tirones. Va
  primero lo real: lo que reporta cada agente (`report.msg` de
  `terminals()`) como `proyecto · tarea › mensaje`, 5 s, uno cada 20 s como
  mucho y el mismo agente cada 45 s; `ENTRANTE ▸ … · HECHO.` (4 s) y `ALERTA
  ▸ … · ESPERA RESPUESTA` (rojo, 5 s) al momento; los nodos que entran o
  salen; y `MIENTRAS NO ESTABAS (12 MIN) · …` al volver tras 2 min o más.
  Entre medias, el ruido de la máquina en ráfagas de 1 a 6 líneas (canales,
  paquetes, sondeos, barras `▰▱`, volcados, recordatorios de bloqueos largos,
  subagentes, carga, descubrimientos); las pausas siguen la carga. Aparte,
  con su propio reloj, los **mensajes de fuera**: no llegan cada pocos
  segundos sino cuando toca (a veces dos seguidos, a veces nada en una hora,
  más de madrugada), y lo que llega con la ventana cerrada espera en el búfer.
  Unos son sueltos (mensajes misteriosos, notas de viajeros que cuentan su
  ruta, boletines de gremios, conversaciones captadas, emisiones por entregas,
  una lengua ajena) y otros son hilos que siguen horas o días después:
  balizas de socorro, expediciones, comerciantes, una estación de números con
  clave, una señal en bucle que se descifra poco a poco. Algunos piden
  respuesta (`RESPONDE: responder sí|no · PLAZO 40 MIN`): se contesta con la
  orden `responder`, la reacción tarda lo que tarda la señal y lo que digas
  cambia cómo sigue. La lengua ajena se genera desde una semilla por
  instalación (unas 270 raíces, plural, pasado y compuestos: miles de
  palabras) y se aprende por contexto. Todo se recuerda entre reinicios y la
  orden `archivo` lo enseña.
  Un clic en el `>` fija la línea (no pasa a la siguiente hasta otro clic), y
  con el ratón encima enseña `ÚLTIMOS MENSAJES`; un clic en algo de un agente
  lleva a él. Con la ventana oculta
  no corre nada.

Tiempos, textos y pesos exactos, en [docs/receta-detalle.md](docs/receta-detalle.md).

## De qué está hecho

```
layouts/termlink-protocol.json (+ .svg)  árbol de nodos, letra, temas y "toast"
themes/termlink-protocol{,-claro,-ambar}.json
keys.json                                 sección layout:termlink-protocol
mods/termlink-protocol/                   un solo mod con roles
  main.js kit.js world.js                 rol por props().role, piezas comunes, datos (o la demo)
  header.js tree.js pane.js tile.js monitor.js cmd.js
  placemenu.js slot.js formas.js casilla.js ayuda.js aviso.js
  dir.js live.js chatter.js mosaic.js place.js prompt.js demo.js   lógica pura, con tests
  mensajes.js lengua.js lineas.js         mensajes de fuera, lengua ajena, piezas comunes
  fonts/ (VT323, IBM Plex Mono, OFL)  img/ (scanlines.png, iconos/*.svg)  sounds/
tools/sync.mjs, tools/capturas.mjs        instalar copiando; rehacer las vistas previas
```

**Árbol** (raíz: temas `termlink-protocol` y `termlink-protocol-claro`, `font`
IBM Plex Mono 14/400/600, `ui_font` VT323, `titlebar: "none"`,
`toast: "termlink-protocol"`):

```
root (column) └─ screen (column)
   ├─ header   block 58px  {role: header}  fondo scanlines, window_drag
   ├─ body (row)
   │  ├─ sidebar (column) 300px, min 58, max 520, fondo scanlines
   │  │  └─ tree  block  {role: tree}
   │  └─ work-body (row) padding [16, 12], gap 12
   │     ├─ main     block {tab: "active"}, cabecera de panel {role: pane} 26px
   │     ├─ monitor (column) weight 1, min 320, hidden
   │     │  ├─ monitor-head  block 26px  {role: monitor}
   │     │  └─ monitor-term  block {terminal}
   │     └─ panel (column) 368px, hidden → stack files | changes (mods de Herdr)
   └─ cmd      block 32px  {role: cmd}
```

El mosaico es un nodo `mosaic` que el mod pone con `layout.set` tras `main`
(oculto mientras tanto): una fila de columnas `mosaic-cN` con, por casilla,
la cabecera `mosaic-hN` (`{role: tile}`) y debajo `mosaic-bN` (`{terminal}`
o `{role: slot}` si es hueco), sin envoltorio. Su estado se lee del propio
layout.

**Roles:** `header`, `tree` (también escucha las teclas con `nextCommand`),
`pane`, `tile`, `slot` (el hueco de una casilla), `monitor`, `cmd`, y las
emergentes `colocar`, `formas`, `casilla` y `ayuda`; `aviso` dibuja los avisos. Usa `theme`,
`settings`, `playSound`, `layout`, `shared`/`setShared`, `run`, `agents`,
`panes`, `spaces`, `terminals`, `focused`, `window`, `keys`, `notify`,
`openOverlay`/`closeOverlay` y `nextCommand`, y lanza órdenes de `space`,
`tab`, `pane`, `terminal`, `agent.focus`, `layout.*` y `window.*`. No usa
`exec` ni `hc`, no sale a la red ni lee archivos fuera de su carpeta.

**Arte:** `img/scanlines.png` (1920×1200, franjas de 2 px al 10 % y viñeteado,
`fit: cover`), iconos de pixel de 16×16 con `currentColor` y tres pitidos
cortos generados con ffmpeg.

Cada archivo y función, las órdenes una a una y cómo se hacen las capturas, en
[docs/receta-detalle.md](docs/receta-detalle.md).

## Cuidado con

- **Herdr borra del layout el bloque de una terminal que se cierra.**
  `withMonitor` vuelve a poner `monitor-term`, y `mosaicState` cuenta las
  casillas por su cabecera: si no, el monitor se abre vacío.
- **Una orden lanzada desde un mod no admite más de 16 niveles de
  anidación**, y `layout.set` lleva el layout entero: el del repo tiene 15, y
  16 con 6 casillas. Por eso el mosaico es plano; `test/mosaic.test.mjs` lo
  mide. `herdr-app do` no tiene el límite: probar por ahí no lo demuestra.
- **`run()` no espera** a que Herdr aplique la orden: dos que dependen una de
  otra van por pasos que esperan a verse en `panes()` (COLOCAR).
- **`layout.set` reescribe la copia instalada** del layout; `sync.mjs` solo
  copia el layout si falta y le lleva `options` y `toast`.
- **Se instala copiando, no enlazando:** Herdr no recarga a través de un enlace.
- **Los roles leen `spaces`, `panes`, `agents` y `focused` de `world.js`**,
  nunca de `herdr`, o la demo enseñaría proyectos reales.
- **Modo claro:** la imagen de barrido es negra; `paper()` la tapa en todas
  las raíces que la tienen debajo.
- **Animaciones nativas** (`.frames`, `.loop`, `.transition`), pasadas por
  `blink()`/`frames()` para respetar el modo calma; temporizadores solo en el
  rótulo y la línea de comando.
- **`cx.focus_handle()` va en `init`**, no en `render`.
- **Fuera del layout:** en Claude Code, el tema oscuro de solo colores ANSI
  (`/theme`) para que se lea sobre el fósforo.

El resto (límites, la demo, `checking()`, tamaños compartidos con el monitor),
en [docs/receta-detalle.md](docs/receta-detalle.md).

## Listo cuando

- `herdr-app check` pasa con cada rol (`header`, `tree`, `pane`, `cmd`,
  `monitor` y `tile`) y `herdr-app status` no da errores tras `layout.switch
  {"name":"termlink-protocol"}`.
- `cd mods/termlink-protocol && node --test test/dir.test.mjs test/live.test.mjs
  test/chatter.test.mjs test/demo.test.mjs test/mosaic.test.mjs
  test/place.test.mjs test/prompt.test.mjs test/lengua.test.mjs
  test/mensajes.test.mjs` pasa las 175 pruebas (de uno en
  uno, porque `node --test test/` cuenta mal). Desde la raíz, `node --test
  tools/sync.test.mjs` pasa las 7. `python mods/termlink-protocol/test/contrast.py
  themes/termlink-protocol.json themes/termlink-protocol-ambar.json themes/termlink-protocol-claro.json`
  dice OK.
- Al cambiar al layout, el rótulo se teclea, suena `boot`, el subtítulo dice
  `ACCESO CONCEDIDO` y luego `ENTER COMMAND`, y las filas del árbol aparecen
  una tras otra.
- Ninguna pestaña tiene fila y sus terminales cuelgan del proyecto. Al
  renombrar una pestaña, el DIRECTORIO no cambia; al renombrar una terminal,
  su fila enseña el nombre nuevo.
- Un agente trabajando sale con su logo y `[TRAB...]` animado en el
  DIRECTORIO, en EN CURSO y en la cabecera de su panel, enciende una celda de
  `TRABAJANDO` y acelera el flujo de datos.
- Un agente bloqueado pone `[BLOQ]` rojo parpadeando, el contador `BLOQUEADOS`
  en rojo, el flujo en rojo, `ACCESO DENEGADO.` en el REGISTRO y `ALERTA ▸ …`
  en la línea de comando.
- Un Codex que pregunta y sigue trabajando pone `[PREG]` rojo, suma en
  `BLOQUEADOS`, deja `PREGUNTA.` en el REGISTRO y lanza un aviso con sonido.
  Al contestar o saltar la pregunta, vuelve a `[TRAB...]`.
- Un proyecto plegado con un agente trabajando muestra `[TRAB...]` en su fila.
- Un clic en un proyecto que no es el activo lo despliega sin cambiar de
  proyecto, y otro lo pliega; lo mismo con el activo. Con una pestaña dividida
  a la vista, esos clics no la tocan; un clic en una terminal de otro proyecto va a ella.
- Un clic en una fila de EN CURSO abre el monitor con esa terminal en vivo y
  la fila se invierte; otro clic lo cierra; un doble clic va a su panel.
  `[◄]`, `[►]`, `[IR]`, `[X]`, Ctrl+Shift+M, Alt+Shift+←/→ y Ctrl+Shift+I hacen
  lo descrito, y sus avisos nombran la tecla de `keys.json` (`Ctrl+Shift+M`).
- Al cerrar la terminal que enseña el monitor, este pasa a la siguiente en
  curso o se cierra, y `herdr-app status` no acumula errores.
- Ctrl+Shift+A (o `[*]`) sobre un agente lo pone en FIJADOS aunque esté
  parado, y `[◄]` y `[►]` lo recorren primero. Sobre una shell sale el aviso
  «Solo se fijan agentes».
- `[archivos]` y `[cambios]` abren y cierran el panel derecho, y el botón
  del panel abierto se ve invertido.
- La cabecera del panel con foco enseña `[+] [Z] [X]`, y la de los demás
  solo al pasar el ratón. `[Z]` amplía (y pasa a `[z]`) y `[X]` cierra; sus
  avisos nombran la tecla de `keys.json` cuando la hay.
- `[+]` en la cabecera de un panel abre junto al puntero el menú COLOCAR:
  `[←] [→] [↑] [↓]` (derecha de serie) y las filas «shell aquí», «shell en
  otro proyecto…», «traer una que ya existe…» y un «<agente> nuevo» por agente
  instalado. Con `[←]`, la shell nueva queda a la izquierda del panel, también
  si el foco estaba en otro panel. «Traer»
  lista las terminales de otras pestañas, agentes primero, y marca en rojo
  `cierra «proyecto»` la que es la única de su proyecto; al elegirla, pasa
  junto al panel y su pestaña de antes desaparece si queda vacía.
- Con dos agentes en curso y uno fijado, Ctrl+Shift+G (o `[mosaico]`, que se
  invierte) enseña tres columnas: primero el fijado, sin las terminales de la
  pestaña ni el monitor. Con cuatro, salen en 2×2; con cinco o seis, en tres
  columnas. Con siete o más, se abre con seis y avisa de cuántas no caben.
- En el mosaico, un clic en una cabecera le da el teclado (cabecera invertida
  y borde `accent` de 2 px). El doble clic o `[IR]` cierra el mosaico y va a
  su panel, y `[X]` quita la casilla. Al quitar la última, o al cerrar la
  terminal de la última, el mosaico se cierra y vuelven las terminales.
- `[formas]` (o Ctrl+Shift+D) abre DISTRIBUCIÓN con siete formas en miniatura. Un
  clic en la zona grande de `grande + 2` abre esa forma con la terminal que
  tienes delante en la zona grande y dos huecos que listan las demás
  terminales (las shells, con su carpeta); un clic en una la pone ahí, y si ya
  estaba en otra casilla, se cambian. Guardar el mosaico como «revisión» lo
  añade a ESCENAS; cerrarlo y pulsar la escena lo vuelve a abrir igual, también
  tras reiniciar herdr (cada casilla encuentra su terminal por proyecto,
  carpeta y programa). `[X]` en una escena la borra.
- `[↻]`, solo con el mosaico automático, lo vuelve a montar con quien esté en curso. Abrir el monitor
  con el mosaico abierto lo quita y el botón pasa a `[mosaico ◂]`; pulsarlo
  devuelve el mismo mosaico. Igual con un clic en una terminal del DIRECTORIO
  que no está en el mosaico: se abre a pantalla completa, y `[mosaico ◂]` lo
  devuelve. Si está en el mosaico, solo se enfoca su casilla.
- Con el mosaico abierto, `[mosaico]` en una fila de la barra lateral enseña el
  mosaico en miniatura; un clic en una casilla pone ahí esa terminal.
- Los avisos (un agente que termina, «Nadie te espera») salen con marco y
  etiqueta del color de su nivel (`!!` en rojo y parpadeando para una
  alerta); un clic va a lo que avisa y `[X]` lo cierra. En la demo no sale
  ninguno de Herdr.
- La cabecera de un panel dice lo mismo que su casilla del mosaico: logo,
  `proyecto · título` y estado corto. Sin nada fijado ni en curso, Ctrl+Shift+G
  avisa «Nada que enseñar en el mosaico»; con la demo activa, avisa de que
  enseña terminales reales.
- Al recargar el mod o reiniciar Herdr con una distribución abierta, sigue
  abierta y cada casilla enseña la terminal que tenía, aunque su dirección
  haya cambiado (probado cambiando la dirección por `t999`: vuelve a la suya);
  la casilla cuya terminal ya no existe queda como hueco. Ctrl+Shift+G sigue
  respondiendo después de una orden que haya fallado.
- `[<]` pliega la barra a un riel de 58 px con iniciales e indicadores, y `[>]`
  la devuelve a su ancho.
- Con «Modo calma» encendido en Ajustes > Aspecto, nada parpadea ni se anima,
  la línea de comando se queda en reposo salvo los avisos de agentes, y la
  cabecera y la barra lateral son de un color liso. Al apagarlo vuelve todo,
  también el barrido.
- F1 abre la ayuda con las teclas de tu `keys.json`; Ctrl+Shift+J abre el menú
  COLOCAR centrado para el panel con foco.
- Con la ventana sin foco unos minutos mientras un agente termina, al volver
  la línea de comando dice `MIENTRAS NO ESTABAS (N MIN) · … TERMINÓ`.
- Con tres agentes bloqueados, Ctrl+Shift+R va al que lleva más rato
  bloqueado, luego al siguiente y después vuelve al primero. Con el mosaico
  abierto se mueve entre sus casillas sin cerrarlo; si el monitor enseña el
  agente al que va, se cierra. Sin nadie esperando sale «Nadie te espera». El
  aviso del indicador BLOQUEADOS nombra la tecla.
- Un clic en el `>` lo invierte y fija la línea: lo que se escribía termina y
  se queda; otro clic la suelta y sigue. Pasar el ratón por encima de la línea
  no la para. Con el ratón sobre el `>` sale el historial. Un clic en un
  mensaje de agente lleva a su panel.
- La línea de comando teclea, anima y borra transmisiones sin parar, y cuando
  un agente dice algo nuevo (en la demo, cada 15 s) lo corta y sale
  `proyecto · tarea › mensaje`; a la derecha solo la fecha y `F1 ayuda`.
  Un clic o Ctrl+Shift+Espacio la abren: `clau` ofrece el proyecto Claude
  con `(1/2)`, Intro va a él, `mosaico` + Intro lo abre y Esc devuelve el
  teclado a la terminal de antes.
- Con `appearance: "light"` en `settings.json` (o el sistema en claro), todo
  pasa a tinta `#0b3d1c` sobre papel `#eef4e8`; la cabecera y la barra lateral,
  también en riel, quedan pálidas, sin rayas negras marcadas. Con `"dark"`
  vuelve al fósforo sobre `#020a04`.
- `herdr-app do termlink-protocol.demo` llena la barra, los contadores, el monitor y la
  línea de comando con `tienda-web`, `docs`, `infra`, `app-movil` y `notas`:
  `tienda-web` desplegado con `api` (`claude`, `pwsh`), los otros plegados con
  `[TRAB...]`, `[BLOQ]` o `[HECHO]`, `Guía de instalación` en FIJADOS, y en el
  REGISTRO el de ejemplo. Los clics en esas filas solo suenan. Otra vez la
  misma orden devuelve los datos reales con el REGISTRO vacío desde
  `sesión iniciada`, y al reiniciar Herdr la demo también se apaga.
- `node tools/capturas.mjs` deja `preview.png` en oscuro y `preview-claro.png`
  en claro, los dos con la demo y sin avisos, y la ventana vuelve a quedar como
  estaba.
- Al cambiar el layout a `theme: "termlink-protocol-ambar"`, todo pasa a ámbar sin
  más cambios.
