// Tráfico de la línea de comando: lo que dice de verdad cada agente (el mensaje
// que reporta a herdr), los mensajes que llegan de fuera (mensajes.js, con su
// propio reloj) y entre medias el ruido de la máquina: buscar canales, recibir
// paquetes, sondeos, barras, mezclado con datos reales (proyectos, terminales,
// agentes). Lógica pura, sin imports de herdr, para probarla con node --test
// (mods/termlink-protocol/test/chatter.test.mjs). cmd.js la escribe letra a letra.
//
// Una línea: { text, tone: "fg" | "mid" | "dim" | "blocked", hold (ms a la
// vista tras escribirse), trail? (caracteres basura tras el cursor),
// frames? + every? (escrita, la línea se sustituye por cada fotograma cada
// `every` ms: barras de progreso, barridos, volcados; el último se queda),
// endTone? (tono del último fotograma, para que un fallo no se vea venir),
// haunt? (mientras se lee, el texto tiembla: solo los mensajes misteriosos),
// remote? (llega de lejos: con tormenta o carga, llega roto),
// ask? (pide respuesta: el id de su hilo; un clic abre `responder`),
// address? + real? (lo que dice un agente o un aviso: va antes que el ruido) }.

import { rng, int, pick, two, hex4, mhz, short, line, step, last, meter, bar, since, working, coined, cap } from "./lineas.js";
import { incoming, message, messageChance, finish, loadMessages, archive, answer, asks, askReplay } from "./mensajes.js";

export { rng, since, answer, asks, askReplay };
export { SCRIPT } from "./lengua.js";
export { SERIALS } from "./mensajes.js";

const STATE = { working: "TRABAJANDO", blocked: "BLOQUEADO", done: "HECHO", idle: "EN REPOSO" };

// ---- ruido de la máquina: cada secuencia cuenta algo con principio y final

function scan(r) {
  const out = [step(r, "BUSCANDO CANALES…")];
  const tried = new Set();
  for (let i = int(r, 0, 2); i > 0; i--) {
    const ch = int(r, 1, 16);
    tried.add(ch);
    out.push(step(r, `CH ${two(ch)} · SIN PORTADORA`));
  }
  let ch = int(r, 1, 16);
  while (tried.has(ch)) ch = (ch % 16) + 1;
  const f = mhz(r);
  if (r() < 0.2) {
    out.push(step(r, `CH ${two(ch)} · PORTADORA DÉBIL · ${f} MHz`, "mid"));
    out.push(last(r, `CH ${two(ch)} · SEÑAL PERDIDA`, "dim"));
    return out;
  }
  out.push(step(r, `CH ${two(ch)} · PORTADORA DETECTADA · ${f} MHz`, "mid"));
  out.push(last(r, `CANAL ${two(ch)} ABIERTO · ${pick(r, [1200, 2400, 4800, 9600])} BAUDIOS`, "fg"));
  return out;
}

function packet(r, _snap, st) {
  st.seq = (st.seq ?? 0) + int(r, 1, 7);
  const n = String(st.seq % 10000).padStart(4, "0");
  const ok = last(r, `RX PAQUETE #${n} · ${pick(r, [64, 128, 256, 512, 1024])} B · CRC 0x${hex4(r)} OK`);
  if (r() < 0.25) return [step(r, "CRC ERRÓNEO EN PAQUETE ENTRANTE", "mid"), step(r, "REENVÍO SOLICITADO…"), ok];
  return [ok];
}

function ping(r, snap) {
  const a = pick(r, snap.agents);
  const tail = a.mins != null && a.status !== "idle" ? ` ${a.mins} MIN` : "";
  return [
    step(r, `SONDEO ${a.address} · ${short(a.label)}…`),
    last(r, `ACK ${a.address} · ${int(r, 8, 140)} ms · ${STATE[a.status] ?? "SIN ESTADO"}${tail}`),
  ];
}

function census(r, snap) {
  const busy = snap.agents.filter((a) => a.status === "working").length;
  return [last(r, `INVENTARIO · ${snap.spaces.length} PROYECTOS · ${snap.agents.length} AGENTES · ${busy} TRABAJANDO`)];
}

