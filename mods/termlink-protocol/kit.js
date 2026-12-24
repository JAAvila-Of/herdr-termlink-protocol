// Termlink Protocol: piezas comunes a todos los roles (colores, letra, estados, sonidos).

import { div } from "gpui-kit";
import { theme, settings, playSound, checking, layout, layoutOptions, shared, setShared, run, keys, notify, openOverlay, panes as hPanes, spaces as hSpaces, window as appWindow } from "herdr";
import { agents, focused, toggleDemo, demoOn, spaces as wSpaces, panes as wPanes } from "./world.js";
import { paneEntry, agentEntry } from "./dir.js";
import { choices, targets } from "./prompt.js";
import { withMosaic, mosaicAgents, mosaicState, dropSlot, setSlot, withShape, saveScene, placeInSlot, SHAPES } from "./mosaic.js";
import { placingStep, fingerprints, matchScene, restoreMosaic, unparkMosaic } from "./place.js";
import { withMonitor, ronda, monitorable, stepAddr, openTarget, toggleTarget, pinTarget, keyFor, atenderTarget, esperando } from "./live.js";

export const UI_FONT = "VT323";
export const ASSETS = "mods/termlink-protocol";

/** Colores del tema actual con nombres de fósforo. */
export function C() {
  const t = theme();
  return {
    fg: t.foreground,     // texto encendido
    mid: t.muted,         // texto secundario
    dim: t.dim,           // texto apagado
    line: t.border,       // líneas y marcos
    inv: t.background,    // texto sobre la barra de selección
    faint: t.raised,      // fondos suaves (línea de comando)
    blocked: t.blocked,
    done: t.done,
    working: t.working,
  };
}

/** ¿Tema claro? Por la luminancia del fondo, para no depender de su nombre. */
export function light() {
  const h = (theme().background ?? "#000000").slice(1, 7);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5;
}

/** Las líneas de barrido del layout son negras, pensadas para el fósforo: con
 *  tema claro ensuciarían el papel, así que se cubren con un velo de su color. */
export function paper(el) {
  return light() ? el.bg(`${theme().background.slice(0, 7)}d9`) : el;
}

/** Raíz de cada rol: letra VT323, tamaño y color de fósforo. */
export function root(el, size = 20) {
  const c = C();
  return el.font_family(UI_FONT).text_size(size).line_height(`${Math.round(size * 1.05)}px`).text_color(c.fg);
}

/** Palabra de estado para un agente, como en la maqueta. */
export const WORD = { working: "TRAB", blocked: "BLOQ", done: "HECHO", idle: "--" };
export const LONG = { working: "TRABAJANDO", blocked: "BLOQUEADO", done: "HECHO", idle: "INACTIVO" };

/** Modo calma (opción del layout en Ajustes > Aspecto): sin parpadeos ni texto
 *  animado. herdr vuelve a dibujar los roles al cambiarla. */
export function calm() {
  if (checking()) return false;
  try { return layoutOptions().calma === true; } catch { return false; }
}

/** Parpadeo de aviso, salvo en modo calma (el color ya lo dice). */
export function blink(el, from = 0.15, period = 900) {
  return calm() ? el : el.loop("opacity", { from, to: 1, period, easing: "linear" });
}

/** Fotogramas en bucle; en modo calma, el primero quieto. */
export function frames(el, list, ms) {
  return calm() ? el.child(list[0]) : el.frames(list, ms);
}

/** [TRAB...] animado, [BLOQ] parpadeando ([PREG] con `ask`: pregunta sin haberse
 *  parado), el resto fijo. Animaciones nativas. */
export function statusTag(status, o = {}) {
  if (!status) return div();
  const c = C();
  const word = o.ask ? (o.long ? "PREGUNTA" : "PREG") : o.long ? LONG[status] : WORD[status];
  if (status === "working") {
    const f = ["", ".", "..", "..."].map((d) => `[${word}${d}]${" ".repeat(3 - d.length)}`);
    return frames(div().flex_none().whitespace_nowrap().text_color(o.color ?? c.fg), f, 350);
  }
  let el = div().flex_none().whitespace_nowrap().child(`[${word}]`);
  if (status === "blocked") el = blink(el.text_color(o.color ?? c.blocked));
  else if (status === "idle") el = el.text_color(o.color ?? c.dim);
  else el = el.text_color(o.color ?? c.fg);
  return el;
}

