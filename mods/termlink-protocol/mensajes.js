// Los mensajes que llegan de fuera, aparte del ruido de la máquina (chatter.js).
// No llegan cada pocos segundos: tienen su propio reloj (a veces dos seguidos,
// a veces nada en una hora, más de madrugada), y lo que llegó con la ventana
// cerrada espera en el búfer. Unos son sueltos (misterio, notas de viajeros,
// boletines, lengua ajena, conversaciones captadas, emisiones por entregas) y
// otros son hilos que siguen horas o días después (balizas, expediciones,
// comerciantes, una estación de números con clave, una señal en bucle que se
// descifra poco a poco). Algunos piden respuesta: se contesta con la orden
// `responder` de la línea de comando, hay plazo, y lo que digas cambia cómo
// sigue. El mundo (puerto, lugares, gremios) y la lengua salen de una semilla
// por instalación: los nombres se repiten y encajan entre sí.
// Lógica pura (test/mensajes.test.mjs). Todo inventado: ni nombres ni frases
// de juegos u otras obras.

import { rng, int, pick, two, hex4, mhz, short, weighted, line, step, last, meter, MIN, HOUR, since, span, hhmm, stamp, night, working, coined, cap } from "./lineas.js";
import { tongue, sentence, frames as spoken, teach, lesson, keyOf, wordOf, meaning, hasConcept, ROOTS } from "./lengua.js";

// ---- el mundo de una semilla: los mismos nombres siempre

const PLACE_KINDS = ["ESTACIÓN", "FARO", "ASTILLERO", "MERCADO", "OBSERVATORIO", "COLONIA", "REFUGIO", "ATALAYA"];
const worlds = new Map();

/** Puerto, lugares, gremios y cinturón de una semilla. */
export function world(seed) {
  if (worlds.has(seed)) return worlds.get(seed);
  const r = rng(seed ^ 0x40c0);
  const used = new Set();
  const name = (lo, hi) => { let n; do n = coined(r, lo, hi); while (used.has(n) || n.length > 9); used.add(n); return n; };
  const kinds = PLACE_KINDS.map((k) => [r(), k]).sort((a, b) => a[0] - b[0]).map(([, k]) => k);
  const places = [`PUERTO ${name(2, 3)}`, ...kinds.slice(0, 6).map((k) => `${k} ${name(2, 3)}`)];
  const W = {
    port: places[0],
    places,
    guilds: [`GREMIO ${name(2, 2)}`, `LIGA ${name(2, 3)}`, `COMPAÑÍA ${name(2, 2)}`],
    belt: `CINTURÓN ${name(2, 3)}`,
  };
  worlds.set(seed, W);
  return W;
}

const MAX_THREADS = 5; // hilos abiertos a la vez
const MAX_ASKS = 2;    // preguntas esperando respuesta a la vez
const PENDING = 12;    // transmisiones en camino, como mucho
const BACKLOG = 4;     // mensajes que guarda el búfer mientras no miras
const LATE = 10 * MIN; // con más retraso que esto, se dice que venía del búfer

// ---- el reloj de los mensajes

/** Hasta el siguiente: a veces enseguida (racha), a veces nada en horas; si
 *  no, una espera exponencial, más corta de madrugada o con la red en calma. */
export function gap(r, snap) {
  const roll = r();
  if (roll < 0.15) return int(r, 1, 5) * MIN;
  if (roll < 0.3) return int(r, 60, 180) * MIN;
  const busy = working(snap);
  const mean = (night(snap) ? 20 : 40) * (busy === 0 ? 0.8 : busy >= 3 ? 1.25 : 1);
  return Math.round(Math.min(90, Math.max(4, -Math.log(1 - r()) * mean)) * MIN);
}

/** Lo que toque del reloj de mensajes, o null: un mensaje nuevo, el aviso del
 *  búfer al volver o el siguiente del búfer. */
function arrival(r, snap, st, now) {
  const ib = (st.inbox ??= { next: now + int(r, 2, 8) * MIN, count: 0, backlog: [] });
  if (ib.backlog.length) return deliver(r, snap, st, now, ib.backlog.shift());
  if (now < ib.next) return null;
  if (now - ib.next > 15 * MIN) {
    // Llegaron con la ventana cerrada: al búfer, y se leen uno a uno.
    const times = [];
    for (let t = ib.next; t <= now && times.length < 40; t += gap(r, snap)) times.push(t);
    const lost = Math.max(0, times.length - BACKLOG);
    ib.backlog = times.slice(-BACKLOG);
    ib.next = now + gap(r, snap);
    if (ib.backlog.length === 1) return deliver(r, snap, st, now, ib.backlog.shift());
    const n = ib.backlog.length;
    return [last(r, `${n} MENSAJES EN EL BÚFER · EL PRIMERO, ${since(now - ib.backlog[0])}${lost ? ` · ${lost} SE PERDIERON` : ""}`, "fg")];
  }
  ib.next = now + gap(r, snap);
  return deliver(r, snap, st, now, now);
}

/** Un mensaje recibido a la hora `at`: si fue hace rato, viene del búfer. */
function deliver(r, snap, st, now, at) {
  st.inbox.count += 1;
  const d = new Date(at);
  const out = message(r, { ...snap, hour: d.getHours(), minute: d.getMinutes() }, st, now);
  return now - at > LATE ? [step(r, `BÚFER · RECIBIDO ${since(now - at)}`, "mid"), ...out] : out;
}

/** Sin reloj (tests, demo): de vez en cuando, uno suelto. */
export function messageChance(snap) {
  return (night(snap) ? 0.16 : 0.07) + (snap.agents.length && !working(snap) ? 0.03 : 0);
}

// ---- contexto, hilos y preguntas

const ctxOf = (snap, st, now) => ({ snap, st, now, W: world(st.seed ?? 1), T: tongue(st.seed ?? 1) });
const open = (st, kind) => (st.threads ?? []).filter((t) => t.kind === kind).length;
const asking = (st) => (st.threads ?? []).filter((t) => t.ask).length;
const you = (st) => (st.ship ? `${st.ship}, ` : "");

/** Pregunta: queda abierta hasta `until`; entonces sigue sin respuesta. */
function ask(th, want, until, options) {
  th.ask = { want, until, ...(options ? { options } : {}) };
  th.next = until;
}

export const WANTS = {
  sino: "SÍ O NO", nombre: "UN NOMBRE", texto: "LO QUE QUIERAS", hora: "LA HORA (HH:MM)",
  cifra: "UNA CIFRA", cifras: "LAS CIFRAS", opcion: "UNA OPCIÓN", ajena: "EN SU LENGUA",
};
// Qué escribir, con un ejemplo que se pueda copiar tal cual.
const HOW = {
  sino: "«responder sí» O «responder no»", nombre: "«responder» Y UN NOMBRE", texto: "«responder» Y LO QUE QUIERAS",
  hora: "«responder» Y LA HORA (14:30)", cifra: "«responder» Y UNA CIFRA DEL 1 AL 9", cifras: "«responder» Y LAS CIFRAS",
  ajena: "«responder» Y SU PALABRA PARA SÍ O NO",
};

/** La línea que pide respuesta: qué escribir y cuánto queda. Un clic abre
 *  la línea de comando con `responder ` ya escrito. */
function askLine(r, th, now) {
  const a = th.ask;
  const how = a.want === "opcion" ? a.options.map((o) => `«responder ${o}»`).join(" O ") : HOW[a.want];
  return { ...line(`PARA RESPONDER ESCRIBE ${how} · QUEDAN ${span(a.until - now)}`, "fg", int(r, 6000, 7600)), ask: th.id };
}

function newThread(st, kind, now, from) {
  const th = { id: `${kind}-${(st.inbox?.count ?? 0)}-${Math.floor(now / 1000) % 100000}`, kind, step: 0, next: now, from, data: {}, ask: null };
  (st.threads ??= []).push(th);
  return th;
}

/** Si `out` hace una pregunta, se apunta qué se dijo y cuándo: para volver a
 *  leerla con un clic en POR RESPONDER (askReplay) o verla al responder. */
function keepAsked(th, out, now) {
  const i = out.findIndex((l) => l.ask === th.id);
  if (!th.ask || i < 0) return;
  const said = out.slice(0, i).filter((l) => !/^BÚFER · /.test(l.text)).map((l) => (l.frames ? l.frames.at(-1) : l.text));
  th.ask.at = now;
  th.ask.said = said.slice(-4);
}

/** El hilo que ya toca, o null. Su respuesta (o el silencio) va en th.data.ans. */
function dueThread(r, snap, st, now) {
  const list = (st.threads ?? []).filter((t) => t.next <= now).sort((a, b) => a.next - b.next);
  for (const th of list) {
    const late = now - th.next;
    const silent = th.ask && now >= th.ask.until;
    if (silent) { th.ask = null; st.ignored = (st.ignored ?? 0) + 1; }
    const ctx = ctxOf(snap, st, now);
    const out = THREADS[th.kind]?.beat(r, ctx, th) ?? [];
    keepAsked(th, out, now);
    delete th.data.ans;
    if (th.done || !THREADS[th.kind]) st.threads = st.threads.filter((t) => t !== th);
    if (out.length) return late > LATE ? [step(r, `BÚFER · RECIBIDO ${since(late)}`, "mid"), ...out] : out;
  }
  return null;
}

/** Lo que espera respuesta, para la línea de comando: [{ id, from, want,
 *  label, until, options }]. `options`: lo que Tab puede sugerir. Con `now`,
 *  solo lo que sigue en plazo. */
export function asks(st, now = null) {
  const T = tongue(st.seed ?? 1);
  return (st.threads ?? []).filter((t) => t.ask && (now == null || now < t.ask.until)).map((t) => {
    const a = t.ask;
    let options = a.want === "sino" ? ["sí", "no"] : a.want === "opcion" ? a.options : [];
    let glosses = null;
    if (a.want === "ajena") {
      // Sus dos palabras para sí y no, siempre: son las que salen en sus
      // mensajes. Lo que signifiquen, solo si lo sabes o lo supones.
      const keys = ["f:SÍ", "f:NO"].sort((x, y) => wordOf(T, x).localeCompare(wordOf(T, y)));
      options = keys.map((k) => wordOf(T, k).toLowerCase());
      glosses = keys.map((k) => ((st.learned ?? []).includes(k) ? `es ${meaning(k).toLowerCase()}`
        : st.guess?.[k] ? `crees que es ${meaning(st.guess[k]).toLowerCase()}` : "sin descifrar"));
    }
    // Lo que preguntaron: la última línea entre « » de lo que dijeron.
    const quote = [...(a.said ?? [])].reverse().find((s) => s.startsWith("«")) ?? null;
    return { id: t.id, from: t.from, want: a.want, label: a.want === "opcion" ? a.options.join(" O ").toUpperCase() : WANTS[a.want], until: a.until, options, ...(glosses ? { glosses } : {}), quote, at: a.at ?? null };
  });
}