function weak(r) {
  return [
    step(r, `SEÑAL DÉBIL ${meter(int(r, 0, 1))} · REINTENTANDO…`),
    last(r, `SEÑAL ${meter(int(r, 3, 4))} · ENLACE RECUPERADO`),
  ];
}

// ---- secuencias con datos reales que sirven: quién espera, qué subprocesos
// corren, cuánta carga hay. Las de un agente llevan `address`: un clic en la
// línea lleva a su panel.

/** Un bloqueo que se alarga (5 min o más): no vaya a quedarse olvidado. */
function persistent(r, snap) {
  const a = pick(r, snap.agents.filter(longWait));
  return [{ ...last(r, `SEÑAL PERSISTENTE ▸ ${a.label} · ${a.mins} MIN ESPERANDO RESPUESTA`, "blocked"), address: a.address }];
}
const longWait = (a) => a.status === "blocked" && (a.mins ?? 0) >= 5;

/** Las tareas en segundo plano de un agente (subagentes), como herdr las ve. */
function subprocess(r, snap) {
  const t = pick(r, snap.subtasks);
  const id = String(t.id).slice(0, 4).toUpperCase();
  return [
    { ...step(r, `SUBPROCESO ${id} ▸ ${short(t.label)}…`), address: t.address },
    { ...last(r, `«${short(t.title, 48)}» · ${STATE[t.state] ?? "EN CURSO"}`, "fg"), address: t.address },
  ];
}

/** La carga de la red: muchos trabajando, o todos quietos. */
function load(r, snap) {
  const busy = working(snap);
  if (busy >= 3) return [last(r, `TRÁFICO ALTO · ${busy} ENLACES ACTIVOS · PRIORIDAD ${pick(r, ["NORMAL", "ALTA"])}`, "fg")];
  return [last(r, `CANALES EN CALMA · ${snap.agents.length} NODOS A LA ESPERA`, "dim")];
}

// ---- secuencias animadas: la línea sigue viva después de escribirse

/** Barra que avanza a trompicones (tirones, atascos) y acaba bien o falla. */
function progress(r, snap) {
  const what = pick(r, [
    `SINCRONIZANDO BANCO ${int(r, 1, 9)}`,
    "DESCARGANDO TABLA DE RUTAS",
    "COMPILANDO ÍNDICE",
    snap.spaces.length ? `REPLICANDO ${pick(r, snap.spaces).toUpperCase()}` : "REPLICANDO ARCHIVO",
    "VERIFICANDO SUMAS",
  ]);
  const fail = r() < 0.12;
  const stop = fail ? int(r, 30, 85) : 100;
  const frames = [];
  for (let pct = 0; pct < stop;) {
    frames.push(`${what} ${bar(pct)} ${pct}%`);
    if (r() < 0.15) frames.push(`${what} ${bar(pct)} ${pct}%`); // atasco
    pct = Math.min(stop, pct + int(r, 2, 17));
  }
  frames.push(fail ? `${what} ${bar(stop)} ${stop}% · FALLO` : `${what} ${bar(100)} 100% OK`);
  return [{ ...line(what, "mid", int(r, 2600, 4000)), frames, every: int(r, 70, 200), ...(fail ? { endTone: "blocked" } : {}) }];
}

/** Barrido de frecuencias: los MHz corren con el medidor bailando hasta engancharse. */
function sweep(r) {
  const target = int(r, 1000, 1599) / 10;
  let f = int(r, 880, 1000) / 10;
  const frames = [];
  while (f < target) {
    frames.push(`BARRIDO · ${f.toFixed(1)} MHz ${meter(int(r, 0, 2))}`);
    f = Math.min(target, f + int(r, 8, 45) / 10);
  }
  while (frames.length < 8) frames.unshift(frames[0] ?? `BARRIDO · ${target.toFixed(1)} MHz ${meter(0)}`);
  frames.push(`BARRIDO · ${target.toFixed(1)} MHz ${meter(int(r, 3, 4))} · ENGANCHADO`);
  return [{ ...line("BARRIDO DE FRECUENCIAS", "mid", int(r, 2600, 4000)), frames, every: int(r, 40, 80) }];
}

