import { test } from "node:test";
import assert from "node:assert/strict";
import { rng, MIN, HOUR, hhmm } from "../lineas.js";
import { burst, loadState } from "../chatter.js";
import { gap, incoming, message, begin, answer, asks, askReplay, parseAnswer, archive, world, SERIALS } from "../mensajes.js";
import { tongue, wordOf } from "../lengua.js";

const snap = {
  spaces: ["Tienda", "Docs", "Claude"],
  agents: [
    { address: "t13", label: "Docs · Dónde nos quedamos", status: "working", mins: 4 },
    { address: "t8", label: "Claude · Layout", status: "idle", mins: null },
  ],
};
const T0 = new Date(2026, 11, 17, 10, 0).getTime();
const at = (now, sn = snap) => ({ ...sn, now, hour: new Date(now).getHours(), minute: new Date(now).getMinutes() });
const fresh = (seed = 1) => loadState(null, rng(seed));
const texts = (lines) => lines.map((l) => (l.frames ? l.frames.at(-1) : l.text));

/** Lo que llega de fuera con el reloj corriendo: [{ now, lines }]. */
function run(st, from, until, { every = 12e3, sn = snap, seed = 1, reply = null } = {}) {
  const r = rng(seed);
  const out = [];
  for (let now = from; now < until; now += every) {
    const lines = incoming(r, at(now, sn), st, now);
    if (lines) out.push({ now, lines });
    if (reply) for (const a of asks(st, now)) { const t = reply(a, st, now); if (t != null) answer(r, st, a.id, t, now); }
  }
  return out;
}
const flat = (runs) => runs.flatMap(({ now, lines }) => texts(lines).map((t) => ({ now, t })));
const KINDS = ["registro", "baliza", "comercio", "compra", "expedicion", "reloj", "bautizo", "apuesta", "clave", "ajena", "eco"];
/** Que no empiece ningún hilo nuevo: para seguir uno solo. */
const quiet = (st) => { for (const k of KINDS) st.cool[`h:${k}`] = T0 + 365 * 24 * HOUR; return st; };
/** Lo que llega hasta que aparece `re` (o se acaba el tiempo). */
const until = (st, from, re, hours = 24) => flat(run(st, from, from + hours * HOUR)).find(({ t }) => re.test(t));

// ---- el reloj de los mensajes

test("gap: rachas de minutos, silencios de horas y, lo normal, entre medias", () => {
  const r = rng(1);
  const day = Array.from({ length: 5000 }, () => gap(r, { ...snap, hour: 12 }) / MIN).sort((a, b) => a - b);
  const share = (f) => day.filter(f).length / day.length;
  assert.ok(share((m) => m <= 5) > 0.1 && share((m) => m <= 5) < 0.3, "rachas");
  assert.ok(share((m) => m >= 60) > 0.15 && share((m) => m >= 60) < 0.4, "silencios largos");
  const med = day[day.length / 2];
  assert.ok(med >= 10 && med <= 45, `mediana ${med}`);
  const night = Array.from({ length: 5000 }, () => gap(r, { ...snap, hour: 3 }) / MIN).sort((a, b) => a - b);
  assert.ok(night[2500] < med, "de madrugada llegan más");
});

test("los mensajes no llegan cada pocos segundos: unos pocos por hora y silencios largos", () => {
  const st = fresh(2);
  const runs = run(st, T0, T0 + 24 * HOUR);
  const perHour = runs.length / 24;
  assert.ok(perHour > 0.8 && perHour < 6, `${perHour.toFixed(1)} por hora`);
  const gaps = runs.slice(1).map((x, i) => (x.now - runs[i].now) / MIN);
  assert.ok(Math.max(...gaps) >= 45, `el mayor silencio: ${Math.max(...gaps)} min`);
  assert.ok(gaps.filter((g) => g < 1).length / gaps.length < 0.15, "pocos pegados");
});