/** Sonidos propios del layout (no los avisos de herdr), respetando el interruptor de sonido. */
export function sound(name) {
  if (checking()) return;
  if (settings()?.sounds?.enabled === false) return;
  playSound(`${ASSETS}/sounds/${name}.mp3`);
}

/** Aviso y sonido de una pregunta de Codex, salvo si la tienes delante: herdr
 *  avisa de los bloqueos que conoce, y para él ese agente sigue trabajando. */
export function askNotice(a) {
  if (checking() || demoOn() || (a.focused && appWindow()?.active)) return;
  notify({ title: agentEntry(a).text, body: "Te pregunta algo y sigue trabajando.", level: "warning", timeout: 8000, icon: a.program?.icon ?? undefined, action: { name: "agent.focus", args: { terminal: a.address } } });
  if (settings()?.sounds?.enabled !== false) playSound("blocked");
}

/** Un control dentro de una barra que arrastra la ventana: la pulsación es suya. */
export function own(el) {
  return el.on_mouse_down("left", (_e, cx) => cx.stop_propagation());
}

export function find(node, id) {
  if (node?.id === id) return node;
  for (const ch of node?.children ?? []) {
    const f = find(ch, id);
    if (f) return f;
  }
  return null;
}

// La barra lateral es riel cuando es estrecha (igual que los mods de Herdr).
export const RAIL = 58;
export const narrow = () => (find(layout(), "sidebar")?.size?.px ?? Infinity) < 160;
export function toggleRail() {
  const w = find(layout(), "sidebar")?.size?.px;
  if (!narrow()) setShared("termlink-protocol.sidebar", w);
  run("layout.resize", { id: "sidebar", px: narrow() ? (shared("termlink-protocol.sidebar") ?? 300) : RAIL });
}

/** Panel lateral de Archivos / Cambios (los mods de Herdr), como en el layout principal. */
export function panelState() {
  const root = layout();
  const panel = find(root, "panel"), body = find(root, "panel-body");
  return { open: panel && !panel.hidden ? body?.active ?? null : null };
}
export function togglePanel(id) {
  if (panelState().open === id) run("layout.hide", { id: "panel" });
  else { run("layout.select", { stack: "panel-body", child: id }); run("layout.show", { id: "panel" }); }
}

/** Dirección hex decorativa y estable para la fila n. */
export const hex = (n) => "0x" + (0xf4a0 + n * 12).toString(16).toUpperCase();

/** Carpeta con ~ en vez de la ruta de usuario. */
export function short(cwd, home) {
  if (!cwd) return "";
  const norm = (s) => s.replace(/\\/g, "/");
  const c = norm(cwd), h = norm(home ?? "");
  if (h && c.toLowerCase() === h.toLowerCase()) return "~";
  if (h && c.toLowerCase().startsWith(h.toLowerCase() + "/")) return "~" + c.slice(h.length);
  return c;
}

export const visible = () => appWindow()?.visible !== false;

/** La terminal que enseña el monitor, o null si está oculto. */
export function monitorAddr() {
  const root = layout();
  const mon = find(root, "monitor");
  if (!mon || mon.hidden) return null;
  return find(root, "monitor-term")?.content?.terminal ?? null;
}

// Estado del módulo: se evalúa una vez por arranque de herdr (o versión del mod).
let booted = false;

/** Al arrancar, el monitor empieza cerrado: la dirección guardada puede ser ya
 *  otra terminal. Lo llama la barra lateral en init. */