/** Volcado hexadecimal: direcciones y bytes que pasan a toda velocidad. */
function dump(r) {
  let addr = int(r, 0, 0xfff) * 16;
  const frames = [];
  const n = int(r, 10, 22);
  for (let i = 0; i < n; i++, addr += 16) {
    const bytes = Array.from({ length: 8 }, () => int(r, 0, 255).toString(16).toUpperCase().padStart(2, "0")).join(" ");
    frames.push(`0x${addr.toString(16).toUpperCase().padStart(4, "0")}  ${bytes}`);
  }
  frames.push(`VOLCADO COMPLETO · ${n * 16} B · SIN ERRORES`);
  return [{ ...line("VOLCANDO MEMORIA…", "dim", int(r, 2400, 3600)), frames, every: int(r, 35, 70) }];
}

function diag(r) {
  return [last(r, `AUTODIAGNÓSTICO · MEMORIA ${pick(r, [32, 64, 128])}K OK · BÚFER ${int(r, 1, 15)}/16`, "dim")];
}

function relay(r, snap) {
  const s = pick(r, snap.spaces);
  return [step(r, `RETRANSMITIENDO A ${s.toUpperCase()} · ${int(r, 1, 5)} SALTOS…`), last(r, `ENTREGADO A ${s.toUpperCase()}`)];
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];
const NAMES = 1000; // nombres descubiertos que se recuerdan para no repetirlos

/** Escaneo y hallazgo con nombre inventado (o un sistema con el de un proyecto),
 *  numerado en el archivo (st.found solo sube). */
function discovery(r, snap, st) {
  const kind = pick(r, ["SISTEMA", "PLANETA", "LUNA", "FLORA", "FAUNA", "MINERAL"]);
  const coin = () => kind === "SISTEMA" && snap.spaces.length && r() < 0.4
    ? `${short(pick(r, snap.spaces).toUpperCase(), 16)}-${int(r, 2, 99)}`
    : kind === "PLANETA" || kind === "LUNA" ? `${cap(coined(r, 2, 3))} ${pick(r, ROMAN)}`
    : cap(coined(r, 2, 4));
  // Lo ya descubierto tiene dueño: nunca dos veces el mismo nombre.
  const names = (st.names ??= []);
  let name = coin();
  for (let i = 0; i < 20 && names.includes(name); i++) name = coin();
  if (names.includes(name)) name = `${name}-${(st.found ?? 0) + 1}`;
  names.push(name);
  if (names.length > NAMES) names.splice(0, names.length - NAMES);
  const frames = [];
  for (let pct = 0; pct < 100; pct = Math.min(100, pct + int(r, 8, 25))) frames.push(`ESCÁNER ${bar(pct)} ${pct}%`);
  frames.push(`ESCÁNER ${bar(100)} 100% OK`);
  st.found = (st.found ?? 0) + 1;
  // Lo que pagan por registrarlo va al saldo: con él se compra en los canales.
  const pay = int(r, 2, 30) * 5;
  st.credits = (st.credits ?? 0) + pay;
  return [
    { ...line("ESCÁNER", "mid", int(r, 1400, 2000)), frames, every: int(r, 100, 180) },
    last(r, `NUEVO DESCUBRIMIENTO · ${kind} «${name}»`, "fg"),
    last(r, `REGISTRADO EN EL ARCHIVO · Nº ${String(st.found).padStart(4, "0")} · +${pay} CRÉDITOS`, "dim"),
  ];
}

// Peso de cada secuencia de ruido (número, o función del momento), cuándo
// puede salir (snap, st, now) y, alguna, cuánto espera antes de repetirse
// (solo con reloj). Los mensajes de fuera no están aquí: van por mensajes.js.
const KINDS = [
  [persistent, 4, (s) => s.agents.some(longWait)],
  [subprocess, 3, (s) => (s.subtasks ?? []).length > 0],
  [load, 1, (s) => s.agents.length > 0 && (working(s) >= 3 || working(s) === 0)],
  [scan, 4, () => true],
  [packet, 5, () => true],
  [ping, 3, (s) => s.agents.length > 0],
  [census, 1, () => true],
  [weak, 2, () => true],
  [diag, 1, () => true],
  [progress, 4, () => true],
  [sweep, 3, () => true],
  [dump, 3, () => true],
  [relay, 2, (s) => s.spaces.length > 0],
  [discovery, 3, () => true, 90 * 60e3],
];