test("búfer: lo que llegó con la ventana cerrada se avisa y se lee uno a uno, 4 como mucho", () => {
  const st = fresh(3);
  st.inbox = { next: T0, count: 5, backlog: [] };
  const r = rng(3);
  const now = T0 + 6 * HOUR;
  const head = texts(incoming(r, at(now), st, now));
  assert.match(head[0], /^[2-4] MENSAJES EN EL BÚFER · EL PRIMERO, HACE \d+ (MIN|H)( · \d+ SE PERDIERON)?$/);
  const n = Number(head[0][0]);
  const next = Array.from({ length: n }, (_, i) => texts(incoming(r, at(now + (i + 1) * 12e3), st, now + (i + 1) * 12e3)));
  assert.ok(next.filter((l) => /^BÚFER · RECIBIDO HACE/.test(l[0])).length >= n - 1, next.map((l) => l[0]).join(" | "));
  assert.equal(st.inbox.backlog.length, 0);
  assert.ok(st.inbox.next > now, "y el siguiente, más tarde");
});

// ---- responder

test("parseAnswer: cada pregunta acepta lo suyo", () => {
  assert.equal(parseAnswer("sino", "sí"), "SÍ");
  assert.equal(parseAnswer("sino", "Si"), "SÍ");
  assert.equal(parseAnswer("sino", "n"), "NO");
  assert.equal(parseAnswer("sino", "quizá"), null);
  assert.equal(parseAnswer("cifra", "7"), "7");
  assert.equal(parseAnswer("cifra", "0"), null);
  assert.equal(parseAnswer("cifras", "4 0 1 · 9"), "4019");
  assert.equal(parseAnswer("hora", "9:05"), "09:05");
  assert.equal(parseAnswer("hora", "25:00"), null);
  assert.equal(parseAnswer("opcion", "Rodear", ["cruzar", "rodear"]), "RODEAR");
  assert.equal(parseAnswer("opcion", "volar", ["cruzar", "rodear"]), null);
  assert.equal(parseAnswer("nombre", "Gaviota 2"), "GAVIOTA 2");
  assert.equal(parseAnswer("nombre", "x"), null);
  assert.equal(parseAnswer("nombre", "un nombre larguísimo de verdad"), null);
  assert.equal(parseAnswer("ajena", "Vehl"), "VEHL");
  assert.equal(parseAnswer("texto", "  aguantad, vamos  "), "AGUANTAD, VAMOS");
});

test("registro: el puerto pide el nombre de la nave; contestado, llega su respuesta y luego todos lo usan", () => {
  const st = fresh(4);
  const r = rng(4);
  const start = texts(begin("registro", r, at(T0), st, T0));
  assert.match(start[1], /IDENTIFÍQUESE/);
  assert.match(start[2], /^PARA RESPONDER ESCRIBE «responder» Y UN NOMBRE · QUEDAN 1 H$/);
  const [a] = asks(st, T0);
  assert.equal(a.want, "nombre");
  assert.equal(a.from, `CONTROL DE ${world(st.seed).port}`);
  const sent = texts(answer(r, st, a.id, "Gaviota", T0 + MIN));
  assert.match(sent[1], /^«GAVIOTA» · ENVIADO · RESPUESTA EN \d MIN COMO POCO$/);
  assert.equal(asks(st, T0 + MIN).length, 0, "ya no espera");
  const lag = Number(sent[1].match(/EN (\d) MIN/)[1]);
  const back = until(st, T0 + MIN, /REGISTRADA LA NAVE GAVIOTA/);
  assert.ok(back && back.now >= T0 + MIN + lag * MIN, "no antes de tiempo");
  assert.equal(st.ship, "GAVIOTA");
  const later = flat(run(st, T0 + 2 * HOUR, T0 + 4 * 24 * HOUR, { every: 30e3 })).map(({ t }) => t).join("\n");
  assert.match(later, /GAVIOTA/, "otros la nombran");
});