export function onBoot(cx) {
  if (booted || checking()) return;
  booted = true;
  if (!mosaicOpen()) settled = true;
  if (monitorAddr()) cx.timer.after(50, () => showMonitor(null));
  // El mosaico se queda, pero sus direcciones pueden ser ya otras terminales:
  // cada casilla vuelve a buscar la suya (restoreMosaicOnBoot).
  if (mosaicOpen()) cx.timer.after(80, (cx) => restoreMosaicOnBoot(cx, 0));
  // El modo demo es para enseñar el layout un rato, no para quedarse puesto.
  if (demoOn()) cx.timer.after(50, () => toggleDemo());
}

/** Enseña `address` en el monitor, o lo oculta con null. Abrirlo quita el
 *  mosaico, que queda guardado para volver con MOSAICO. */
export function showMonitor(address) {
  if (address != null) stashMosaic();
  const base = address != null && mosaicOpen() ? withMosaic(layout(), null) : layout();
  run("layout.set", { layout: withMonitor(base, address) });
}

// ---- MOSAICO (mosaic.js): varias terminales a la vez, en casillas

export const mosaicOpen = () => mosaicState(layout()) !== null;
/** ¿El abierto es el automático (FIJADOS y EN CURSO)? */
export const mosaicAuto = () => Boolean(mosaicState(layout())?.auto);

/** Pone el mosaico `m` (o la lista de direcciones del automático); null lo cierra.
 *  Apunta la huella de cada casilla para encontrarlas tras reiniciar herdr. */
function setMosaic(m) {
  run("layout.set", { layout: withMosaic(layout(), m) });
  if (m != null && shared(PARKED)) setShared(PARKED, null);
  const slots = m == null ? null : Array.isArray(m) ? m : m.slots;
  if (slots) setShared(LAST_MOSAIC, { slots: [...slots], who: fingerprints(slots, hSpaces(), hPanes()) });
}

const LAST_MOSAIC = "termlink-protocol.mosaico";

// Ir a una terminal que el mosaico no enseña (desde la barra lateral, el
// monitor, IR, ATENDER, la línea de comando) lo quita, pero no lo pierde: queda
// guardado aquí, con la huella de cada casilla, y MOSAICO lo devuelve igual.
// Cerrarlo con MOSAICO, o abrir otro, lo olvida.
const PARKED = "termlink-protocol.mosaico-guardado";

/** ¿Hay un mosaico guardado esperando a volver? */
export const mosaicParked = () => !mosaicOpen() && Boolean(shared(PARKED)?.slots?.length);

function stashMosaic() {
  const m = mosaicState(layout());
  if (m) setShared(PARKED, { ...m, who: fingerprints(m.slots, hSpaces(), hPanes()) });
}

/** Quita el mosaico guardándolo. */
function parkMosaic() {
  if (!mosaicOpen()) return;
  stashMosaic();
  setMosaic(null);
}

/** El mosaico abierto o, si no, el guardado (con sus terminales de ahora). */
export function currentOrParked() {
  return mosaicState(layout()) ?? unparkMosaic(shared(PARKED), hSpaces(), hPanes());
}

/** Pone `address` en la casilla `i` del mosaico abierto o del guardado (que
 *  vuelve), y le da el teclado. Desde la barra lateral (rol "casilla"). */
export function placeInMosaic(i, address) {
  if (demoOn()) return demoNotice();
  const m = currentOrParked();
  if (!m || !address) return;
  setMosaic(placeInSlot(m, i, address));
  run("pane.focus", { terminal: address });
}

/** Elegir en qué casilla del mosaico va `terminal`: emergente junto al puntero. */
export function openSlotPicker(terminal) {
  if (demoOn() || !terminal) return;
  openOverlay({ mod: "termlink-protocol", kind: "popup", width: 420, height: 250, props: { role: "casilla", terminal } });
}

/** Al arrancar con el mosaico abierto: una distribución busca sus terminales por
 *  la huella; el automático se rehace con quien esté fijado o en curso. Si no
 *  queda nada que enseñar, se cierra. Las terminales tardan un poco en
 *  aparecer al arrancar: se esperan hasta unos 6 s. */