function choose(snap, r, st, now, kinds) {
  const cooled = ([gen, , , wait]) => !wait || now == null || st.cool?.[gen.name] == null || now - st.cool[gen.name] >= wait;
  const ok = kinds.filter((k) => k[2](snap, st, now) && cooled(k)).map(([gen, w, , wait]) => [gen, typeof w === "function" ? w(snap) : w, wait]);
  let x = r() * ok.reduce((n, [, w]) => n + w, 0);
  let pickd = ok[0];
  for (const k of ok) if ((x -= k[1]) < 0) { pickd = k; break; }
  if (pickd[2] && now != null) (st.cool ??= {})[pickd[0].name] = now;
  return pickd[0];
}

/** Una ráfaga. Con reloj (snap.now), primero lo que llega de fuera si toca
 *  (mensajes.js:incoming: lo que estaba en camino, el tiempo, un hilo que
 *  sigue o un mensaje nuevo); sin reloj, un mensaje suelto de vez en cuando.
 *  Si no, ruido: una secuencia y, a veces, otra detrás si cabe en 6 líneas
 *  (más a menudo con muchos agentes trabajando). Un mensaje va siempre solo y
 *  sus líneas llevan `msg`: no se pierden si algo real las interrumpe.
 *  snap: { spaces: [nombre], agents: [{ address, label, status, mins, up }],
 *  subtasks?: [{ address, label, id, title, state }], hour?, minute?, now? };
 *  st: lo que recuerdan las transmisiones (loadState). Sobrevive a reinicios. */
export function burst(snap, r, st) {
  const now = typeof snap.now === "number" ? snap.now : null;
  const msg = now != null ? incoming(r, snap, st, now) : r() < messageChance(snap) ? message(r, snap, st, null) : null;
  const out = msg ? msg.map((l) => ({ ...l, msg: true })) : compose(snap, r, st, now);
  return finish(out, snap, st, r, now);
}

function compose(snap, r, st, now) {
  const first = choose(snap, r, st, now, KINDS);
  const out = first(r, snap, st, now);
  if (r() < 0.3 + 0.1 * Math.min(3, working(snap))) {
    // Sobre una copia: si no cabe, no ha pasado (ni hallazgo ni enfriamiento).
    const next = JSON.parse(JSON.stringify(st));
    const more = choose(snap, r, next, now, KINDS)(r, snap, next, now);
    if (out.length + more.length <= 6) {
      out.push(...more);
      for (const k of Object.keys(st)) delete st[k];
      Object.assign(st, next);
    }
  }
  return out;
}

/** Lo que hay en el archivo de a bordo (la orden `archivo`): nave, créditos,
 *  léxico, preguntas abiertas, hilos, bodega, viajeros… (mensajes.js:archive). */
export const archiveLines = archive;

const isObj = (x) => Boolean(x) && typeof x === "object" && !Array.isArray(x);

/** El estado de burst a partir de lo guardado (shared de herdr), aunque venga
 *  roto o de una versión anterior: lo que no se entiende se descarta. Los
 *  paquetes saltan de 5 a 60 números, el tráfico que pasó con la ventana
 *  cerrada; sin nada guardado, el primero es al azar. */
export function loadState(saved, r) {
  const s = isObj(saved) ? saved : {};
  const seq = Number.isInteger(s.seq) && s.seq >= 0 ? s.seq : null;
  return { seq: seq == null ? Math.floor(r() * 4000) : seq + int(r, 5, 60), ...loadMessages(s, r) };
}

/** Lo que se guarda del estado de burst: datos simples, listos para shared. */
export function memoryOf(st) {
  return JSON.parse(JSON.stringify(st));
}

/** Si hay que guardar ya: setShared repinta todos los roles, así que no por cada
 *  paquete. Sí cuando cambia algo que se recuerda (palabra, hallazgo, hilo,
 *  nota, respuesta, mensaje recibido) o cada `every` ms, para que el número siga. */