test("registro: sin respuesta en plazo, te anotan con un número", () => {
  const st = fresh(5);
  begin("registro", rng(5), at(T0), st, T0);
  const got = until(st, T0, /SIN RESPUESTA\. QUEDA ANOTADA COMO N-[0-9A-F]{4}/, 3);
  assert.ok(got && got.now >= T0 + HOUR);
  assert.match(st.ship, /^N-[0-9A-F]{4}$/);
});

test("askReplay: lo que espera respuesta se puede volver a leer, con quién, lo que dijo y el plazo que queda", () => {
  const st = fresh(22);
  const r = rng(22);
  begin("reloj", r, at(T0), st, T0);
  const [a] = asks(st, T0 + 5 * MIN);
  assert.match(a.quote, /^«.*¿QUÉ HORA TIENES\? MI RELOJ SE HA PARADO»$/);
  assert.equal(a.at, T0);
  const again = texts(askReplay(st, T0 + 5 * MIN));
  assert.equal(again[0], `PENDIENTE · ${a.from} · HACE 5 MIN`);
  assert.ok(again.includes(a.quote));
  assert.match(again.at(-1), /^PARA RESPONDER ESCRIBE «responder» Y LA HORA \(14:30\) · QUEDAN \d+ MIN$/);
  assert.equal(askReplay(st, T0 + 5 * MIN).at(-1).ask, a.id, "un clic en ella abre responder");
  // Lo apuntado sobrevive a un reinicio, y la clave repite sus cifras.
  const back = loadState(JSON.parse(JSON.stringify(st)), rng(1));
  assert.deepEqual(asks(back, T0 + 5 * MIN)[0].quote, a.quote);
  const key = fresh(23);
  begin("clave", rng(23), at(T0), key, T0);
  assert.ok(texts(askReplay(key, T0 + MIN)).some((t) => /^\d( · \d)+ … REPITO$/.test(t)));
  assert.deepEqual(texts(askReplay(fresh(1), T0)), ["NADIE ESPERA RESPUESTA"]);
});

test("answer: lo que no vale no cierra la pregunta; fuera de plazo o sin pregunta, nada", () => {
  const st = fresh(6);
  const r = rng(6);
  begin("apuesta", r, at(T0), st, T0);
  const [a] = asks(st, T0);
  assert.match(texts(answer(r, st, a.id, "doce", T0))[0], /^NO VALE · ESPERAN UNA CIFRA$/);
  assert.equal(asks(st, T0).length, 1, "sigue abierta");
  assert.match(texts(answer(r, st, a.id, "3", a.until + 1))[0], /^PLAZO VENCIDO/);
  assert.equal(asks(st, a.until + 1).length, 0, "fuera de plazo ya no sale");
  assert.equal(texts(answer(r, st, "nada", "3", T0))[0], "NADIE ESPERA ESA RESPUESTA");
});

test("comercio: sin saldo no hay trato; con saldo, se paga, llega a la bodega y alguien lo quiere comprar", () => {
  const poor = fresh(7);
  begin("comercio", rng(7), at(T0), poor, T0);
  answer(rng(7), poor, asks(poor, T0)[0].id, "sí", T0 + MIN);
  assert.ok(until(poor, T0 + MIN, /NO TE LLEGA/, 1));
  assert.equal(poor.credits, 0);

  for (let seed = 1; seed < 40; seed++) {
    const st = fresh(seed);
    st.credits = 5000;
    begin("comercio", rng(seed), at(T0), st, T0);
    const price = st.threads[0].data.price;
    answer(rng(seed), st, asks(st, T0)[0].id, "si", T0 + MIN);
    const ev = flat(run(st, T0 + MIN, T0 + 6 * HOUR, { seed }));
    assert.ok(ev.some(({ t }) => t === `−${price} CRÉDITOS · SALDO ${5000 - price}`), ev.map(({ t }) => t).join(" | "));
    if (!ev.some(({ t }) => / EN LA BODEGA$/.test(t))) continue; // estafa: el contenedor llegó vacío
    assert.equal(st.hold.length, 1);
    const r = rng(seed);
    begin("compra", r, at(T0 + 7 * HOUR), st, T0 + 7 * HOUR);
    const offer = st.threads.find((t) => t.kind === "compra").data.offer;
    answer(r, st, asks(st, T0 + 7 * HOUR)[0].id, "sí", T0 + 7 * HOUR);
    assert.ok(until(st, T0 + 7 * HOUR, new RegExp(`^\\+${offer} CRÉDITOS · SALDO ${5000 - price + offer}$`), 2));
    assert.equal(st.hold.length, 0);
    return;
  }
  assert.fail("ninguna entrega llegó");
});