function restoreMosaicOnBoot(cx, tries) {
  const m = mosaicState(layout());
  if (m && !hPanes().some((p) => p.terminal) && tries < 20) return cx.timer.after(300, (cx) => restoreMosaicOnBoot(cx, tries + 1));
  settled = true;
  if (!m) return;
  if (m.auto) {
    const { list } = mosaicAgents(agents());
    return setMosaic(list.length ? list.map((a) => a.address) : null);
  }
  setMosaic(restoreMosaic(m, shared(LAST_MOSAIC), hSpaces(), hPanes()));
}

let settled = false;
/** ¿Ya buscó el mosaico sus terminales tras arrancar? Hasta entonces una casilla
 *  sin terminal no se quita sola (tile.js): al arrancar, las terminales tardan
 *  en aparecer y el mosaico se vaciaría antes de poder recuperarlo. */
export const mosaicSettled = () => settled || checking();

const demoNotice = () => notify({ title: "El mosaico enseña terminales reales", body: "Clic aquí para salir del modo demo y usarlo.", level: "info", timeout: 4000, action: { name: "termlink-protocol.demo" } });

/** Abre el mosaico con las fijadas y las que están en curso, o lo cierra. */
export function toggleMosaic() {
  if (mosaicOpen()) {
    setMosaic(null);
    if (shared(PARKED)) setShared(PARKED, null);
    return;
  }
  const back = !demoOn() && shared(PARKED) ? unparkMosaic(shared(PARKED), hSpaces(), hPanes()) : null;
  if (back) return setMosaic(back);
  if (shared(PARKED)) setShared(PARKED, null);
  openMosaic();
}

/** Vuelve a mirar quién está en curso (las casillas se fijan al abrir, para que
 *  no salten de sitio cada vez que un agente cambia de estado). */
export function openMosaic() {
  if (demoOn()) return demoNotice();
  const { list, extra } = mosaicAgents(agents());
  if (!list.length) {
    notify({ title: "Nada que enseñar en el mosaico", body: "No hay agentes fijados ni en curso.", level: "info", timeout: 3000 });
    return;
  }
  setMosaic(list.map((a) => a.address));
  if (extra) notify({ title: `El mosaico enseña ${list.length}`, body: `${extra} más no caben: fija las que quieras ver siempre.`, level: "info", timeout: 3500 });
}

/** Quita una terminal del mosaico: el automático se rehace, una distribución
 *  deja el hueco. Sin ninguna terminal, lo cierra. */
export function dropFromMosaic(address) {
  const m = mosaicState(layout());
  if (m) setMosaic(dropSlot(m, address));
}

/** Pone una terminal en la casilla `i` (desde un hueco). */
export function assignSlot(i, address) {
  const m = mosaicState(layout());
  if (m) setMosaic(setSlot(m, i, address));
}

// ---- DISTRIBUCIONES y ESCENAS (formas.js): formas fijas, como las de Windows

export const SCENES = "termlink-protocol.escenas";
export const scenes = () => shared(SCENES) ?? [];

/** Abre la forma `id`, con la terminal que tienes delante en la casilla `zone`
 *  (como al soltar una ventana en una zona de Windows); el resto, huecos. */
export function openShape(id, zone = 0) {
  if (demoOn()) return demoNotice();
  const s = SHAPES.find((x) => x.id === id);
  if (s) setMosaic(withShape(s, zone, focused()?.terminal ?? null));
}

/** Abre una escena guardada. Cada casilla busca su terminal por la huella (las
 *  direcciones cambian al reiniciar); si no queda ninguna parecida, hueco. */
export function openScene(name) {
  if (demoOn()) return demoNotice();
  const sc = scenes().find((s) => s.name === name);
  if (sc) setMosaic({ cols: sc.cols.map((c) => ({ ...c })), slots: matchScene(sc, hSpaces(), hPanes()) });
}

/** Guarda el mosaico abierto como escena `name`. */
export function saveCurrentScene(name) {
  const m = mosaicState(layout());
  if (!m || !String(name ?? "").trim()) return;
  setShared(SCENES, saveScene(scenes(), name, m, fingerprints(m.slots, hSpaces(), hPanes())));
  notify({ title: `Escena «${String(name).trim()}» guardada`, body: "La abres desde DISTRIBUCIÓN.", level: "info", timeout: 2500 });
}