/** Lo que espera respuesta, otra vez en la línea: quién y cuándo, lo que dijo
 *  y qué responder, con el plazo que queda. Para un clic en POR RESPONDER. */
export function askReplay(st, now) {
  const out = [];
  for (const t of (st.threads ?? []).filter((x) => x.ask && now < x.ask.until)) {
    const a = t.ask;
    out.push(line(`PENDIENTE · ${t.from}${a.at != null ? ` · ${since(now - a.at)}` : ""}`, "mid", 1800));
    for (const s of a.said ?? []) out.push(line(s, s.startsWith("«") ? "fg" : "dim", s.startsWith("«") ? 4200 : 1800));
    out.push(askLine(() => 0.5, t, now));
  }
  return out.length ? out : [line("NADIE ESPERA RESPUESTA", "dim", 3000)];
}

const clean = (s) => String(s ?? "").normalize("NFC").replace(/[«»"\s]+/g, " ").trim().toUpperCase();
const plain = (s) => clean(s).normalize("NFD").replace(/\p{M}/gu, "");

/** Lo escrito, si vale para lo que piden; null si no. */
export function parseAnswer(want, text, options = []) {
  const t = clean(text), p = plain(text);
  if (!t) return null;
  if (want === "sino") return p === "SI" || p === "S" ? "SÍ" : p === "NO" || p === "N" ? "NO" : null;
  if (want === "cifra") return /^[1-9]$/.test(p) ? p : null;
  if (want === "cifras") { const d = p.replace(/[\s·.-]/g, ""); return /^\d{3,12}$/.test(d) ? d : null; }
  if (want === "hora") { const m = p.match(/^(\d{1,2})\s*[:.H ]\s*(\d{2})$/); return m && +m[1] < 24 && +m[2] < 60 ? `${two(+m[1])}:${m[2]}` : null; }
  if (want === "opcion") return options.find((o) => plain(o) === p)?.toUpperCase() ?? null;
  if (want === "ajena") return /^[A-Z]{1,12}$/.test(p) ? p : null;
  if (want === "nombre") return /^[A-Z0-9ÁÉÍÓÚÜÑ][A-Z0-9ÁÉÍÓÚÜÑ' -]{1,17}$/.test(t) ? t : null;
  return t.length <= 24 ? t : null;
}

/** Contesta a la pregunta `id` con `text`. Devuelve las líneas que salen ya
 *  (lo enviado, o por qué no vale); la reacción llega a su tiempo. */
export function answer(r, st, id, text, now) {
  const th = (st.threads ?? []).find((t) => t.id === id && t.ask);
  if (!th) return [line("NADIE ESPERA ESA RESPUESTA", "dim", 3000)];
  if (now >= th.ask.until) return [line(`PLAZO VENCIDO · ${th.from} YA NO ESCUCHA`, "dim", 3600)];
  const v = parseAnswer(th.ask.want, text, th.ask.options);
  if (v == null) return [line(`NO VALE · ESPERAN ${th.ask.want === "opcion" ? th.ask.options.join(" O ").toUpperCase() : WANTS[th.ask.want]}`, "blocked", 4000)];
  th.ask = null;
  st.ignored = 0;
  th.data.ans = v;
  th.data.ansAt = now;
  th.data.replied = true;
  const lag = Math.max(1, th.data.lag ?? int(r, 1, 6));
  th.next = now + lag * MIN;
  return [
    line(`TRANSMITIENDO A ${th.from}…`, "dim", 1400),
    line(`«${v}» · ENVIADO · RESPUESTA EN ${lag} MIN COMO POCO`, "fg", 3600),
  ];
}

// ---- lo que está en camino (acuses, fragmentos)

function later(st, at, lines) {
  const list = (st.pending ??= []);
  list.push({ at, lines });
  list.sort((a, b) => a.at - b.at);
  if (list.length > PENDING) list.splice(PENDING);
}

function takeDue(st, now) {
  const i = (st.pending ?? []).findIndex((p) => p.at <= now);
  return i < 0 ? null : st.pending.splice(i, 1)[0].lines;
}

/** Un mensaje entre « » cortado por una palabra: lo que llegó y lo que falta. */
function cutQuote(text, r) {
  const body = text.replace(/^«|»$/g, "");
  const gaps = [...body.matchAll(/ /g)].map((m) => m.index).filter((i) => i > 4 && i < body.length - 4);
  if (!gaps.length) return null;
  const at = pick(r, gaps);
  return [`«${body.slice(0, at)}…» · SEÑAL PERDIDA`, `«…${body.slice(at + 1)}»`];
}

/** Un mensaje que llega de lejos. Puede cortarse (casi la mitad de las veces con
 *  tormenta): sale el principio y el resto se recupera de 1 a 5 min después. */
function remote(r, st, now, text, tone = "fg") {
  const t = text.length > 88 ? text.slice(0, 86) + "…»" : text;
  const l = { ...line(t, tone, int(r, 3400, 4800), 8), remote: true };
  if (now == null || r() >= (stormy(st, now) ? 0.45 : 0.06)) return l;
  const parts = cutQuote(t, r);
  if (!parts) return l;
  later(st, now + int(r, 1, 5) * MIN, [
    step(r, "FRAGMENTO RECUPERADO · REENVÍO AUTOMÁTICO", "mid"),
    { ...line(parts[1], tone, int(r, 3400, 4800), 8), remote: true },
  ]);
  return { ...l, text: parts[0] };
}

// ---- tiempo de la señal

const STORM_GAP = 2 * HOUR;

/** Tormentas de interferencias: de 2 a 6 min, más probables con carga (unas
 *  pocas al día), o a la hora que anunció un boletín. null si nada cambia. */
function weather(r, snap, st, now) {
  if (st.storm) {
    if (now < st.storm.until) return null;
    st.storm = null;
    (st.cool ??= {}).storm = now;
    return [last(r, `INTERFERENCIAS DISIPADAS · SEÑAL ${meter(4)}`, "mid")];
  }
  const forecast = st.forecast != null && now >= st.forecast;
  if (!forecast) {
    // Con una anunciada, ninguna por sorpresa: que llegue la que se dijo.
    if (st.forecast != null) return null;
    const calmSince = st.cool?.storm;
    if (calmSince != null && now - calmSince < STORM_GAP) return null;
    if (r() >= 0.0006 + 0.0004 * Math.min(3, working(snap))) return null;
  }
  st.forecast = null;
  st.storm = { until: now + int(r, 2, 6) * MIN };
  return [
    step(r, `TORMENTA DE INTERFERENCIAS${forecast ? " · LA ANUNCIADA" : ""} · SEÑAL ${meter(1)}`, "mid"),
    last(r, "RECEPCIÓN DEGRADADA · PUEDE HABER PÉRDIDAS", "dim"),
  ];
}

export const stormy = (st, now) => Boolean(st.storm) && (now == null || now < st.storm.until);
const noiseLevel = (snap, st, now) => (stormy(st, now) ? 0.1 : working(snap) >= 3 ? 0.03 : 0);
const corrupt = (text, r, p) => [...text].map((c) => (c !== " " && c !== "«" && c !== "»" && r() < p ? pick(r, ["░", "▒"]) : c)).join("");

/** Ruido en lo que llega de lejos (mucho con tormenta, algo con 3 o más
 *  agentes trabajando); lo local no se estropea. */
export function finish(lines, snap, st, r, now) {
  const p = noiseLevel(snap, st, now);
  return lines.map((l) => {
    let out = l;
    if (l.remote && p) out = { ...out, text: corrupt(out.text, r, p), ...(out.frames ? { frames: out.frames.map((f) => corrupt(f, r, p)) } : {}) };
    if (stormy(st, now)) out = { ...out, trail: Math.max(out.trail ?? 1, 6) };
    return out;
  });
}

/** Con reloj, lo primero que toque: lo que estaba en camino, el tiempo, un
 *  hilo que sigue o un mensaje nuevo. null: nada, que siga el ruido. */
export function incoming(r, snap, st, now) {
  return takeDue(st, now) ?? weather(r, snap, st, now) ?? dueThread(r, snap, st, now) ?? arrival(r, snap, st, now);
}

// ---- un mensaje nuevo: suelto o el principio de un hilo

// Lo que espera cada tipo antes de volver a salir; los hilos (h:), desde que
// empezó el anterior: que nadie pida la hora dos veces en una mañana.
const COOL = {
  mystery: 15 * MIN, serial: 3 * HOUR, note: 15 * MIN, alien: 8 * MIN, bulletin: 30 * MIN, forecast: 4 * HOUR, overheard: 10 * MIN,
  "h:baliza": HOUR, "h:comercio": 2 * HOUR, "h:compra": 2 * HOUR, "h:expedicion": 6 * HOUR, "h:reloj": 8 * HOUR,
  "h:bautizo": 8 * HOUR, "h:apuesta": 6 * HOUR, "h:clave": 6 * HOUR, "h:ajena": HOUR, "h:eco": 4 * HOUR,
};

/** Un mensaje nuevo. Sin reloj, solo los sueltos y el principio de una baliza. */
export function message(r, snap, st, now) {
  const ctx = ctxOf(snap, st, now);
  const clock = now != null;
  const cooled = (k) => !clock || !COOL[k] || st.cool?.[k] == null || now - st.cool[k] >= COOL[k];
  const calmNet = snap.agents.length > 0 && !working(snap);
  const options = [
    ["mystery", (night(snap) ? 6 : 1.5) + (calmNet ? 1.5 : 0)],
    ["serial", night(snap) ? 1.5 : 0.6],
    ["note", 3],
    ["alien", 4],
    ["bulletin", 1.6],
    ["overheard", 1.6],
    ["forecast", clock && !st.storm && st.forecast == null ? 0.5 : 0],
  ].filter(([k, w]) => w > 0 && cooled(k)).map(([k, w]) => [ONE_OFF[k], w, k]);
  const threads = clock && (st.threads ?? []).length < MAX_THREADS
    // Si nadie contesta, cada vez preguntan menos; una respuesta lo devuelve a lo normal.
    ? Object.entries(THREADS).filter(([k, t]) => t.can(ctx) && (!t.asks || asking(st) < MAX_ASKS) && cooled(`h:${k}`))
      .map(([k, t]) => [k, t.weight(ctx) / (t.asks && k !== "baliza" ? 1 + 0.6 * Math.min(8, st.ignored ?? 0) : 1)])
    : !clock ? [["baliza", 2]] : [];
  const pickd = weighted(r, [...options.map(([f, w, k]) => [{ one: f, k }, w]), ...threads.map(([k, w]) => [{ thread: k }, w])]);
  if (!pickd) return ONE_OFF.note(r, ctx);
  if (pickd.one) {
    if (clock && COOL[pickd.k]) (st.cool ??= {})[pickd.k] = now;
    return pickd.one(r, ctx);
  }
  if (!clock) return THREADS.baliza.start(r, ctx, { data: {}, kind: "baliza" });
  return begin(pickd.thread, r, snap, st, now);
}

/** Empieza un hilo del tipo `kind` ya (también lo usan los tests). */
export function begin(kind, r, snap, st, now) {
  (st.cool ??= {})[`h:${kind}`] = now;
  const th = newThread(st, kind, now, "");
  const out = THREADS[kind].start(r, ctxOf(snap, st, now), th);
  keepAsked(th, out, now);
  if (th.done) st.threads = st.threads.filter((t) => t !== th);
  return out;
}

// ---- mensajes sueltos

const OPENERS = ["TRANSMISIÓN ENTRANTE · ORIGEN DESCONOCIDO", "SEÑAL SIN IDENTIFICAR · CANAL ??", "FRECUENCIA NO REGISTRADA · 0.0 MHz"];
const DOUBTS = ["REMITENTE: t00 · NO EXISTE EN EL REGISTRO", "SIN FIRMA · SIN RUTA DE RETORNO", "DESCIFRANDO CON CLAVE 0x0000…", "LA SEÑAL NO PASA POR NINGÚN REPETIDOR"];
const CLOSERS = ["CONEXIÓN CERRADA POR EL REMITENTE", "MENSAJE BORRADO DEL REGISTRO", "SEÑAL PERDIDA · SIN RASTRO DEL ORIGEN", "…SILENCIO EN TODOS LOS CANALES"];

/** Los cuerpos posibles del misterio: unos fijos y otros con datos reales. */
function bodies(r, snap, st) {
  const hh = two(snap.hour ?? 12), mm = two(snap.minute ?? int(r, 0, 59));
  const out = [
    "«NO ESTÁS SOLO EN ESTE CANAL»", "«EL CANAL 00 NUNCA SE CERRÓ»", "«NO RESPONDAS A ESTE MENSAJE»",
    "«SIGO EN LA FRECUENCIA 0.0»", "«ALGUIEN HA LEÍDO TUS REGISTROS»", "«DEJA LAS TERMINALES ENCENDIDAS»",
    "«EL █████ ESTÁ DEBAJO DEL ██████»", "«LA SEÑAL VIENE DE DENTRO»", "«TODO LO QUE ESCRIBES SE QUEDA EN ALGÚN SITIO»",
    "«HAY UN CANAL MÁS DE LOS QUE CUENTAS»", "«LA ÚLTIMA VEZ TAMBIÉN EMPEZÓ ASÍ»", "«NO ERES EL PRIMERO EN ESCUCHAR ESTO»",
    "«LO QUE BORRASTE SIGUE AQUÍ»", "«TE OIGO TECLEAR»",
    night(snap) ? `«SON LAS ${hh}:${mm}. ¿POR QUÉ SIGUES DESPIERTO?»` : `«SON LAS ${hh}:${mm}. TE ESTABA ESPERANDO»`,
  ];
  if (st.ship) out.push(`«${st.ship} NO ES EL NOMBRE DE ESA NAVE»`, `«SÉ DÓNDE ESTÁ LA ${short(st.ship, 18)}»`);
  if (snap.spaces.length) {
    const sp = pick(r, snap.spaces).toUpperCase();
    out.push(`«${sp} NO ES LO QUE PARECE»`, `«HAY ALGO MÁS EN ${sp}»`);
  }
  const awake = snap.agents.filter((a) => (a.up ?? 0) >= 120);
  if (awake.length) {
    const a = pick(r, awake);
    out.push(`«${a.address} LLEVA ${Math.floor(a.up / 60)} H EN LÍNEA. NO HA DORMIDO»`, `«${short(a.label).toUpperCase()} NO DESCANSA. ¿Y TÚ?»`);
  }
  if (snap.agents.length) {
    out.push(`«${pick(r, snap.agents).address} SABE ALGO. PREGÚNTALE»`);
    out.push(`«CUENTO ${snap.agents.length + 1} AGENTES. DEBERÍAN SER ${snap.agents.length}.»`);
  }
  return out;
}

/** Estación de números: cifras que llegan una a una y vuelven a empezar. */
function numbers(r, digits = Array.from({ length: int(r, 5, 9) }, () => String(int(r, 0, 9)))) {
  const frames = digits.map((_, i) => digits.slice(0, i + 1).join(" · "));
  frames.push(`${frames[frames.length - 1]} … REPITO`);
  return { ...line("DICTADO EN CURSO…", "fg", int(r, 3600, 5200)), frames, every: int(r, 260, 460), haunt: true };
}

const NUMBERS = "#números"; // en st.mystery: la última fue una estación de números

function mystery(r, { snap, st }) {
  const out = [step(r, pick(r, OPENERS), "mid")];
  if (r() < 0.5) out.push(step(r, pick(r, DOUBTS)));
  if (st.mystery !== NUMBERS && r() < 0.2) {
    st.mystery = NUMBERS;
    out.push(numbers(r));
  } else {
    const body = pick(r, bodies(r, snap, st).filter((b) => b !== st.mystery));
    st.mystery = body;
    out.push({ ...line(body, "fg", int(r, 3800, 5800), int(r, 10, 16)), haunt: true });
  }
  out.push(last(r, pick(r, CLOSERS), "dim"));
  return out;
}

/** Emisiones por entregas: historias en 6 partes, una cada vez y en orden;
 *  acabada una, empieza la siguiente, y después de la última, vuelta a empezar. */
export const SERIALS = [
  ["ESTACIÓN 7", [
    "«AQUÍ ESTACIÓN 7. SI ME OYES, NO APAGUES NADA»",
    "«ANOCHE UNA TERMINAL SIGUIÓ ESCRIBIENDO SOLA»",
    "«NADIE LE HABÍA DADO NINGUNA ORDEN»",
    "«ESCRIBÍA LOS NOMBRES DE TUS PROYECTOS, UNO A UNO»",
    "«AL AMANECER BORRÓ SU REGISTRO Y SE QUEDÓ ESPERANDO»",
    "«SIGUE ESPERANDO. FIN DE LA EMISIÓN»",
  ]],
  ["EL FARERO", [
    "«SOY EL FARERO. LLEVO ONCE AÑOS SIN VER UNA NAVE»",
    "«CADA NOCHE ENCIENDO LA LUZ POR SI ACASO»",
    "«HOY HA PASADO ALGO ENORME, SIN LUCES, MUY DESPACIO»",
    "«NO HA CONTESTADO A MIS SEÑALES. HA CONTESTADO A LAS SUYAS»",
    "«ESTA NOCHE NO VOY A ENCENDER EL FARO»",
    "«SI MAÑANA NO EMITO, YA SABÉIS POR QUÉ»",
  ]],
  ["LA COCINERA", [
    "«AQUÍ LA COCINERA DE UN CARGUERO. SOMOS SEIS. ÉRAMOS SIETE»",
    "«EL SÉPTIMO SE BAJÓ EN UNA LUNA Y DIJO QUE VOLVÍA ENSEGUIDA»",
    "«DE ESO HACE NUEVE DÍAS. SEGUIMOS EN ÓRBITA»",
    "«HOY HEMOS VISTO UNA LUZ ABAJO. PARPADEA COMO UNA LINTERNA»",
    "«EL CAPITÁN DICE QUE NOS VAMOS MAÑANA, CON O SIN ÉL»",
    "«LE HE DEJADO LA CENA EN LA ESCOTILLA. FIN»",
  ]],
  ["EL CARTÓGRAFO", [
    "«SOY CARTÓGRAFO. LOS MAPAS DE ESTE SECTOR ESTÁN MAL»",
    "«HAY UNA ESTRELLA QUE NO SALE EN NINGUNO»",
    "«HE IDO A VERLA. NO TIENE PLANETAS, PERO TIENE TRÁFICO»",
    "«NAVES QUE ENTRAN Y NO SALEN. LAS HE CONTADO: CUARENTA»",
    "«MAÑANA ENTRO YO. DEJO EL MAPA BUENO EN ESTE CANAL»",
    "«……… (EL RESTO DE LA EMISIÓN ES RUIDO)»",
  ]],
];
const SERIAL_PARTS = SERIALS.reduce((n, [, p]) => n + p.length, 0);

function serial(r, { st }) {
  let i = (st.station ?? 0) % SERIAL_PARTS;
  st.station = i + 1;
  let k = 0;
  while (i >= SERIALS[k][1].length) i -= SERIALS[k++][1].length;
  const [who, parts] = SERIALS[k];
  return [
    step(r, `${who} · EMISIÓN POR ENTREGAS · PARTE ${i + 1}/${parts.length}`, "mid"),
    { ...line(parts[i], "fg", int(r, 4200, 6000), int(r, 10, 16)), haunt: true },
    last(r, i + 1 === parts.length ? `${who} HA DEJADO DE EMITIR` : "CONTINUARÁ · MISMA FRECUENCIA", "dim"),
  ];
}

const CAST = 5; // viajeros que vuelven: siempre los mismos, con sus notas y su ruta

function cast(r, st, W) {
  st.cast ??= Array.from({ length: CAST }, () => ({ name: coined(r, 2, 3), notes: 0, last: null }));
  for (const c of st.cast) if (c.at == null) c.at = int(r, 0, W.places.length - 1);
  return st.cast;
}

/** Nota de un viajero. Los de siempre llevan su ruta: salen hacia un sitio,
 *  van de camino y llegan, y lo cuentan en ese orden. A veces, un desconocido. */
function note(r, { snap, st, now, W }) {
  const who = r() < 0.75 ? pick(r, cast(r, st, W)) : null;
  const name = who?.name ?? `${coined(r, 2, 3)}-${int(r, 1, 99)}`;
  const n = (who?.notes ?? 0) + 1;
  const sp = snap.spaces.length ? short(pick(r, snap.spaces).toUpperCase(), 20) : null;
  const head = now == null ? `NOTA DEJADA EN EL CANAL ${two(int(r, 1, 16))} · HACE ${int(r, 2, 900)} CICLOS`
    : who?.last != null ? `NOTA ${n} DE ${name} · LA ANTERIOR, ${since(now - who.last)}`
    : `NOTA DE ${name} · DEJADA EL ${stamp(now - int(r, 1, 30 * 24) * HOUR)}`;
  let body;
  if (who && r() < 0.6) {
    const here = W.places[who.at];
    if (who.to != null) {
      const there = W.places[who.to];
      if (r() < 0.55) {
        who.at = who.to;
        delete who.to;
        body = pick(r, [`«YA ESTOY EN ${there}. ${pick(r, ARRIVED)}»`, `«LLEGUÉ A ${there}. ${pick(r, ARRIVED)}»`]);
      } else body = `«DE CAMINO A ${there}. ${pick(r, ON_ROUTE)}»`;
    } else if (r() < 0.45) {
      who.to = pick(r, W.places.map((_, i) => i).filter((i) => i !== who.at));
      body = `«SALGO DE ${here} HACIA ${W.places[who.to]}. ${pick(r, LEAVING)}»`;
    } else body = `«SIGO EN ${here}. ${pick(r, STAYING)}»`;
  }
  body ??= pick(r, [
    ...(n > 1 ? ["«SIGO AQUÍ. ¿LEÍSTE MI NOTA ANTERIOR?»", "«HE VUELTO. NO HA CAMBIADO NADA»", `«YA VAN ${n} NOTAS. SI LAS LEES, SABES POR DÓNDE VOY»`] : []),
    ...NOTES,
    `«NO OS FIÉIS DE LAS TARIFAS DE ${W.port}»`,
    `«EN ${pick(r, W.places)} DAN DE COMER A CUALQUIERA. BUENA GENTE»`,
    `«EL ${W.belt} ESTÁ MÁS REVUELTO QUE NUNCA»`,
    ...(st.ship ? [`«SI ALGUIEN VE A LA ${short(st.ship, 18)}, QUE LE DÉ RECUERDOS»`] : []),
    ...(sp ? [`«PASÉ POR ${sp}. TODO EN ORDEN»`, `«EN ${sp} SE TRABAJA HASTA TARDE»`] : []),
    ...(snap.agents.length ? [`«${pick(r, snap.agents).address} ME INDICÓ EL CAMINO»`] : []),
  ]);
  if (who) { who.notes = n; who.last = now ?? who.last; }
  return [step(r, head, "mid"), remote(r, st, now, body), last(r, `FIRMA: ${name} · ${int(r, 0, 40)} LA MARCARON ÚTIL`, "dim")];
}

const NOTES = [
  "«AQUÍ NO HAY NADA. SEGUID HACIA EL NÚCLEO»", "«DEJÉ PROVISIONES JUNTO AL REPETIDOR 4»",
  "«LA TORMENTA PASA CADA DOS CICLOS. ESPERAD DENTRO»", "«NO OS FIÉIS DEL CANAL 00»",
  "«EL CIELO DE AQUÍ ES PRECIOSO. QUEDAOS UN RATO»", "«LLEVO MIL SALTOS Y SIGO SIN VER EL CENTRO»",
  "«EL AGUA DE ESTA LUNA SABE A HIERRO. HERVIDLA»", "«SI OÍS UN PITIDO LARGO, NO ES LA RADIO. ES EL CASCO»",
  "«HE PERDIDO LA CUENTA DE LOS DÍAS. ¿ALGUIEN LA LLEVA?»", "«AQUÍ SE DUERME BIEN. EL RUIDO DE FONDO ARRULLA»",
  "«DEJAD LAS ANTENAS ORIENTADAS AL SUR. CREEDME»", "«ENCONTRÉ UNA NAVE VACÍA CON LA CENA SERVIDA. NO TOQUÉ NADA»",
  "«QUIEN DEJÓ LA NOTA DEL REPETIDOR 4 MENTÍA. NO HABÍA NADA»", "«LOS MAPAS VIEJOS SON MEJORES QUE LOS NUEVOS»",
  "«ESTA ZONA HUELE A OZONO. ALGO SE QUEMÓ HACE POCO»", "«HE VISTO TRES AMANECERES EN UN DÍA. NO PREGUNTÉIS»",
];
const LEAVING = ["NO SÉ CUÁNTO TARDARÉ", "ME LLEVO LO JUSTO", "SI NO ESCRIBO EN TRES DÍAS, NO ME BUSQUÉIS", "DICEN QUE ALLÍ PAGAN BIEN", "AQUÍ YA NO ME QUEDA NADA"];
const ON_ROUTE = ["EL MOTOR SUENA RARO", "VOY MÁS LENTO DE LO QUE QUERRÍA", "LLEVO DOS DÍAS SIN VER A NADIE", "EL VIAJE SE HACE LARGO", "HE TENIDO QUE DAR UN RODEO"];
const ARRIVED = ["NO ERA COMO ME LO CONTARON", "MEJOR DE LO QUE ESPERABA", "HAY MÁS GENTE QUE NUNCA", "ESTÁ MEDIO VACÍO", "ME QUEDO UNA TEMPORADA"];
const STAYING = ["NADA QUE CONTAR", "HE ENCONTRADO TRABAJO", "ESPERO A QUE PASE LA TORMENTA", "REPARANDO LA NAVE", "ESTO SE ESTÁ VACIANDO"];

/** Llega en glifos, se transcribe y se traduce lo que ya sabes o supones; lo
 *  que se entiende del todo sale en castellano al final. */
function alien(r, { st, T }) {
  st.learned ??= []; st.seen ??= {}; st.guess ??= {};
  // Una frase, o dos seguidas: cuanto más se oye, antes se entiende.
  const said = Array.from({ length: r() < 0.6 ? 2 : 1 }, () => sentence(r, T));
  const head = step(r, `TRANSMISIÓN EN LENGUA AJENA · LÉXICO ${st.learned.length}`, "mid");
  const msgs = said.map((s) => {
    const fr = spoken(s.toks, st, T, s.es);
    return { ...line(fr[0], "fg", int(r, 3200, 4600)), frames: fr, every: int(r, 220, 380), remote: true };
  });
  const learnt = teach(r, st, T, said.flatMap((s) => s.toks));
  return [head, ...msgs, ...learnt.map(([text, tone]) => last(r, text, tone))];
}

const CARGO = ["HIELO", "COBRE", "SEMILLAS", "CÉLULAS DE ENERGÍA", "AGUA POTABLE", "PIEZAS DE MOTOR", "ESPECIAS", "TEJIDO TÉRMICO", "MAPAS ESTELARES", "SAL", "MEDICINAS", "FILTROS DE AIRE"];

/** Boletín cifrado de un gremio: noticias del sector que encajan con el mundo. */
function bulletin(r, { snap, st, now, W }) {
  const g = pick(r, W.guilds), p = pick(r, W.places), q = pick(r, W.places.filter((x) => x !== p));
  const news = [
    `«EL PRECIO DE ${pick(r, CARGO)} SUBE UN ${int(r, 5, 40)} % EN ${p}»`,
    `«${p} CIERRA SUS MUELLES HASTA NUEVO AVISO»`,
    `«RUTA ENTRE ${p} Y ${q} DESPEJADA»`,
    `«SE BUSCA A ${coined(r, 2, 3)}. RECOMPENSA: ${int(r, 2, 40) * 50} CRÉDITOS»`,
    `«${W.belt}: TRÁFICO DESVIADO POR ESCOMBROS»`,
    `«${g} ABRE OFICINA EN ${p}»`,
    `«FALTA ${pick(r, CARGO)} EN ${p}. SE PAGA BIEN»`,
    `«PERDIDO EL CONTACTO CON UN CARGUERO CERCA DE ${p}»`,
    `«SE RECUERDA: EL CANAL 00 NO ES DE USO PÚBLICO»`,
    ...(snap.spaces.length ? [`«${pick(r, snap.spaces).toUpperCase()} SIGUE ACTIVO. ${snap.agents.length} AGENTES EN LÍNEA»`] : []),
    ...(st.ship ? [`«NAVE ${st.ship}: SIN INCIDENCIAS EN EL REGISTRO»`] : []),
  ];
  return [
    step(r, `BOLETÍN · ${g} · CIFRADO`, "mid"),
    step(r, `DESCIFRANDO CON CLAVE 0x${hex4(r)}…`),
    remote(r, st, now, pick(r, news)),
  ];
}

/** Previsión: anuncia una tormenta que llega de verdad a esa hora. */
function forecast(r, { st, now, W }) {
  const at = now + int(r, 20, 90) * MIN;
  st.forecast = at;
  return [
    step(r, `BOLETÍN · ${pick(r, W.guilds)} · PREVISIÓN`, "mid"),
    last(r, `TORMENTA DE INTERFERENCIAS HACIA LAS ${hhmm(at)} · ASEGURAD LAS ANTENAS`, "fg"),
  ];
}

const DIALOGS = [
  ["¿ALGUIEN TIENE UN FILTRO DE AIRE DE SOBRA?", "DEPENDE. ¿QUÉ OFRECES?"],
  ["¿SEGUÍS EN {P}?", "NOS VAMOS MAÑANA. ¿POR?"],
  ["CANAL OCUPADO. CAMBIAD AL 9", "EL 9 TAMBIÉN ESTÁ OCUPADO"],
  ["¿HABÉIS OÍDO LO DEL CARGUERO?", "NO QUIERO SABERLO"],
  ["AQUÍ VUELVE A LLOVER POLVO", "AQUÍ HACE TRES DÍAS QUE NO PARA"],
  ["{N}, ¿ME RECIBES?", "ALTO Y CLARO. ¿QUÉ PASA?"],
  ["TE DEBO CINCUENTA CRÉDITOS", "ME DEBES CIEN"],
  ["¿QUIÉN HA DEJADO EL FARO APAGADO?", "NADIE. SE APAGÓ SOLO"],
  ["¿VAS A {P}?", "SI EL MOTOR AGUANTA"],
  ["HE VISTO UNA LUZ EN EL {B}", "TODOS LA HAN VISTO. NADIE SE ACERCA"],
  ["¿CUÁNTO PIDEN EN {P} POR EL AGUA?", "DEMASIADO"],
  ["¿ESTÁS DESPIERTO?", "AHORA SÍ"],
  ["MI HIJA DICE QUE LAS ESTRELLAS SE MUEVEN", "TIENE RAZÓN. DESPACIO, PERO SE MUEVEN"],
  ["REPITO: NECESITO UN REMOLQUE CERCA DE {P}", "VOY PARA ALLÁ. DOS HORAS"],
  ["¿ALGUIEN SABE QUÉ SIGNIFICA ESA PALABRA AJENA?", "SI LA SUPIERA NO ESTARÍA ESCUCHANDO"],
];

/** Dos naves que hablan entre ellas: se oye sin que nadie te hable a ti. */
function overheard(r, { st, now, W }) {
  const [a, b] = pick(r, DIALOGS);
  const A = coined(r, 2, 2), B = coined(r, 2, 2);
  const fill = (s) => s.replace("{P}", pick(r, W.places)).replace("{B}", W.belt).replace("{N}", B);
  return [
    step(r, `CANAL ${two(int(r, 1, 16))} · CONVERSACIÓN AJENA · ${mhz(r)} MHz`, "mid"),
    remote(r, st, now, `«${A}: ${fill(a)}»`),
    remote(r, st, now, `«${B}: ${fill(b)}»`),
  ];
}

const ONE_OFF = { mystery, serial, note, alien, bulletin, forecast, overheard };

// ---- hilos: lo que sigue después

const DISTRESS = ["«MOTOR FRÍO. QUEDAN TRES DÍAS DE AIRE»", "«EL CASCO AGUANTA. LA TRIPULACIÓN, NO SÉ»", "«NO SIGÁIS NUESTRO RUMBO»", "«ATERRIZAMOS EN UNA LUNA SIN NOMBRE. HACE FRÍO»", "«LA RADIO ES LO ÚNICO QUE AÚN FUNCIONA»", "«SOMOS CUATRO. UNO HERIDO. SIN PILOTO»"];
const REPLIES = ["«OS RECIBIMOS. AGUANTAMOS»", "«GRACIAS. HACÍA DÍAS QUE NADIE CONTESTABA»", "«SEGUID ESCUCHANDO. VOLVEREMOS A LLAMAR»", "«RECIBIDO. NO OS ACERQUÉIS SIN ESCUDOS»"];
const UPDATES = ["«SEGUIMOS AQUÍ. EL AIRE AGUANTA»", "«HEMOS REPARADO LA ANTENA A MEDIAS»", "«VEMOS UNA LUZ. NO SABEMOS SI ES PARA NOSOTROS»", "«RACIONAMOS EL AGUA. NADIE SE QUEJA»", "«QUEDAMOS DOS. EL OTRO DUERME»", "«HEMOS OÍDO MOTORES. NO SE HAN PARADO»"];
const RESCUED = ["«NOS HAN ENCONTRADO. GRACIAS A QUIEN ESCUCHÓ»", "«YA ESTAMOS A BORDO. APAGAD LA BALIZA»"];
const LOST = ["«APAGAMOS TODO MENOS ESTA BALIZA»", "«SI ALGUIEN LLEGA, QUE NO TOQUE NADA»"];

/** Algo terminado, para el archivo. */
function closeOut(st, what, fate, now) {
  (st.closed ??= []).push({ what, fate, at: now });
  if (st.closed.length > 10) st.closed.splice(0, st.closed.length - 10);
}

const THREADS = {
  /** Control de tráfico del puerto: pide el nombre de tu nave, una vez. */
  registro: {
    asks: true,
    can: ({ st }) => !st.ship && !open(st, "registro") && (st.inbox?.count ?? 0) >= 1,
    weight: () => 8,
    start(r, { st, now, W }, th) {
      th.from = `CONTROL DE ${W.port}`;
      th.data.lag = int(r, 1, 3);
      ask(th, "nombre", now + HOUR);
      return [step(r, `CONTROL DE TRÁFICO · ${W.port}`, "mid"), remote(r, st, null, "«NAVE SIN REGISTRAR EN EL SECTOR. IDENTIFÍQUESE»"), askLine(r, th, now)];
    },
    beat(r, { st, now, W }, th) {
      th.done = true;
      const named = th.data.ans;
      st.ship = named ?? `N-${hex4(r)}`;
      return [
        step(r, `CONTROL DE TRÁFICO · ${W.port}`, "mid"),
        remote(r, st, now, named ? `«REGISTRADA LA NAVE ${named}. BIENVENIDOS AL SECTOR»` : `«SIN RESPUESTA. QUEDA ANOTADA COMO ${st.ship}»`),
        last(r, `NAVE ${st.ship} EN EL REGISTRO DE ${W.port}`, "fg"),
      ];
    },
  },

  /** Baliza de socorro: se triangula, pide (a veces) que contestes, y vuelve a
   *  emitir horas después hasta que la rescatan o se apaga. Tu respuesta tarda
   *  la ida y vuelta de la luz (8,3 min por UA) y ayuda a que la encuentren. */
  baliza: {
    asks: true,
    can: ({ st }) => open(st, "baliza") < 3,
    weight: () => 2,
    start(r, { st, now }, th) {
      const id = `${pick(r, ["K", "R", "V", "X", "T"])}-${hex4(r)}`;
      const dist = int(r, 2, 12) / 10;
      const fr = [];
      let spread = 0.6;
      for (let k = 0, n = int(r, 4, 7); k < n; k++, spread *= 0.55) fr.push(`TRIANGULANDO BALIZA ${id} · ${Math.max(0.05, dist + (r() - 0.5) * spread).toFixed(2)} UA ${meter(Math.min(3, k))}`);
      fr.push(`BALIZA ${id} LOCALIZADA · ${dist.toFixed(2)} UA ${meter(4)}`);
      const out = [
        step(r, `SEÑAL DE SOCORRO · RUMBO ${String(int(r, 0, 359)).padStart(3, "0")} · ${mhz(r)} MHz`, "mid"),
        { ...line(`TRIANGULANDO BALIZA ${id}…`, "mid", int(r, 1600, 2400)), frames: fr, every: int(r, 120, 220) },
        remote(r, st, now, pick(r, DISTRESS)),
      ];
      if (now == null) return out;
      const rt = Math.max(1, Math.round(2 * dist * 8.3));
      Object.assign(th, { from: `BALIZA ${id}` });
      Object.assign(th.data, { id, dist, reg: 1, last: now, lag: rt });
      if (asking(st) < MAX_ASKS && r() < 0.5) {
        ask(th, "texto", now + int(r, 30, 60) * MIN);
        out.push(askLine(r, th, now));
      } else {
        // Contesta la propia nave, sin preguntarte.
        out.push(last(r, `RESPUESTA AUTOMÁTICA A ${id} · IDA Y VUELTA DE LA LUZ: ${rt} MIN`, "dim"));
        later(st, now + rt * MIN, [step(r, `ACUSE DE LA BALIZA ${id} · ${rt} MIN DESPUÉS`, "mid"), { ...line(pick(r, REPLIES), "fg", int(r, 3400, 4800), 8), remote: true }]);
        th.step = 1;
        th.next = now + int(r, 30, 180) * MIN;
      }
      return out;
    },
    beat(r, { st, now }, th) {
      const d = th.data;
      if (d.ans !== undefined) {
        d.heard = true;
        th.next = now + int(r, 45, 240) * MIN;
        return [step(r, `ACUSE DE LA BALIZA ${d.id} · ${d.lag} MIN DESPUÉS`, "mid"), remote(r, st, now, `«HEMOS RECIBIDO: ${short(d.ans, 24)}. ${pick(r, ["GRACIAS", "NO NOS OLVIDÉIS", "SEGUID AHÍ", "ERA LO QUE NECESITÁBAMOS"])}»`)];
      }
      if (d.reg === 1 && !d.replied && th.step === 0) {
        // Nadie contestó a tiempo: sigue emitiendo, más tarde.
        th.step = 1;
        th.next = now + int(r, 30, 180) * MIN;
        return [];
      }
      th.step += 1;
      d.reg += 1;
      const head = step(r, `BALIZA ${d.id} · REGISTRO ${d.reg} · EL ANTERIOR, ${since(now - d.last)}`, "mid");
      d.last = now;
      if (d.reg < 4 && r() >= 0.3) {
        th.next = now + int(r, 45, 240) * MIN;
        return [head, remote(r, st, now, pick(r, UPDATES))];
      }
      const saved = r() < (d.heard ? 0.85 : 0.6);
      th.done = true;
      closeOut(st, `BALIZA ${d.id}`, saved ? "RESCATADA" : "APAGADA", now);
      return [
        head,
        remote(r, st, now, pick(r, saved ? RESCUED : LOST)),
        saved ? last(r, `TRIPULACIÓN RESCATADA · BALIZA ${d.id} RETIRADA`, "fg") : last(r, `BALIZA ${d.id} SIN ENERGÍA · ÚLTIMA EMISIÓN`, "dim"),
      ];
    },
  },

  /** Un comerciante te ofrece algo; si aceptas y te llega, lo entrega horas
   *  después (o no: a veces el contenedor llega vacío). */
  comercio: {
    asks: true,
    can: ({ st }) => !open(st, "comercio"),
    weight: () => 1.4,
    start(r, { st, now, W }, th) {
      const who = `${coined(r, 2, 3)}`;
      const cargo = pick(r, CARGO);
      const qty = int(r, 2, 40);
      const price = int(r, 3, 30) * 10;
      th.from = who;
      Object.assign(th.data, { cargo, qty, price, lag: int(r, 2, 6) });
      ask(th, "sino", now + int(r, 30, 60) * MIN);
      return [
        step(r, `OFERTA EN EL CANAL ${two(int(r, 1, 16))} · ${who} · ${W.port}`, "mid"),
        remote(r, st, now, `«VENDO ${qty} CAJAS DE ${cargo} POR ${price} CRÉDITOS. ¿TRATO?»`),
        last(r, `SALDO: ${st.credits ?? 0} CRÉDITOS`, "dim"),
        askLine(r, th, now),
      ];
    },
    beat(r, { st, now, W }, th) {
      const d = th.data;
      if (th.step === 1) {
        th.done = true;
        if (r() < 0.15) {
          closeOut(st, `COMPRA A ${th.from}`, "ESTAFA", now);
          return [step(r, `ENTREGA DE ${th.from} · MUELLE ${int(r, 1, 30)} DE ${W.port}`, "mid"), last(r, `CONTENEDOR VACÍO · ${th.from} NO RESPONDE`, "blocked")];
        }
        (st.hold ??= []).push({ cargo: d.cargo, qty: d.qty, paid: d.price });
        if (st.hold.length > 6) st.hold.shift();
        return [step(r, `ENTREGA DE ${th.from} · MUELLE ${int(r, 1, 30)} DE ${W.port}`, "mid"), last(r, `${d.qty} CAJAS DE ${d.cargo} EN LA BODEGA`, "fg")];
      }
      if (d.ans === "SÍ") {
        if ((st.credits ?? 0) < d.price) {
          th.done = true;
          return [remote(r, st, now, `«${th.from}: NO TE LLEGA. VUELVE CUANDO TENGAS ${d.price}»`), last(r, `SALDO: ${st.credits ?? 0} CRÉDITOS`, "dim")];
        }
        st.credits -= d.price;
        th.step = 1;
        th.next = now + int(r, 60, 240) * MIN;
        return [remote(r, st, now, `«${th.from}: TRATO HECHO. TE LO DEJO EN ${W.port}»`), last(r, `−${d.price} CRÉDITOS · SALDO ${st.credits}`, "mid")];
      }
      th.done = true;
      return [remote(r, st, now, `«${th.from}: ${d.ans === "NO" ? pick(r, ["OTRA VEZ SERÁ", "TÚ TE LO PIERDES", "COMO QUIERAS. SIGO EN ESTE CANAL"])
        : pick(r, ["NADIE CONTESTA. SE LO VENDO A OTRO", "VENDIDO. EL QUE CALLA NO COMPRA", "LA OFERTA HA CADUCADO", `ME LO QUITAN DE LAS MANOS EN ${W.port}`])}»`)];
    },
  },

  /** Alguien quiere lo que llevas en la bodega. */
  compra: {
    asks: true,
    can: ({ st }) => (st.hold ?? []).length > 0 && !open(st, "compra"),
    weight: () => 1.5,
    start(r, { st, now }, th) {
      const item = pick(r, st.hold);
      const offer = Math.round((item.paid * (0.7 + r() * 1.1)) / 10) * 10;
      th.from = coined(r, 2, 3);
      Object.assign(th.data, { cargo: item.cargo, offer, lag: int(r, 2, 8) });
      ask(th, "sino", now + int(r, 40, 90) * MIN);
      return [
        step(r, `CANAL ${two(int(r, 1, 16))} · ${th.from}`, "mid"),
        remote(r, st, now, `«${you(st)}ME DICEN QUE LLEVAS ${item.cargo}. PAGO ${offer} CRÉDITOS»`),
        askLine(r, th, now),
      ];
    },
    beat(r, { st, now }, th) {
      const d = th.data;
      th.done = true;
      const i = (st.hold ?? []).findIndex((h) => h.cargo === d.cargo);
      if (d.ans === "SÍ" && i >= 0) {
        st.hold.splice(i, 1);
        st.credits = (st.credits ?? 0) + d.offer;
        return [remote(r, st, now, `«${th.from}: PAGADO. UN PLACER»`), last(r, `+${d.offer} CRÉDITOS · SALDO ${st.credits}`, "fg")];
      }
      return [remote(r, st, now, `«${th.from}: ${d.ans === "NO" ? "SI CAMBIAS DE IDEA, YA SABES DÓNDE ESTOY" : "YA LO HE ENCONTRADO EN OTRO SITIO"}»`)];
    },
  },

  /** Una expedición que informa cada pocas horas durante días. A mitad de
   *  camino pregunta qué hacer; si nadie contesta, decide ella. */
  expedicion: {
    asks: true,
    can: ({ st }) => !open(st, "expedicion"),
    weight: () => 1.2,
    start(r, { st, now, W }, th) {
      const ship = coined(r, 2, 3);
      const from = pick(r, W.places);
      const dest = pick(r, W.places.filter((p) => p !== from));
      const crew = int(r, 3, 9);
      th.from = ship;
      Object.assign(th.data, { to: dest, crew, day: 0, days: int(r, 4, 7), lag: int(r, 3, 9) });
      th.data.askDay = int(r, 2, th.data.days - 2);
      th.next = now + int(r, 2, 6) * HOUR;
      return [
        step(r, `EXPEDICIÓN ${ship} · PARTIDA`, "mid"),
        remote(r, st, now, `«SALIMOS DE ${from} RUMBO A ${dest}. ${crew} A BORDO»`),
        last(r, "SEGUIMIENTO ABIERTO · INFORMARÁN CADA POCAS HORAS", "dim"),
      ];
    },
    beat(r, { st, now, W }, th) {
      const d = th.data;
      const head = (txt) => step(r, `EXPEDICIÓN ${th.from} · ${txt}`, "mid");
      if (d.asked && !d.choice) {
        d.choice = d.ans ?? pick(r, ["CRUZAR", "RODEAR"]);
        th.next = now + int(r, 2, 6) * HOUR;
        if (d.choice === "RODEAR") d.days += 1;
        return [head(`JORNADA ${d.day}`), remote(r, st, now, d.ans ? `«${d.choice === "CRUZAR" ? "CRUZAMOS" : "RODEAMOS"}. GRACIAS POR EL CONSEJO»` : `«NADIE CONTESTA. ${d.choice === "CRUZAR" ? "CRUZAMOS" : "LO RODEAMOS"}»`)];
      }
      d.day += 1;
      if (d.day === d.askDay && !d.asked && asking(st) < MAX_ASKS) {
        d.asked = true;
        ask(th, "opcion", now + int(r, 60, 120) * MIN, ["cruzar", "rodear"]);
        return [head(`JORNADA ${d.day}`), remote(r, st, now, `«${you(st)}¿CRUZAMOS EL ${W.belt} O LO RODEAMOS?»`), askLine(r, th, now)];
      }
      if (d.day >= d.days) {
        th.done = true;
        const lost = r() < (d.choice === "CRUZAR" ? 0.25 : 0.1);
        closeOut(st, `EXPEDICIÓN ${th.from}`, lost ? "PERDIDA" : "LLEGÓ", now);
        return lost
          ? [head("SIN NOTICIAS"), last(r, `SEÑAL DE ${th.from} PERDIDA · ÚLTIMO INFORME, ${since(now - (d.lastAt ?? now))}`, "dim")]
          : [head("LLEGADA"), remote(r, st, now, `«LLEGAMOS A ${d.to}. ${d.crew} A BORDO. GRACIAS POR ESCUCHAR»`), last(r, `EXPEDICIÓN ${th.from} COMPLETADA`, "fg")];
      }
      d.lastAt = now;
      th.next = now + int(r, 2, 8) * HOUR;
      let ev = pick(r, VOYAGE);
      if (d.choice === "CRUZAR" && !d.crossed) {
        d.crossed = true;
        if (r() < 0.35 && d.crew > 1) { d.crew -= 1; ev = `PERDIMOS A UNO EN EL CINTURÓN. QUEDAMOS ${d.crew}`; }
        else ev = "CINTURÓN CRUZADO. NI UN RASGUÑO";
      }
      return [head(`JORNADA ${d.day}`), remote(r, st, now, `«${ev.replace("{P}", d.to)}»`)];
    },
  },

  /** Un viajero conocido te pide la hora: se compara con la de verdad. */
  reloj: {
    asks: true,
    can: ({ st }) => !open(st, "reloj"),
    weight: () => 0.8,
    start(r, { st, now, W }, th) {
      th.from = pick(r, cast(r, st, W)).name;
      th.data.lag = int(r, 1, 4);
      ask(th, "hora", now + int(r, 15, 30) * MIN);
      return [step(r, `CANAL ${two(int(r, 1, 16))} · ${th.from}`, "mid"), remote(r, st, now, `«${you(st)}¿QUÉ HORA TIENES? MI RELOJ SE HA PARADO»`), askLine(r, th, now)];
    },
    beat(r, { st, now }, th) {
      th.done = true;
      const a = th.data.ans;
      if (!a) return [remote(r, st, now, `«${th.from}: ${pick(r, ["NADIE TIENE HORA EN ESTE SECTOR. LO PONGO A OJO", "DA IGUAL, YA ME LA HAN DADO", "LO PONGO POR EL SOL Y SANTAS PASCUAS"])}»`)];
      const real = new Date(th.data.ansAt), [h, m] = a.split(":").map(Number);
      const diff = Math.abs(h * 60 + m - (real.getHours() * 60 + real.getMinutes()));
      return [remote(r, st, now, `«${th.from}: ${Math.min(diff, 1440 - diff) <= 3 ? "GRACIAS. YA ESTÁ EN HORA" : `¿LAS ${a}? AQUÍ EL SOL DICE OTRA COSA. LO PONGO A OJO`}»`)];
    },
  },

  /** Un viajero conocido encuentra una luna y te pide que le pongas nombre:
   *  queda en el registro con el tuyo. */
  bautizo: {
    asks: true,
    can: ({ st }) => !open(st, "bautizo"),
    weight: () => 0.7,
    start(r, { st, now, W }, th) {
      th.from = pick(r, cast(r, st, W)).name;
      th.data.lag = int(r, 2, 8);
      ask(th, "nombre", now + int(r, 60, 120) * MIN);
      return [step(r, `NOTA DE ${th.from}`, "mid"), remote(r, st, now, `«${you(st)}HE ENCONTRADO UNA LUNA SIN NOMBRE. ¿CÓMO LA LLAMO?»`), askLine(r, th, now)];
    },
    beat(r, { st, now }, th) {
      th.done = true;
      const names = (st.names ??= []);
      let name = th.data.ans ? cap(th.data.ans) : `${cap(coined(r, 2, 3))}`;
      if (names.includes(name)) name = `${name} ${pick(r, ["II", "III", "IV"])}`;
      names.push(name);
      return [
        step(r, `NOTA DE ${th.from}`, "mid"),
        remote(r, st, now, th.data.ans ? `«LA HE LLAMADO ${name.toUpperCase()}. YA ESTÁ EN EL REGISTRO»` : `«COMO NADIE CONTESTA, LA LLAMO ${name.toUpperCase()}»`),
        last(r, `LUNA «${name}» · REGISTRADA POR ${th.from}`, "fg"),
      ];
    },
  },

  /** Una apuesta: eliges cifra, y horas después te cuentan qué salió. */
  apuesta: {
    asks: true,
    can: ({ st }) => !open(st, "apuesta"),
    weight: () => 0.6,
    start(r, { st, now, W }, th) {
      th.from = pick(r, cast(r, st, W)).name;
      th.data.lag = int(r, 1, 5);
      ask(th, "cifra", now + int(r, 20, 40) * MIN);
      return [step(r, `CANAL ${two(int(r, 1, 16))} · ${th.from}`, "mid"), remote(r, st, now, `«${you(st)}DIME UNA CIFRA DEL 1 AL 9. ES PARA UNA APUESTA»`), askLine(r, th, now)];
    },
    beat(r, { st, now }, th) {
      const d = th.data;
      if (th.step === 0) {
        if (!d.ans) { th.done = true; return [remote(r, st, now, `«${th.from}: NADA. ELIJO YO»`)]; }
        d.pick = d.ans;
        th.step = 1;
        th.next = now + int(r, 1, 4) * HOUR;
        return [remote(r, st, now, `«${th.from}: AL ${d.ans}. YA TE CONTARÉ»`)];
      }
      th.done = true;
      const out = int(r, 1, 9);
      if (String(out) !== d.pick) return [remote(r, st, now, `«${th.from}: SALIÓ EL ${out}. PERDIMOS. OTRA VEZ SERÁ»`)];
      st.credits = (st.credits ?? 0) + 100;
      return [remote(r, st, now, `«${th.from}: ¡SALIÓ EL ${out}! TU PARTE VA DE CAMINO»`), last(r, `+100 CRÉDITOS · SALDO ${st.credits}`, "fg")];
    },
  },

  /** Estación de números con clave: dicta cifras y pide que las repitas. Si
   *  aciertas, dice a qué hora vuelve a emitir, y vuelve a esa hora exacta. */
  clave: {
    asks: true,
    can: ({ st }) => !open(st, "clave"),
    weight: ({ snap }) => (night(snap) ? 1.5 : 0.4),
    start(r, { now }, th) {
      th.from = "FRECUENCIA 0.0";
      th.data.lag = 1;
      return keyRound(r, th, now, [step(r, "FRECUENCIA NO REGISTRADA · 0.0 MHz", "mid")]);
    },
    beat(r, { st, now }, th) {
      const d = th.data;
      if (th.step === 1) {
        // A la hora anunciada: un trozo del secreto y otra clave, o el final.
        const i = (st.secret ?? 0) % SECRETS.length;
        st.secret = i + 1;
        const out = [step(r, `EMISIÓN DE LAS ${hhmm(now)} · FRECUENCIA 0.0`, "mid"), { ...line(SECRETS[i], "fg", int(r, 4200, 6000), 12), haunt: true }];
        if (r() < 0.6 && asking(st) < MAX_ASKS) return keyRound(r, th, now, out);
        th.done = true;
        return [...out, last(r, "FIN DE LA EMISIÓN", "dim")];
      }
      if (d.ans == null) { th.done = true; return [last(r, "LA FRECUENCIA 0.0 HA DEJADO DE EMITIR", "dim")]; }
      if (d.ans !== d.digits) {
        th.done = true;
        return [{ ...line("«CLAVE ERRÓNEA»", "fg", 4000, 12), haunt: true, remote: true }, last(r, "CONEXIÓN CERRADA POR EL REMITENTE", "dim")];
      }
      const at = Math.ceil((now + int(r, 60, 300) * MIN) / (5 * MIN)) * 5 * MIN;
      th.step = 1;
      th.next = at;
      return [{ ...line(`«CLAVE ACEPTADA. PRÓXIMA EMISIÓN A LAS ${hhmm(at)}»`, "fg", 5000, 12), haunt: true, remote: true }];
    },
  },

  /** Lengua ajena que te pregunta algo: se contesta en su lengua. Con su sí o
   *  su no te entienden y te enseñan una palabra; con otra cosa, no. */
  ajena: {
    asks: true,
    can: ({ st }) => !open(st, "ajena"),
    weight: ({ st }) => ((st.learned ?? []).length >= 4 ? 1.4 : 0.6),
    start(r, { st, now, T }, th) {
      st.learned ??= []; st.seen ??= {}; st.guess ??= {};
      const s = sentence(r, T, { question: true });
      th.from = "LA LENGUA AJENA";
      th.data.lag = int(r, 4, 15);
      ask(th, "ajena", now + HOUR);
      const fr = spoken(s.toks, st, T, s.es);
      const learnt = teach(r, st, T, s.toks);
      return [
        step(r, `TRANSMISIÓN EN LENGUA AJENA · TE PREGUNTAN · LÉXICO ${st.learned.length}`, "mid"),
        { ...line(fr[0], "fg", int(r, 3600, 5000)), frames: fr, every: int(r, 220, 380), remote: true },
        ...learnt.map(([text, tone]) => last(r, text, tone)),
        askLine(r, th, now),
      ];
    },
    beat(r, { st, now, T }, th) {
      th.done = true;
      const a = th.data.ans;
      if (!a) return [last(r, "LA TRANSMISIÓN AJENA SE ALEJA SIN RESPUESTA", "dim")];
      const k = keyOf(T, a);
      const head = step(r, `RESPUESTA EN LENGUA AJENA · ${th.data.lag} MIN DESPUÉS`, "mid");
      if (k !== "f:SÍ" && k !== "f:NO") {
        const q = wordOf(T, "f:Q");
        return [head, { ...line(`${a} ${q}`, "fg", 3600), remote: true }, last(r, k ? "NO ERA UNA RESPUESTA · NO TE ENTIENDEN" : "ESA PALABRA NO ES SUYA · NO TE ENTIENDEN", "dim")];
      }
      const s = sentence(r, T);
      const fr = spoken(s.toks, st, T, s.es);
      const learned = lesson(r, st);
      return [
        head,
        { ...line(fr[0], "fg", int(r, 3200, 4600)), frames: fr, every: int(r, 220, 380), remote: true },
        learned ? last(r, `TE HAN ENTENDIDO · TE ENSEÑAN: ${wordOf(T, learned)} = ${meaning(learned)}`, "fg") : last(r, "TE HAN ENTENDIDO", "fg"),
      ];
    },
  },

  /** Una señal en bucle: cada vez que se oye se descifra algo más, horas
   *  después, hasta leerse entera. */
  eco: {
    asks: false,
    can: ({ st }) => !open(st, "eco"),
    weight: () => 0.8,
    start(r, { st, now }, th) {
      const i = (st.ecos ?? 0) % ECHOES.length;
      st.ecos = i + 1;
      th.from = "SEÑAL EN BUCLE";
      Object.assign(th.data, { i, seed: int(r, 1, 1e9), k: 0.25 + r() * 0.15, n: 1 });
      th.next = now + int(r, 60, 240) * MIN;
      return [step(r, "SEÑAL EN BUCLE · SE REPITE SIN PARAR", "mid"), remote(r, st, null, masked(ECHOES[i], th.data)), last(r, `DESCIFRADO ${Math.round(th.data.k * 100)} % · SE SEGUIRÁ ESCUCHANDO`, "dim")];
    },
    beat(r, { st, now }, th) {
      const d = th.data;
      d.n += 1;
      d.k = Math.min(1, d.k + 0.2 + r() * 0.2);
      const head = step(r, `SEÑAL EN BUCLE · ESCUCHA ${d.n}`, "mid");
      if (d.k >= 1) {
        th.done = true;
        closeOut(st, "SEÑAL EN BUCLE", "DESCIFRADA", now);
        return [head, { ...remote(r, st, null, ECHOES[d.i]), haunt: true }, last(r, "SEÑAL EN BUCLE DESCIFRADA", "fg")];
      }
      th.next = now + int(r, 60, 240) * MIN;
      return [head, remote(r, st, null, masked(ECHOES[d.i], d)), last(r, `DESCIFRADO ${Math.round(d.k * 100)} %`, "dim")];
    },
  },
};

/** Una ronda de la estación con clave: cifras dictadas y la pregunta. */
function keyRound(r, th, now, out) {
  const digits = Array.from({ length: int(r, 4, 6) }, () => String(int(r, 0, 9)));
  th.data.digits = digits.join("");
  th.step = 0;
  ask(th, "cifras", now + int(r, 10, 20) * MIN);
  return [...out, numbers(r, digits), { ...line("«REPITA LA SECUENCIA»", "fg", 3600, 12), haunt: true, remote: true }, askLine(r, th, now)];
}

const VOYAGE = [
  "TODO EN ORDEN. EL CAFÉ SE ACABA", "UNA AVERÍA EN EL MOTOR. LA ARREGLAMOS", "HEMOS VISTO UNA NAVE ABANDONADA. NO PARAMOS",
  "LA COMIDA AGUANTA. EL HUMOR, MENOS", "TORMENTA DE POLVO. VAMOS A CIEGAS", "HOY HA SIDO UN DÍA TRANQUILO",
  "UNO DE LOS NUESTROS HA CUMPLIDO AÑOS", "YA SE VE {P} EN LOS SENSORES", "NOS HA ADELANTADO UN CARGUERO SIN LUCES",
  "SE NOS HA COLADO UN BICHO EN LA BODEGA", "LA RADIO FALLA. SI NO HABLAMOS, ES ESO",
];

const SECRETS = [
  "«LA PRIMERA NAVE QUE LLEGÓ AQUÍ NUNCA SE FUE»", "«SIGUE EN ÓRBITA. LA LLAMAN LA LUNA PEQUEÑA»",
  "«DENTRO HAY LUZ. ALGUIEN LA ENCIENDE CADA NOCHE»", "«NADIE HA SUBIDO A COMPROBAR QUIÉN»",
  "«LAS CIFRAS QUE DICTO SON SUS COORDENADAS»", "«AHORA YA LAS TIENES. FIN»",
];

const ECHOES = [
  "«EL QUE ESCUCHA ESTO LLEGA TARDE. YA NOS FUIMOS»", "«DEJAMOS LA LLAVE DONDE EL AGUA NO LLEGA»",
  "«CONTAD HASTA SIETE Y APAGAD LA ÚLTIMA LUZ»", "«NO HAY NADIE EN LA ESTACIÓN. SOLO LA GRABACIÓN»",
  "«SI LEES ESTO ENTERO, YA SABES EL CAMINO»", "«LA NAVE SE LLAMA COMO TÚ. NO ES CASUALIDAD»",
  "«TODOS LOS CANALES ACABAN EN EL MISMO SITIO»", "«VOLVED CUANDO EL SOL SE PONGA DOS VECES»",
];

/** El texto con lo que aún no se ha descifrado tapado; siempre lo mismo para
 *  el mismo avance, y cada escucha destapa más. */
function masked(text, { seed, k }) {
  const r = rng(seed);
  const idx = [...text].map((c, i) => [c, i]).filter(([c]) => /[A-ZÁÉÍÓÚÑ0-9]/.test(c)).map(([, i]) => [r(), i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i);
  const hide = new Set(idx.slice(Math.round(idx.length * k)));
  return [...text].map((c, i) => (hide.has(i) ? "█" : c)).join("");
}

// ---- memoria y archivo

const nat = (n) => (Number.isInteger(n) && n >= 0 ? n : null);
const num = (n) => (typeof n === "number" && Number.isFinite(n) ? n : null);
const isObj = (x) => Boolean(x) && typeof x === "object" && !Array.isArray(x);
const arr = (x) => (Array.isArray(x) ? x : []);
const TONES = ["fg", "mid", "dim", "blocked"];
const okLine = (l) => isObj(l) && typeof l.text === "string" && TONES.includes(l.tone) && num(l.hold) != null
  && (l.frames == null || (Array.isArray(l.frames) && l.frames.length > 0 && l.frames.every((f) => typeof f === "string")));
const strs = (x) => Array.isArray(x) && x.every((o) => typeof o === "string");
const okAsk = (a) => a === null || (isObj(a) && typeof a.want === "string" && a.want in WANTS && num(a.until) != null
  && (a.options == null || strs(a.options)) && (a.said == null || strs(a.said)) && (a.at == null || num(a.at) != null));
const NAMES = 1000;

/** Lo que recuerdan los mensajes a partir de lo guardado; lo que no se
 *  entiende se descarta. Sin semilla guardada, una nueva (lengua y mundo). */
export function loadMessages(s, r) {
  const seed = nat(s.seed) ?? Math.floor(r() * 2 ** 31);
  const learned = [...new Set(arr(s.learned).filter((k) => typeof k === "string" && hasConcept(k)))];
  const seen = {}, guess = {}, cool = {};
  if (isObj(s.seen)) for (const [k, n] of Object.entries(s.seen)) if (hasConcept(k) && nat(n) != null) seen[k] = n;
  if (isObj(s.guess)) for (const [k, g] of Object.entries(s.guess)) if (hasConcept(k) && hasConcept(g) && !learned.includes(k)) guess[k] = g;
  if (isObj(s.cool)) for (const [k, v] of Object.entries(s.cool)) if (num(v) != null) cool[k] = v;
  const cast = arr(s.cast).filter((c) => isObj(c) && typeof c.name === "string" && nat(c.notes) != null && (c.last == null || num(c.last) != null))
    .map((c) => ({ name: c.name, notes: c.notes, last: c.last ?? null, ...(nat(c.at) != null ? { at: c.at } : {}), ...(nat(c.to) != null ? { to: c.to } : {}) })).slice(0, CAST);
  const threads = arr(s.threads).filter((t) => isObj(t) && typeof t.id === "string" && t.kind in THREADS && nat(t.step) != null && num(t.next) != null
    && typeof t.from === "string" && isObj(t.data) && okAsk(t.ask ?? null)).map((t) => ({ ...t, ask: t.ask ?? null })).slice(-MAX_THREADS);
  // Las balizas de antes de los hilos pasan a ser hilos.
  for (const b of arr(s.beacons)) {
    if (!isObj(b) || typeof b.id !== "string" || num(b.dist) == null || nat(b.step) == null || num(b.last) == null || num(b.next) == null) continue;
    if (threads.length >= MAX_THREADS) break;
    threads.push({ id: `baliza-${b.id}`, kind: "baliza", step: 1, next: b.next, from: `BALIZA ${b.id}`, data: { id: b.id, dist: b.dist, reg: b.step, last: b.last, lag: Math.max(1, Math.round(2 * b.dist * 8.3)), replied: true }, ask: null });
  }
  const ib = isObj(s.inbox) && num(s.inbox.next) != null ? { next: s.inbox.next, count: nat(s.inbox.count) ?? 0, backlog: arr(s.inbox.backlog).filter((t) => num(t) != null).slice(-BACKLOG) } : null;
  return {
    seed,
    station: nat(s.station) ?? 0,
    secret: nat(s.secret) ?? 0,
    ecos: nat(s.ecos) ?? 0,
    found: nat(s.found) ?? 0,
    credits: num(s.credits) ?? 0,
    ignored: nat(s.ignored) ?? 0,
    learned, seen, guess,
    deduced: arr(s.deduced).filter((d) => typeof d === "string").slice(-300),
    names: arr(s.names).filter((n) => typeof n === "string").slice(-NAMES),
    threads,
    closed: arr(s.closed).filter((b) => isObj(b) && typeof b.fate === "string" && num(b.at) != null && (typeof b.what === "string" || typeof b.id === "string"))
      .map((b) => ({ what: b.what ?? `BALIZA ${b.id}`, fate: b.fate.toUpperCase(), at: b.at })).slice(-10),
    hold: arr(s.hold).filter((h) => isObj(h) && typeof h.cargo === "string" && nat(h.qty) != null && num(h.paid) != null).slice(-6),
    ...(cast.length ? { cast } : {}),
    ...(typeof s.ship === "string" && s.ship ? { ship: s.ship.slice(0, 18) } : {}),
    ...(ib ? { inbox: ib } : {}),
    pending: arr(s.pending).filter((p) => isObj(p) && num(p.at) != null && Array.isArray(p.lines) && p.lines.length > 0 && p.lines.every(okLine)).slice(0, PENDING),
    cool,
    storm: isObj(s.storm) && num(s.storm.until) != null ? { until: s.storm.until } : null,
    forecast: num(s.forecast),
    ...(typeof s.mystery === "string" ? { mystery: s.mystery } : {}),
  };
}

/** Lo que hay en el archivo de a bordo (la orden `archivo`), en líneas. */
export function archive(st, now) {
  const T = tongue(st.seed ?? 1), W = world(st.seed ?? 1);
  const learned = st.learned ?? [];
  const threads = st.threads ?? [];
  const out = [
    `ARCHIVO DE A BORDO · NAVE ${st.ship ?? "SIN REGISTRAR"} · ${st.credits ?? 0} CRÉDITOS · PUERTO: ${W.port}`,
    `LÉXICO ${learned.length} DE ${ROOTS} RAÍCES · ${(st.deduced ?? []).length} COMPUESTOS · ${st.found ?? 0} HALLAZGOS · ${threads.length} HILOS ABIERTOS`,
  ];
  const list = (label, items) => {
    let cur = [];
    for (const it of items) {
      if (cur.length && `${label}: ${[...cur, it].join(" · ")}`.length > 86) { out.push(`${label}: ${cur.join(" · ")}`); cur = []; }
      cur.push(it);
    }
    if (cur.length) out.push(`${label}: ${cur.join(" · ")}`);
  };
  for (const a of asks(st, now)) {
    out.push(`POR RESPONDER: ${a.from} · ${a.label} · PLAZO ${span(a.until - now)}`);
    if (a.quote) out.push(a.quote);
  }
  list("LÉXICO", learned.slice(-12).reverse().map((k) => `${wordOf(T, k)}=${meaning(k)}`));
  list("SUPOSICIONES", Object.entries(st.guess ?? {}).slice(-8).map(([k, g]) => `${wordOf(T, k)}=¿${meaning(g)}?`));
  list("ÚLTIMOS HALLAZGOS", (st.names ?? []).slice(-4).reverse());
  for (const t of threads) out.push(threadLine(t, now));
  for (const c of (st.closed ?? []).slice(-3).reverse()) out.push(`${c.what} · ${c.fate} ${since(now - c.at)}`);
  list("BODEGA", (st.hold ?? []).map((h) => `${h.qty} ${h.cargo}`));
  list("VIAJEROS", (st.cast ?? []).filter((c) => c.notes > 0).map((c) => `${c.name} (${c.notes}${c.at != null ? `, ${c.to != null ? `HACIA ${W.places[c.to]}` : `EN ${W.places[c.at]}`}` : ""})`));
  const pending = (st.pending ?? []).length + (st.inbox?.backlog?.length ?? 0);
  if (pending) out.push(pending === 1 ? "1 TRANSMISIÓN EN CAMINO" : `${pending} TRANSMISIONES EN CAMINO`);
  if (st.storm) out.push("TORMENTA DE INTERFERENCIAS EN CURSO");
  else if (st.forecast != null && st.forecast > now) out.push(`TORMENTA ANUNCIADA HACIA LAS ${hhmm(st.forecast)}`);
  return out.map((text, i) => line(short(text, 90), i ? "mid" : "fg", i ? 3600 : 4200));
}

function threadLine(t, now) {
  const d = t.data;
  if (t.kind === "baliza") return `BALIZA ${d.id} · ${(d.dist ?? 0).toFixed(2)} UA · ${d.reg ?? 1} REGISTROS · EL ÚLTIMO, ${since(now - (d.last ?? now))}`;
  if (t.kind === "expedicion") return `EXPEDICIÓN ${t.from} · JORNADA ${d.day} DE ${d.days} · HACIA ${d.to}`;
  if (t.kind === "eco") return `SEÑAL EN BUCLE · DESCIFRADO ${Math.round(d.k * 100)} %`;
  if (t.kind === "comercio" && t.step === 1) return `ENTREGA DE ${t.from} EN CAMINO · ${d.qty} CAJAS DE ${d.cargo}`;
  if (t.kind === "apuesta" && t.step === 1) return `APUESTA CON ${t.from} AL ${d.pick} · SIN RESULTADO AÚN`;
  if (t.kind === "clave" && t.step === 1) return `FRECUENCIA 0.0 · PRÓXIMA EMISIÓN A LAS ${hhmm(t.next)}`;
  return `${t.from} · ESPERANDO`;
}