test("clave: si repites las cifras, dice a qué hora vuelve y vuelve a esa hora", () => {
  const st = fresh(8);
  const r = rng(8);
  const start = begin("clave", r, at(T0), st, T0);
  const dictated = start.find((l) => l.frames).frames.at(-2).replace(/ · /g, "");
  const th = st.threads[0];
  assert.equal(dictated, th.data.digits);
  answer(r, st, asks(st, T0)[0].id, dictated.split("").join(" "), T0 + MIN);
  const ok = until(st, T0 + MIN, /CLAVE ACEPTADA\. PRÓXIMA EMISIÓN A LAS (\d\d:\d\d)/, 1);
  assert.ok(ok);
  const hh = ok.t.match(/(\d\d:\d\d)/)[1];
  const emit = until(st, ok.now, /^EMISIÓN DE LAS/, 8);
  assert.equal(emit.t, `EMISIÓN DE LAS ${hh} · FRECUENCIA 0.0`);
  assert.equal(hhmm(emit.now), hh);

  const wrong = fresh(9);
  begin("clave", rng(9), at(T0), wrong, T0);
  answer(rng(9), wrong, asks(wrong, T0)[0].id, "1", T0 + MIN);
  assert.equal(asks(wrong, T0 + MIN).length, 1, "con una cifra no vale");
  answer(rng(9), wrong, asks(wrong, T0)[0].id, "999999999", T0 + MIN);
  assert.ok(until(wrong, T0 + MIN, /«CLAVE ERRÓNEA»/, 1));
});

test("lengua ajena: si contestas con su sí te entienden y te enseñan una palabra; si no, no", () => {
  const st = fresh(10);
  const T = tongue(st.seed);
  begin("ajena", rng(10), at(T0), st, T0);
  const before = st.learned.length;
  answer(rng(10), st, asks(st, T0)[0].id, wordOf(T, "f:SÍ"), T0 + MIN);
  const got = until(st, T0 + MIN, /^TE HAN ENTENDIDO · TE ENSEÑAN: [A-Z]+ = .+$/, 1);
  assert.ok(got);
  assert.equal(st.learned.length, before + 1);

  // Tab ofrece siempre sus dos palabras para sí y no, con lo que sabes de ellas.
  const q = fresh(30);
  q.learned.push("f:SÍ");
  begin("ajena", rng(30), at(T0), q, T0);
  const [p] = asks(q, T0);
  assert.deepEqual([...p.options].sort(), [wordOf(tongue(q.seed), "f:SÍ"), wordOf(tongue(q.seed), "f:NO")].map((w) => w.toLowerCase()).sort());
  assert.equal(p.glosses[p.options.indexOf(wordOf(tongue(q.seed), "f:SÍ").toLowerCase())], "es sí");

  const other = fresh(11);
  begin("ajena", rng(11), at(T0), other, T0);
  answer(rng(11), other, asks(other, T0)[0].id, "hola", T0 + MIN);
  assert.ok(until(other, T0 + MIN, /NO TE ENTIENDEN$/, 1));
});