export function shouldSave(prev, now, lastAt, at, every = 5 * 60e3) {
  if (!prev) return true;
  const { seq: _a, ...a } = prev, { seq: _b, ...b } = now;
  return JSON.stringify(a) !== JSON.stringify(b) || (prev.seq !== now.seq && at - lastAt >= every);
}

/** Una sola línea: sin saltos ni espacios de más, y 160 caracteres como mucho. */
function oneLine(s) {
  const t = String(s ?? "").replace(/\s+/g, " ").trim();
  return t.length > 160 ? t.slice(0, 159) + "…" : t;
}

const BUSY = (a) => (a.state === "working" || a.state === "blocked" ? 1 : 0);

/** Lo último que dijo cada agente: primero los que trabajan o esperan, y en cada
 *  grupo del más reciente al más viejo. `reports`:
 *  [{ address, msg, state, at }] (report.msg y status_ms de herdr);
 *  `labelOf(address)`: "proyecto · tarea", o null si no es un agente. */
export function latestActivity(reports, labelOf) {
  return reports
    .map((r) => ({ address: r.address, msg: oneLine(r.msg), state: r.state ?? null, at: r.at ?? 0, label: labelOf(r.address) }))
    .filter((a) => a.msg && a.label)
    .sort((a, b) => BUSY(b) - BUSY(a) || b.at - a.at);
}

export const ACTIVITY_GAP = 20000; // entre dos mensajes de agentes, como mínimo
export const AGENT_GAP = 45000;    // entre dos del mismo agente, como mínimo

/** El mensaje de agente que toca enseñar ya, o null. Los agentes cambian de
 *  mensaje con cada paso, y enseñarlos todos taparía las transmisiones: uno cada
 *  ACTIVITY_GAP como mucho, y cada agente cada AGENT_GAP; lo que dijo entre
 *  medias se lo salta y sale lo último. `list`: latestActivity (el primero, el
 *  más relevante); `shown`: dirección → { msg, at } de lo último enseñado. */
export function dueActivity(list, shown, now, lastAt) {
  if (now - lastAt < ACTIVITY_GAP) return null;
  return list.find((a) => {
    const s = shown.get(a.address);
    return !s || (s.msg !== a.msg && now - s.at >= AGENT_GAP);
  }) ?? null;
}

/** La línea de lo que dice un agente: `proyecto · tarea › mensaje`, en rojo si
 *  está bloqueado, apagada si ya no trabaja. Es real (`real`): pasa por delante
 *  de las transmisiones inventadas y las corta. */
export function activityLine(a) {
  const tone = a.state === "blocked" ? "blocked" : a.state === "working" ? "fg" : "mid";
  return { ...line(`${a.label} › ${a.msg}`, tone, 5000), address: a.address, real: true, steady: true };
}

/** Lo que pasa de verdad interrumpe el ruido: terminar y bloquearse. Empezar a
 *  trabajar no, que pasa a cada rato. null si no merece aviso. */
/** Al volver a la ventana tras `awayMs` (2 min o más): lo que terminó desde
 *  que te fuiste (`before`: dirección → estado) y quién te espera ahora.
 *  `agents`: [{ address, status, label }]. Nada que contar, null. */
export function awayLine(before, agents, awayMs) {
  if (awayMs < 2 * 60e3) return null;
  const done = agents.filter((a) => a.status === "done" && before.get(a.address) !== "done");
  const waiting = agents.filter((a) => a.status === "blocked");
  if (!done.length && !waiting.length) return null;
  const parts = [`MIENTRAS NO ESTABAS (${Math.round(awayMs / 60e3)} MIN)`];
  if (done.length) parts.push(done.length === 1 ? `${done[0].label} TERMINÓ` : `${done.length} TERMINARON`);
  if (waiting.length) parts.push(waiting.length === 1 ? `${waiting[0].label} TE ESPERA` : `${waiting.length} TE ESPERAN`);
  return line(parts.join(" · "), waiting.length ? "blocked" : "fg", 9000);
}

export function eventLine(label, status) {
  if (status === "done") return line(`ENTRANTE ▸ ${label} · HECHO.`, "fg", 4000);
  if (status === "blocked") return line(`ALERTA ▸ ${label} · ESPERA RESPUESTA`, "blocked", 5000);
  return null;
}