export function deleteScene(name) {
  setShared(SCENES, scenes().filter((s) => s.name !== name));
}

/** El menú DISTRIBUCIÓN: junto al puntero desde la cabecera, centrado desde una tecla. */
export function openShapesMenu(kind = "popup") {
  const n = scenes().length;
  openOverlay({ mod: "termlink-protocol", kind, width: 470, height: Math.min(560, 300 + (n + 1) * 24), props: { role: "formas" } });
}

/** Cierra el mosaico y va al panel de esa terminal. */
export function goFromMosaic(address) {
  parkMosaic();
  run("agent.focus", { terminal: address });
}

/** ◄ (-1) / ► (1): la anterior o siguiente en el monitor; cerrado, lo abre. */
export function stepMonitor(dir) {
  const addr = monitorAddr();
  const next = addr ? stepAddr(monitorable(ronda(agents()), addr), addr, dir) : openTarget(agents());
  if (next) showMonitor(next);
}

/** IR: al panel de la terminal del monitor, y lo cierra. */
export function goToMonitored() {
  const addr = monitorAddr();
  if (!addr) return;
  showMonitor(null);
  run("agent.focus", { terminal: addr });
}

/** ATENDER: al agente que te espera (bloqueado, o terminado sin mirar). Con el
 *  mosaico abierto y la terminal en él, se queda en su casilla; si no, cierra el
 *  monitor o el mosaico que la taparían y va a su panel. */
export function atender() {
  const list = agents();
  const target = atenderTarget(list, focused()?.terminal ?? null);
  if (!target) {
    const n = esperando(list).length;
    notify({ title: n ? "Solo te espera esta" : "Nadie te espera", body: n ? "No hay otro agente bloqueado ni terminado sin mirar." : "Ningún agente está bloqueado ni ha terminado sin que lo mires.", level: "info", timeout: 2500 });
    return;
  }
  goToAgent(target);
}

/** Al panel del agente `target`: en su casilla si el mosaico lo tiene; si no,
 *  quitando el mosaico o el monitor que lo taparían. */
export function goToAgent(target) {
  if (demoOn() || !target) return;
  if ((mosaicState(layout())?.slots ?? []).includes(target)) return run("pane.focus", { terminal: target });
  parkMosaic();
  if (monitorAddr() === target) showMonitor(null);
  run("agent.focus", { terminal: target });
}

/** Teclas del layout (keys.json, sección layout:termlink-protocol → "termlink-protocol.<orden>"). */
export function monitorCommand(cmd) {
  // En la demo las terminales son de ejemplo: el monitor y fijar irían a
  // direcciones que no existen. Solo responden la propia demo y el aviso del mosaico.
  if (demoOn() && !["demo", "mosaico", "distribucion", "ayuda", "comando"].includes(cmd)) return;
  if (cmd === "monitor") showMonitor(toggleTarget(agents(), monitorAddr()));
  else if (cmd === "prev") stepMonitor(-1);
  else if (cmd === "next") stepMonitor(1);
  else if (cmd === "ir") goToMonitored();
  else if (cmd === "demo") toggleDemo();
  else if (cmd === "mosaico") toggleMosaic();
  else if (cmd === "atender") atender();
  else if (cmd === "colocar") openPlaceMenu(focused()?.pane, "dialog");
  else if (cmd === "ayuda") openOverlay({ mod: "termlink-protocol", kind: "dialog", width: 640, height: 800, props: { role: "ayuda" } });
  else if (cmd === "distribucion") openShapesMenu("dialog");
  else if (cmd === "comando") openPrompt();
  else if (cmd === "ajustes") run("app.settings", { section: "look" });
  else if (cmd === "fijar") {
    const target = pinTarget(agents(), focused());
    if (target) pin(target);
    else notify({ title: "Solo se fijan agentes", body: "Esta terminal no tiene un agente: herdr no la puede fijar.", level: "info", timeout: 3000 });
  }
}