test("expedición: informa por jornadas durante días, pregunta a mitad y, si nadie contesta, decide sola", () => {
  const st = fresh(12);
  begin("expedicion", rng(12), at(T0), st, T0);
  quiet(st);
  const ship = st.threads[0].from;
  const ev = flat(run(st, T0, T0 + 6 * 24 * HOUR, { every: MIN })).filter(({ t }) => t.startsWith(`EXPEDICIÓN ${ship}`) || /RODEAMOS|CRUZAMOS|LLEGAMOS|SEÑAL DE/.test(t));
  const days = ev.map(({ t }) => t.match(/JORNADA (\d+)/)?.[1]).filter(Boolean).map(Number);
  for (let i = 1; i < days.length; i++) assert.ok(days[i] >= days[i - 1], days.join(","));
  // «NADIE CONTESTA. CRUZAMOS», o su final si la señal cortó el principio.
  assert.ok(ev.some(({ t }) => /CONTESTA\. (CRUZAMOS|LO RODEAMOS)»$/.test(t)), ev.map(({ t }) => t).join(" | "));
  assert.ok(ev.some(({ t }) => /LLEGADA|SIN NOTICIAS/.test(t)));
  assert.ok(st.closed.some((c) => c.what === `EXPEDICIÓN ${ship}`));
  const span = ev.at(-1).now - ev[0].now;
  assert.ok(span > 12 * HOUR, "dura días, no minutos");
});

test("señal en bucle: cada escucha destapa más, horas después, hasta leerse entera", () => {
  const st = fresh(13);
  const first = texts(begin("eco", rng(13), at(T0), st, T0))[1];
  quiet(st);
  const ev = flat(run(st, T0, T0 + 2 * 24 * HOUR, { every: MIN }));
  const loops = [first, ...ev.filter((_, i) => /^SEÑAL EN BUCLE · ESCUCHA \d+$/.test(ev[i - 1]?.t ?? "")).map(({ t }) => t)];
  assert.ok(loops.length >= 3, loops.join(" | "));
  const hidden = loops.map((t) => [...t].filter((c) => c === "█").length);
  for (let i = 1; i < hidden.length; i++) assert.ok(hidden[i] < hidden[i - 1], hidden.join(","));
  assert.equal(hidden.at(-1), 0);
  // Lo destapado no cambia: cada letra visible sigue en su sitio.
  const end = loops.at(-1);
  for (const t of loops) [...t].forEach((c, i) => { if (c !== "█") assert.equal(c, end[i]); });
});

test("baliza: con respuesta, el acuse tarda la ida y vuelta de la luz y repite lo que dijiste", () => {
  const st = fresh(14);
  for (let seed = 1; ; seed++) {
    begin("baliza", rng(seed), at(T0), st, T0);
    if (asks(st, T0).length) break;
    st.threads = [];
    st.pending = [];
  }
  const th = st.threads[0];
  answer(rng(1), st, asks(st, T0)[0].id, "aguantad", T0 + MIN);
  const ack = until(st, T0 + MIN, /«HEMOS RECIBIDO: AGUANTAD\./, 2);
  assert.ok(ack);
  assert.ok(ack.now - (T0 + MIN) >= th.data.lag * MIN, "no antes que la luz");
  assert.equal(th.data.lag, Math.max(1, Math.round(2 * th.data.dist * 8.3)));
});

test("baliza: vuelve a emitir horas después y acaba rescatada o apagada; 3 abiertas como mucho", () => {
  const st = fresh(15);
  const ev = flat(run(st, T0, T0 + 5 * 24 * HOUR, { every: MIN }));
  assert.ok(ev.some(({ t }) => /^BALIZA [A-Z]-[0-9A-F]{4} · REGISTRO [2-9] · EL ANTERIOR, HACE \d+ (MIN|H|DÍAS)$/.test(t)));
  assert.ok(ev.some(({ t }) => /TRIPULACIÓN RESCATADA|SIN ENERGÍA · ÚLTIMA EMISIÓN/.test(t)));
  assert.ok(st.threads.filter((t) => t.kind === "baliza").length <= 3);
  assert.ok(st.closed.some((c) => /^BALIZA /.test(c.what)));
});