const GLYPHS = "#$%&*+=?/\\<>@!░▒▓";

/** Las `shown` primeras letras; las `trail` últimas aún como basura (sin tocar
 *  los espacios). Escrita del todo, el texto tal cual. */
export function reveal(text, shown, trail, r) {
  if (shown >= text.length) return text;
  const cut = Math.max(0, shown - trail);
  let out = text.slice(0, cut);
  for (let i = cut; i < shown; i++) out += text[i] === " " ? " " : GLYPHS[Math.floor(r() * GLYPHS.length)];
  return out;
}

/** Espera antes de la letra siguiente: teletipo rápido e irregular, más tras la puntuación. */
export function typeDelay(ch, r) {
  return ".,:·…»".includes(ch) ? 60 + Math.floor(r() * 90) : 6 + Math.floor(r() * 35);
}

/** Silencio entre ráfagas, con la línea en reposo; una de cada cuatro, ninguno.
 *  Con `busy` agentes trabajando cambia el ritmo: 3 o más, tráfico denso
 *  (silencios cortos y más seguidas); ninguno, la red descansa (largos). */
export function pauseAfter(r, busy = 1) {
  if (busy >= 3) return r() < 0.4 ? 0 : 800 + Math.floor(r() * 2201);
  if (busy === 0) return r() < 0.1 ? 0 : 3000 + Math.floor(r() * 6001);
  return r() < 0.25 ? 0 : 1500 + Math.floor(r() * 4501);
}

/** Terminales que aparecen y desaparecen (`prev`, `now`: dirección → proyecto):
 *  NUEVO NODO … ENLAZADO y NODO … DESCONECTADO, 3 como mucho. */
export function nodeLines(prev, now) {
  const out = [];
  for (const [a, sp] of now) if (!prev.has(a)) out.push({ ...line(`NUEVO NODO ${a} EN ${String(sp).toUpperCase()} · ENLAZADO`, "mid", 3000), real: true });
  for (const [a] of prev) if (!now.has(a)) out.push({ ...line(`NODO ${a} DESCONECTADO`, "dim", 3000), real: true });
  return out.slice(0, 3);
}

/** El historial que sale al pasar el ratón por «>»: las últimas cosas reales, la más
 *  nueva arriba. `history`: [{ at (ms), text }]. Vacío, null. */
export function historyText(history) {
  if (!history.length) return null;
  const hhmm = (ms) => { const d = new Date(ms); return `${two(d.getHours())}:${two(d.getMinutes())}`; };
  return ["ÚLTIMOS MENSAJES", ...history.slice(0, 6).map((h) => `${hhmm(h.at)}  ${h.text}`)].join("\n");
}

/** Un fallo de señal: de 1 a 3 letras (no espacios) cambiadas por basura. */
export function glitch(text, r) {
  const spots = [...text].map((ch, i) => (ch === " " ? -1 : i)).filter((i) => i >= 0);
  if (!spots.length) return text;
  const out = [...text];
  for (let k = int(r, 1, Math.min(3, spots.length)); k > 0; k--) {
    const i = spots.splice(Math.floor(r() * spots.length), 1)[0];
    out[i] = GLYPHS[Math.floor(r() * GLYPHS.length)];
  }
  return out.join("");
}

const STREAM = "....$#{}[]<>%!*'\";:|/";

/** Fotogramas del flujo de la barra lateral: cada uno, el anterior corrido un
 *  paso a la izquierda con hasta 2 caracteres mutados. Con la misma semilla
 *  salen iguales, para que redibujar no reinicie la animación. */
export function noiseFrames(len, r) {
  let cur = Array.from({ length: len }, () => STREAM[Math.floor(r() * STREAM.length)]);
  const out = [cur.join("")];
  for (let i = 1; i < len; i++) {
    cur = [...cur.slice(1), cur[0]];
    for (let k = int(r, 0, 2); k > 0; k--) cur[Math.floor(r() * len)] = STREAM[Math.floor(r() * STREAM.length)];
    out.push(cur.join(""));
  }
  return out;
}