// ---- LÍNEA DE COMANDO que se escribe (cmd.js; la búsqueda, en prompt.js)

let promptInput = null; // el InputState de la línea de comando; lo deja cmd.js

export const setPromptInput = (state) => { promptInput = state; };

/** El teclado a la línea de comando: su evento focus la abre (cmd.js). */
export function openPrompt() {
  promptInput?.focus();
}

/** Opciones para lo escrito, con los proyectos, terminales y escenas de ahora
 *  y lo que espera respuesta (`asks`, de cmd.js). */
export function promptChoices(text, asks = []) {
  return choices(text, { targets: targets(wSpaces(), wPanes(), paneEntry), scenes: scenes().map((s) => s.name), asks });
}

/** Ejecuta una opción de promptChoices: una orden, una escena o ir a algo. */
export function runPromptChoice(r) {
  if (!r) return;
  if (r.cmd) return monitorCommand(r.cmd);
  if (r.scene) return openScene(r.scene);
  if (r.go) goToTarget(r.go);
}

/** A un proyecto, o al panel de una terminal: en su casilla si el mosaico la
 *  tiene; si no, quitando el mosaico o el monitor que la taparían. */
export function goToTarget(t) {
  if (demoOn()) return;
  if (t.kind === "space") return run("space.select", { id: t.space });
  if (t.terminal && (mosaicState(layout())?.slots ?? []).includes(t.terminal)) return run("pane.focus", { terminal: t.terminal });
  parkMosaic();
  if (t.terminal && monitorAddr() === t.terminal) showMonitor(null);
  run("tab.select", { id: t.tab });
  run("pane.focus", { pane: t.pane });
}

// ---- [+] de la cabecera de panel: menú para colocar otra terminal (placemenu.js)

/** Lo que queda por hacer al colocar (place.js:placingStep): lo lleva la
 *  cabecera del panel `from`, que sigue ahí cuando la emergente ya se cerró. */
export const PLACING = "termlink-protocol.colocar";

/** Abre el menú [+] para el panel `pane`: junto al puntero desde el botón,
 *  centrado desde una tecla (el puntero puede estar en cualquier sitio). */
export function openPlaceMenu(pane, kind = "popup") {
  if (!pane) return;
  const n = (shared("termlink-protocol.agentes")?.[""] ?? []).filter((a) => a.installed).length || 3;
  openOverlay({ mod: "termlink-protocol", kind, width: 360, height: Math.min(480, 64 + (3 + n) * 24), props: { role: "colocar", pane } });
}

const waiting = new Set(); // paneles de origen con un redibujo ya pedido

/** Da el siguiente paso de colocar cuando herdr ya aplicó el anterior. Se
 *  apunta el paso antes de lanzar sus órdenes, para no lanzarlas dos veces. */
export function finishPlacing(from, cx) {
  const p = shared(PLACING);
  if (!p || p.from !== from || checking()) return;
  const step = placingStep(p, hPanes(), Date.now());
  if (step.next === undefined) {
    // Sin cambios que redibujen, el plazo vencería sin que nadie lo mire:
    // un redibujo por segundo mientras espera (uno por panel).
    if (!waiting.has(from)) { waiting.add(from); cx.timer.after(1000, (cx) => { waiting.delete(from); cx.notify(); }); }
    return;
  }
  setShared(PLACING, step.next);
  cx.timer.after(0, () => { for (const [name, args] of step.run) run(name, args); });
  if (step.lost) notify({ title: "No pude ponerla al lado", body: "La terminal está en una pestaña nueva de este proyecto.", level: "warning", timeout: 5000 });
}

/** "Texto (Tecla)" con la tecla que tenga `action` en keys.json; sin tecla, solo el texto. */
export function tip(text, action) {
  const k = checking() ? null : keyFor(keys(), action);
  return k ? `${text} (${k})` : text;
}

/** Fija o suelta una terminal ({terminal, pinned} o null para nada). */
export function pin(target) {
  if (target) run("terminal.pin", target);
}