test("viajeros: los de siempre cuentan su ruta en orden (salen, van de camino, llegan)", () => {
  const st = fresh(16);
  const ev = flat(run(st, T0, T0 + 14 * 24 * HOUR, { every: 2 * MIN }));
  const where = new Map(); // viajero → destino al que dijo que iba
  const lost = new Set();  // de quién se cortó una nota: no se sabe dónde está
  let checked = 0;
  ev.forEach(({ t }, i) => {
    const who = t.match(/^NOTA (?:\d+ )?DE ([A-Z]+)(?: ·|$)/)?.[1];
    if (!who || !st.cast.some((c) => c.name === who)) return;
    const body = ev[i + 1]?.t ?? "";
    if (body.endsWith("SEÑAL PERDIDA")) { lost.add(who); where.delete(who); return; }
    if (lost.has(who)) {
      if (/^«(SALGO DE|SIGO EN) /.test(body)) lost.delete(who);
      else return;
    }
    const going = where.get(who);
    let m;
    if ((m = body.match(/^«SALGO DE (.+) HACIA (.+?)\. /))) { assert.equal(going, undefined, `${who} ya iba a ${going}`); where.set(who, m[2]); checked++; }
    else if ((m = body.match(/^«DE CAMINO A (.+?)\. /))) { assert.equal(m[1], going, `${who}: ${body}`); checked++; }
    else if ((m = body.match(/^«(?:YA ESTOY EN|LLEGUÉ A) (.+?)\. /))) { assert.equal(m[1], going, `${who}: ${body}`); where.delete(who); checked++; }
    else if ((m = body.match(/^«SIGO EN (.+?)\. /))) { assert.equal(going, undefined, `${who} iba de camino`); checked++; }
  });
  assert.ok(checked > 10, `notas con ruta: ${checked}`);
});

// ---- mensajes sueltos

const MYST = /ORIGEN DESCONOCIDO|SIN IDENTIFICAR|NO REGISTRADA/;

test("misterio: raro de día, bastante más de madrugada", () => {
  const rate = (hour) => {
    const st = { seq: 1 };
    let hits = 0;
    for (let s = 1; s <= 6000; s++) if (burst({ ...snap, hour }, rng(s), st).some((l) => MYST.test(l.text))) hits++;
    return hits / 6000;
  };
  const day = rate(15), night = rate(3);
  assert.ok(day > 0.002 && day < 0.03, `día ${day}`);
  assert.ok(night > day * 3, `noche ${night} vs día ${day}`);
});

test("misterio: tiembla, se cierra, no se repite seguido y a veces sabe cosas reales", () => {
  const st = { seq: 1 };
  const sn = { ...snap, hour: 3, agents: [...snap.agents, { address: "t9", label: "Docs · Guía", status: "working", mins: 3, up: 200 }] };
  const ms = [];
  for (let s = 1; s <= 40000 && ms.length < 300; s++) {
    const b = message(rng(s), sn, st, null);
    if (MYST.test(b[0].text)) ms.push(b);
  }
  assert.ok(ms.length > 100);
  for (const b of ms) {
    assert.ok(b.some((l) => l.haunt));
    assert.match(b.at(-1).text, /CERRADA|BORRADO|PERDIDA|SILENCIO/);
  }
  const bodies = ms.map((b) => b.find((l) => l.haunt && !l.frames)?.text ?? null);
  for (let i = 1; i < bodies.length; i++) if (bodies[i] && bodies[i - 1]) assert.notEqual(bodies[i], bodies[i - 1]);
  const text = ms.flat().map((l) => [l.text, ...(l.frames ?? [])].join(" ")).join("\n");
  assert.match(text, /03:\d\d/);
  assert.match(text, /TIENDA|DOCS|CLAUDE/);
  assert.match(text, /CUENTO 4 AGENTES\. DEBERÍAN SER 3\./);
  assert.match(text, /t9 LLEVA 3 H EN LÍNEA|DOCS · GUÍA NO DESCANSA/);
  assert.ok(ms.flat().some((l) => l.frames && /^\d( · \d)*$/.test(l.frames[0])), "alguna estación de números");
});

test("emisiones por entregas: cada historia en orden, luego la siguiente, y vuelta a empezar", () => {
  const st = { seq: 1 };
  const all = SERIALS.flatMap(([, parts]) => parts);
  const got = [];
  for (let s = 1; s <= 60000 && got.length < all.length + 2; s++) {
    for (const l of message(rng(s), { ...snap, hour: 3 }, st, null)) if (all.includes(l.text)) got.push(l.text);
  }
  assert.deepEqual(got.slice(0, all.length), all);
  assert.equal(got[all.length], all[0]);
});

test("sin reloj: solo mensajes sueltos y el principio de una baliza, nunca preguntas", () => {
  const st = { seq: 1 };
  for (let s = 1; s <= 3000; s++) {
    const b = message(rng(s), snap, st, null);
    assert.ok(b.length >= 1 && b.length <= 6);
    assert.ok(b.every((l) => !l.ask && !/^PARA RESPONDER/.test(l.text)), texts(b).join(" | "));
  }
  assert.equal((st.threads ?? []).length, 0);
});

// ---- tiempo de la señal

test("previsión: la tormenta anunciada llega a su hora, y antes ninguna por sorpresa", () => {
  const st = fresh(17);
  st.forecast = T0 + 40 * MIN;
  const ev = flat(run(st, T0, T0 + 2 * HOUR, { sn: { ...snap, agents: ["a", "b", "c"].map((x) => ({ address: x, label: x, status: "working" })) } }));
  const storms = ev.filter(({ t }) => /^TORMENTA DE INTERFERENCIAS/.test(t));
  assert.equal(storms.length, 1);
  assert.match(storms[0].t, /LA ANUNCIADA/);
  assert.ok(storms[0].now >= T0 + 40 * MIN && storms[0].now < T0 + 41 * MIN);
});

test("tormentas: de 2 a 6 min, unas pocas al día y 2 h de calma como poco entre una y otra", () => {
  const st = fresh(18);
  st.forecast = null;
  const ev = flat(run(st, T0, T0 + 6 * 24 * HOUR));
  const starts = ev.filter(({ t }) => /^TORMENTA DE INTERFERENCIAS( · LA ANUNCIADA)? · SEÑAL/.test(t));
  const ends = ev.filter(({ t }) => /^INTERFERENCIAS DISIPADAS/.test(t)).map(({ now }) => now);
  assert.ok(starts.length >= 3 && starts.length <= 6 * 8, `tormentas: ${starts.length}`);
  for (let i = 0; i < ends.length; i++) {
    const d = (ends[i] - starts[i].now) / MIN;
    assert.ok(d >= 2 && d <= 7, `duró ${d} min`);
    // Las anunciadas llegan a su hora; las de sorpresa respetan la calma.
    if (starts[i + 1] && !/LA ANUNCIADA/.test(starts[i + 1].t)) assert.ok(starts[i + 1].now - ends[i] >= 2 * HOUR - MIN);
  }
});

test("señal imperfecta: un mensaje cortado se recupera de 1 a 5 min después", () => {
  const st = fresh(19);
  const ev = flat(run(st, T0, T0 + 6 * 24 * HOUR, { every: 20e3 }));
  const cuts = ev.filter(({ t }) => /…» · SEÑAL PERDIDA$/.test(t));
  const backs = ev.filter(({ t }) => t === "FRAGMENTO RECUPERADO · REENVÍO AUTOMÁTICO");
  assert.ok(cuts.length > 3, `cortes: ${cuts.length}`);
  for (const b of backs) assert.match(ev[ev.indexOf(b) + 1].t, /^«…/);
  const end = ev.at(-1).now;
  for (const c of cuts) {
    if (end - c.now < 6 * MIN) continue;
    assert.ok(backs.some((b) => b.now - c.now >= MIN && b.now - c.now <= 6 * MIN), `sin recuperar: ${c.t}`);
  }
});

// ---- archivo y memoria

test("archivo: nave, saldo, léxico, preguntas abiertas e hilos, en líneas que caben", () => {
  const st = fresh(20);
  run(st, T0, T0 + 3 * 24 * HOUR, { every: MIN });
  begin("reloj", rng(1), at(T0 + 3 * 24 * HOUR), st, T0 + 3 * 24 * HOUR);
  const text = archive(st, T0 + 3 * 24 * HOUR).map((l) => l.text);
  assert.match(text[0], /^ARCHIVO DE A BORDO · NAVE \S+ · \d+ CRÉDITOS · PUERTO: PUERTO [A-Z]+$/);
  assert.match(text[1], new RegExp(`^LÉXICO ${st.learned.length} DE \\d+ RAÍCES · \\d+ COMPUESTOS · \\d+ HALLAZGOS · ${st.threads.length} HILOS ABIERTOS$`));
  assert.ok(text.some((t) => /^POR RESPONDER: [A-Z]+ · LA HORA \(HH:MM\) · PLAZO \d+ MIN$/.test(t)), text.join("\n"));
  for (const t of text) assert.ok(t.length <= 90, t);
  assert.deepEqual(texts(archive(fresh(1), T0)).length, 2, "vacío, solo la cabecera");
});

test("loadState: lo de antes de los hilos se adapta y lo que no se entiende se descarta", () => {
  const st = loadState({
    seq: 900, station: 4, found: 12, learned: ["VEHL", "n:SEÑAL", "n:SEÑAL", 7], guess: { "n:LUZ": "n:NADA", "v:VER": "v:OÍR" },
    beacons: [{ id: "K-0001", dist: 0.4, step: 2, at: 1, last: 2, next: 3 }, { id: 5 }],
    closed: [{ id: "R-1234", fate: "rescatada", at: 5 }],
    threads: [{ id: "x", kind: "inventado", step: 0, next: 1, from: "A", data: {}, ask: null }, { id: "y", kind: "reloj", step: 0, next: 1, from: "B", data: {}, ask: { want: "hora", until: 9 } }, { id: "z", kind: "reloj", step: 0, next: 1, from: "C", data: {}, ask: { want: "magia", until: 9 } }],
    ship: "GAVIOTA", credits: 300, seed: 42, hold: [{ cargo: "SAL", qty: 3, paid: 30 }, { cargo: 1 }],
  }, rng(2));
  assert.equal(st.seed, 42, "la misma lengua y el mismo mundo");
  assert.deepEqual(st.learned, ["n:SEÑAL"], "las palabras de la lengua vieja no valen");
  assert.deepEqual(st.guess, { "v:VER": "v:OÍR" });
  assert.deepEqual(st.threads.map((t) => t.id), ["y", "baliza-K-0001"]);
  assert.equal(st.threads[1].data.reg, 2);
  assert.deepEqual(st.closed, [{ what: "BALIZA R-1234", fate: "RESCATADA", at: 5 }]);
  assert.equal(st.ship, "GAVIOTA");
  assert.equal(st.credits, 300);
  assert.deepEqual(st.hold, [{ cargo: "SAL", qty: 3, paid: 30 }]);
  assert.equal(st.station, 4);
  assert.ok(Number.isInteger(loadState(null, rng(1)).seed), "sin nada, semilla nueva");
});

test("con reloj, cada ráfaga que llega de fuera cabe: de 1 a 6 líneas de 90 caracteres", () => {
  const st = fresh(21);
  const runs = run(st, T0, T0 + 10 * 24 * HOUR, { every: 30e3, reply: (a, _st, now) => (now % 3 ? null : a.options[0] ?? "7") });
  assert.ok(runs.length > 100);
  for (const { lines } of runs) {
    assert.ok(lines.length >= 1 && lines.length <= 6, texts(lines).join(" | "));
    for (const l of lines) {
      assert.ok(l.text.length > 0 && l.text.length <= 90, l.text);
      for (const f of l.frames ?? []) assert.ok(f.length <= 90, f);
    }
  }
});
