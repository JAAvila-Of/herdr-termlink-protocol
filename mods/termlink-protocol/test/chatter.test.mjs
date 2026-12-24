import { test } from "node:test";
import assert from "node:assert/strict";
import { rng, burst, eventLine, awayLine, reveal, typeDelay, pauseAfter, glitch, noiseFrames, latestActivity, dueActivity, ACTIVITY_GAP, AGENT_GAP, activityLine, nodeLines, historyText, loadState, memoryOf, shouldSave, since } from "../chatter.js";

const snap = {
  spaces: ["Tienda", "Docs", "Claude"],
  agents: [
    { address: "t13", label: "Docs · Dónde nos quedamos", status: "working", mins: 4 },
    { address: "t8", label: "Claude · Layout", status: "idle", mins: null },
  ],
};

test("rng: misma semilla, misma secuencia; siempre en [0, 1)", () => {
  const a = rng(7), b = rng(7);
  for (let i = 0; i < 50; i++) {
    const x = a();
    assert.equal(x, b());
    assert.ok(x >= 0 && x < 1);
  }
});

test("burst: de 1 a 6 líneas con texto, tono y tiempo de lectura", () => {
  for (let s = 1; s <= 200; s++) {
    const st = { seq: 100 };
    const lines = burst(snap, rng(s), st);
    assert.ok(lines.length >= 1 && lines.length <= 6, `semilla ${s}: ${lines.length}`);
    for (const l of lines) {
      assert.equal(typeof l.text, "string");
      assert.ok(l.text.length > 0 && l.text.length <= 90, l.text);
      assert.ok(["fg", "mid", "dim", "blocked"].includes(l.tone));
      assert.ok(l.hold >= 400);
    }
  }
});

test("burst: los paquetes llevan número creciente, nunca repetido", () => {
  const st = { seq: 400 };
  const nums = [];
  for (let s = 1; s <= 300; s++) for (const l of burst(snap, rng(s), st)) {
    const m = l.text.match(/#(\d{4})/);
    if (m) nums.push(Number(m[1]));
  }
  assert.ok(nums.length > 5, "debería haber paquetes");
  for (let i = 1; i < nums.length; i++) assert.ok(nums[i] > nums[i - 1], `${nums[i - 1]} → ${nums[i]}`);
});

test("burst: a veces nombra terminales y proyectos reales", () => {
  const all = [];
  for (let s = 1; s <= 300; s++) all.push(...burst(snap, rng(s), { seq: 1 }).map((l) => l.text));
  const text = all.join("\n");
  assert.match(text, /t13/);
  assert.match(text, /Docs/);
});

test("burst: funciona sin agentes ni proyectos", () => {
  for (let s = 1; s <= 100; s++) assert.ok(burst({ spaces: [], agents: [] }, rng(s), { seq: 1 }).length >= 1);
});

test("eventLine: anuncia lo que pasa de verdad, el bloqueo en rojo", () => {
  assert.deepEqual(
    { text: eventLine("Docs · Dónde", "done").text, tone: eventLine("Docs · Dónde", "done").tone },
    { text: "ENTRANTE ▸ Docs · Dónde · HECHO.", tone: "fg" },
  );
  assert.equal(eventLine("Docs · Dónde", "blocked").tone, "blocked");
  assert.match(eventLine("Docs · Dónde", "blocked").text, /ESPERA RESPUESTA/);
  assert.equal(eventLine("x", "idle"), null);
});

test("reveal: lo escrito se ve, el rastro es basura y los espacios se respetan", () => {
  const r = rng(3);
  assert.equal(reveal("CANAL 07", 8, 3, r), "CANAL 07");
  assert.equal(reveal("CANAL 07", 0, 3, r), "");
  const out = reveal("CANAL 07", 7, 3, r);
  assert.equal(out.length, 7);
  assert.equal(out.slice(0, 4), "CANA");
  assert.equal(out[5], " ");
  assert.notEqual(out.slice(4), "L 0");
});

test("typeDelay y pauseAfter: teletipo rápido, pausa en la puntuación y silencios cortos", () => {
  const r = rng(9);
  for (let i = 0; i < 100; i++) {
    const d = typeDelay("A", r);
    assert.ok(d >= 6 && d <= 40, String(d));
  }
  assert.ok(typeDelay(".", rng(1)) >= 60);
  let back = 0;
  for (let i = 0; i < 300; i++) {
    const p = pauseAfter(r);
    assert.ok(p === 0 || (p >= 1500 && p <= 6000), String(p));
    if (p === 0) back++;
  }
  assert.ok(back > 30 && back < 150, `ráfagas seguidas: ${back}`);
});

const all = (n = 400) => {
  const st = { seq: 1 };
  const out = [];
  for (let s = 1; s <= n; s++) out.push(...burst(snap, rng(s), st));
  return out;
};

test("frames: las líneas animadas traen fotogramas válidos y un ritmo", () => {
  const anim = all().filter((l) => l.frames);
  assert.ok(anim.length > 40, `animadas: ${anim.length}`);
  for (const l of anim) {
    // La lengua ajena: glifos y una palabra por fotograma; con dos palabras, 3.
    assert.ok(l.frames.length >= (l.remote ? 3 : 4), l.text);
    // Hasta 500 ms: la estación de números dicta despacio a propósito.
    assert.ok(l.every >= 30 && l.every <= 500, String(l.every));
    for (const f of l.frames) assert.ok(typeof f === "string" && f.length > 0 && f.length <= 90, f);
  }
});

test("progreso: avanza sin retroceder y acaba en 100 % o en fallo", () => {
  const bars = all().filter((l) => l.frames?.some((f) => /\d+%/.test(f)));
  assert.ok(bars.length > 5);
  for (const l of bars) {
    const pct = l.frames.map((f) => f.match(/(\d+)%/)).filter(Boolean).map((m) => Number(m[1]));
    for (let i = 1; i < pct.length; i++) assert.ok(pct[i] >= pct[i - 1], pct.join(","));
    assert.match(l.frames[l.frames.length - 1], /100% OK|FALLO/);
    // El fallo no se anuncia antes de tiempo: la barra avanza en tono normal y
    // solo el último fotograma se pone rojo.
    assert.equal(l.tone, "mid");
    assert.equal(l.endTone, /FALLO/.test(l.frames[l.frames.length - 1]) ? "blocked" : undefined);
  }
});

test("medidores: solo ▰▱, que la letra dibuja bien (▁▂▃ salen con huecos)", () => {
  // █ sí se dibuja bien (es el cursor de la cabecera): lo usan los tachones.
  for (const l of all()) for (const t of [l.text, ...(l.frames ?? [])]) assert.doesNotMatch(t, /[▁▂▃▄▅▆▇]/, t);
});

test("barrido y volcado: muchos fotogramas rápidos y un final que se queda", () => {
  const fast = all().filter((l) => l.text === "BARRIDO DE FRECUENCIAS" || l.text === "VOLCANDO MEMORIA…");
  for (const l of fast) assert.ok(l.every <= 90, String(l.every));
  assert.ok(fast.length > 5);
  for (const l of fast) assert.ok(l.frames.length >= 8);
  assert.ok(fast.some((l) => /ENGANCHADO|VOLCADO COMPLETO/.test(l.frames[l.frames.length - 1])));
});

test("glitch: cambia de 1 a 3 letras por basura, nunca los espacios", () => {
  const txt = "escribe un comando (ir a, nueva terminal)";
  for (let s = 1; s <= 50; s++) {
    const g = glitch(txt, rng(s));
    assert.equal(g.length, txt.length);
    const diff = [...txt].filter((ch, i) => ch !== g[i]).length;
    assert.ok(diff >= 1 && diff <= 3, String(diff));
    [...txt].forEach((ch, i) => { if (ch === " ") assert.equal(g[i], " "); });
  }
});

test("noiseFrames: el flujo corre un paso a la izquierda por fotograma y muta poco", () => {
  const fr = noiseFrames(48, rng(5));
  assert.equal(fr.length, 48);
  for (const f of fr) assert.equal([...f].length, 48);
  for (let i = 1; i < fr.length; i++) {
    const prev = [...fr[i - 1]], cur = [...fr[i]];
    const moved = [...prev.slice(1), prev[0]];
    const diff = cur.filter((ch, k) => ch !== moved[k]).length;
    assert.ok(diff <= 3, `fotograma ${i}: ${diff} cambios`);
  }
  // Mismo largo y semilla, mismos fotogramas: no reinicia la animación al redibujar.
  assert.deepEqual(noiseFrames(48, rng(5)), fr);
});

const who = (address, status, label = address) => ({ address, status, label });

test("awayLine: al volver, lo que terminó y quién te espera, con lo que tardaste", () => {
  const before = new Map([["t1", "working"], ["t2", "working"], ["t3", "blocked"]]);
  const l = awayLine(before, [who("t1", "done", "Docs · Guía"), who("t2", "blocked", "Web · API"), who("t3", "blocked")], 12 * 60e3);
  assert.equal(l.text, "MIENTRAS NO ESTABAS (12 MIN) · Docs · Guía TERMINÓ · 2 TE ESPERAN");
  assert.equal(l.tone, "blocked");
  const l2 = awayLine(before, [who("t1", "done"), who("t2", "done"), who("t3", "idle")], 3 * 60e3);
  assert.equal(l2.text, "MIENTRAS NO ESTABAS (3 MIN) · 2 TERMINARON");
  assert.equal(l2.tone, "fg");
});

test("awayLine: nada si fue un momento o si nada cambió que te importe", () => {
  const before = new Map([["t1", "working"]]);
  assert.equal(awayLine(before, [who("t1", "done")], 60e3), null);
  assert.equal(awayLine(before, [who("t1", "working")], 30 * 60e3), null);
  assert.equal(awayLine(new Map([["t1", "done"]]), [who("t1", "done")], 30 * 60e3), null);
});

// ---- lo que dicen los agentes

const labels = new Map([["t1", "Tienda · Carrito"], ["t2", "Docs · Guía"], ["t3", "Infra · Staging"]]);
const labelOf = (a) => labels.get(a) ?? null;
const reports = [
  { address: "t1", msg: "Leyendo src/carrito.ts", state: "working", at: 100 },
  { address: "t2", msg: "  Escribiendo\nla guía  ", state: "working", at: 300 },
  { address: "t3", msg: "¿Aplico el plan?", state: "blocked", at: 200 },
  { address: "t9", msg: "una shell sin agente", state: "working", at: 400 },
  { address: "t1b", msg: "", state: "working", at: 500 },
];

test("latestActivity: primero quien trabaja o espera, luego por lo reciente; en una línea y solo agentes con algo que decir", () => {
  const terminado = latestActivity([{ address: "t1", msg: "listo", state: "done", at: 900 }, { address: "t2", msg: "leyendo", state: "working", at: 10 }], labelOf);
  assert.deepEqual(terminado.map((a) => a.address), ["t2", "t1"]);
  const list = latestActivity(reports, labelOf);
  assert.deepEqual(list.map((a) => a.address), ["t2", "t3", "t1"]);
  assert.equal(list[0].msg, "Escribiendo la guía");
  assert.equal(list[0].label, "Docs · Guía");
  assert.equal(latestActivity([{ address: "t1", msg: "x".repeat(300), at: 1 }], labelOf)[0].msg.length, 160);
});

test("dueActivity: uno cada ACTIVITY_GAP, cada agente cada AGENT_GAP, y lo último que dijo", () => {
  const list = latestActivity(reports, labelOf); // t2, t3, t1
  const now = 1_000_000;
  assert.equal(dueActivity(list, new Map(), now, now - 1000), null, "demasiado pronto tras otro");
  assert.equal(dueActivity(list, new Map(), now, 0).address, "t2", "el más relevante primero");
  const shown = new Map([["t2", { msg: "otra cosa", at: now - 10_000 }], ["t3", { msg: "¿Aplico el plan?", at: 0 }]]);
  assert.equal(dueActivity(list, shown, now, 0).address, "t1", "t2 habló hace poco y t3 no cambió");
  shown.set("t2", { msg: "otra cosa", at: now - AGENT_GAP });
  assert.equal(dueActivity(list, shown, now, now - ACTIVITY_GAP).address, "t2");
  const all = new Map(list.map((x) => [x.address, { msg: x.msg, at: 0 }]));
  assert.equal(dueActivity(list, all, now, 0), null, "nada nuevo");
});

test("activityLine: proyecto · tarea › mensaje, rojo si espera, apagada si ya no trabaja, y real", () => {
  const [docs, infra] = latestActivity(reports, labelOf);
  const l = activityLine(docs);
  assert.equal(l.text, "Docs · Guía › Escribiendo la guía");
  assert.equal(l.tone, "fg");
  assert.equal(l.real, true);
  assert.equal(l.hold, 5000);
  assert.equal(l.address, "t2");
  assert.equal(activityLine(infra).tone, "blocked");
  assert.equal(activityLine({ ...docs, state: "done" }).tone, "mid");
});

// ---- secuencias con datos reales, ritmo, nodos e historial

const lines = (sn, n = 600, st = { seq: 1 }) => {
  const out = [];
  for (let k = 1; k <= n; k++) out.push(...burst(sn, rng(k), st));
  return out;
};

test("persistente: un bloqueo de 5 min o más se recuerda, en rojo y con su dirección", () => {
  const sn = { ...snap, agents: [{ address: "t3", label: "Infra · Staging", status: "blocked", mins: 12 }] };
  const hits = lines(sn).filter((l) => /SEÑAL PERSISTENTE/.test(l.text));
  assert.ok(hits.length > 10);
  assert.equal(hits[0].text, "SEÑAL PERSISTENTE ▸ Infra · Staging · 12 MIN ESPERANDO RESPUESTA");
  assert.equal(hits[0].tone, "blocked");
  assert.equal(hits[0].address, "t3");
  const corto = { ...snap, agents: [{ address: "t3", label: "Infra", status: "blocked", mins: 2 }] };
  assert.equal(lines(corto).filter((l) => /PERSISTENTE/.test(l.text)).length, 0);
});

test("subprocesos: los subagentes reales salen con su título y llevan al agente", () => {
  const sn = { ...snap, subtasks: [{ address: "t13", label: "Docs · Guía", id: "a602804d", title: "Task 7 implementer", state: "working" }] };
  const hits = lines(sn).filter((l) => /SUBPROCESO|Task 7/.test(l.text));
  assert.ok(hits.some((l) => l.text === "SUBPROCESO A602 ▸ Docs · Guía…"));
  assert.ok(hits.some((l) => l.text === "«Task 7 implementer» · TRABAJANDO"));
  assert.ok(hits.every((l) => l.address === "t13"));
  assert.equal(lines(snap).filter((l) => /SUBPROCESO/.test(l.text)).length, 0);
});

test("carga: tráfico alto con 3 o más trabajando; calma con todos quietos", () => {
  const busy = { ...snap, agents: ["t1", "t2", "t3"].map((a) => ({ address: a, label: a, status: "working", mins: 1 })) };
  assert.ok(lines(busy).some((l) => /^TRÁFICO ALTO · 3 ENLACES ACTIVOS/.test(l.text)));
  const quiet = { ...snap, agents: [{ address: "t1", label: "x", status: "idle", mins: null }] };
  assert.ok(lines(quiet).some((l) => l.text === "CANALES EN CALMA · 1 NODOS A LA ESPERA"));
  assert.equal(lines(snap).filter((l) => /TRÁFICO ALTO|EN CALMA/.test(l.text)).length, 0);
});

test("pauseAfter: con mucha carga, silencios cortos; sin nadie trabajando, largos", () => {
  const r = rng(4);
  for (let i = 0; i < 200; i++) {
    const p = pauseAfter(r, 4);
    assert.ok(p === 0 || (p >= 800 && p <= 3000), String(p));
    const q = pauseAfter(r, 0);
    assert.ok(q === 0 || (q >= 3000 && q <= 9000), String(q));
  }
});

// ---- con reloj: ruido y mensajes de fuera (estos, en test/mensajes.test.mjs)

const T0 = new Date(2026, 11, 17, 10, 0).getTime();
const MIN = 60e3;

/** Ráfagas con reloj: una cada `every` ms desde T0. [{ now, lines }] */
const clock = (n, { st = loadState(null, rng(1)), every = 30e3, sn = snap } = {}) => {
  const out = [];
  for (let k = 1; k <= n; k++) {
    const now = T0 + k * every;
    out.push({ now, lines: burst({ ...sn, now }, rng(k), st) });
  }
  return out;
};

test("con reloj: casi todo es ruido; un mensaje de fuera va solo y marcado msg", () => {
  const runs = clock(4000, { every: 12e3 });
  const msgs = runs.filter(({ lines: b }) => b.some((l) => l.msg));
  for (const { lines: b } of msgs) assert.ok(b.every((l) => l.msg), b.map((l) => l.text).join(" | "));
  // Unas 13 h de ráfagas cada 12 s: miles de ruido y unas decenas de mensajes.
  assert.ok(msgs.length > 8 && msgs.length < runs.length / 20, `mensajes: ${msgs.length} de ${runs.length}`);
  const noise = runs.filter(({ lines: b }) => !b.some((l) => l.msg)).flatMap(({ lines: b }) => b).map((l) => l.text).join("\n");
  assert.doesNotMatch(noise, /LENGUA AJENA|ORIGEN DESCONOCIDO|NOTA |BALIZA|BOLETÍN|PARA RESPONDER/);
});

test("loadState y memoryOf: todo lo que se recuerda vuelve igual tras un reinicio", () => {
  const st = loadState(null, rng(3));
  clock(6000, { st, every: MIN });
  const back = loadState(JSON.parse(JSON.stringify(memoryOf(st))), rng(4));
  for (const k of ["seed", "learned", "seen", "guess", "names", "threads", "closed", "cast", "pending", "cool", "storm", "found", "station", "credits", "inbox", "hold"]) assert.deepEqual(back[k], st[k], k);
  assert.ok(back.seq > st.seq, "los paquetes saltan");
  assert.ok(st.found > 0 && st.learned.length > 0, "algo pasó");
});

test("ruido: con la red cargada lo que llega de lejos llega algo roto; lo local, nunca", () => {
  const busy = { ...snap, agents: ["t1", "t2", "t3"].map((a) => ({ address: a, label: a, status: "working", mins: 1 })) };
  const ls = lines(busy, 2000);
  assert.ok(ls.some((l) => l.remote && /[░▒]/.test(l.text)));
  assert.ok(ls.every((l) => l.remote || !/[░▒]/.test(l.text)));
  assert.ok(lines(snap, 2000).every((l) => !/[░▒]/.test(l.text)), "con uno trabajando, limpio");
});

test("con reloj: las ráfagas siguen siendo de 1 a 6 líneas válidas", () => {
  for (const { lines: b } of clock(3000, { every: 40e3 })) {
    assert.ok(b.length >= 1 && b.length <= 6);
    for (const l of b) {
      assert.ok(l.text.length > 0 && l.text.length <= 90, l.text);
      assert.ok(["fg", "mid", "dim", "blocked"].includes(l.tone));
      assert.ok(l.hold >= 400);
    }
  }
});

test("descubrimientos: escaneo, nombre inventado y número de archivo que solo sube", () => {
  const ls = all(1500);
  const found = ls.filter((l) => /^NUEVO DESCUBRIMIENTO · (SISTEMA|PLANETA|LUNA|FLORA|FAUNA|MINERAL) «.+»$/.test(l.text));
  assert.ok(found.length > 10);
  const nums = ls.map((l) => l.text.match(/ARCHIVO · Nº (\d{4})/)?.[1]).filter(Boolean).map(Number);
  for (let i = 1; i < nums.length; i++) assert.equal(nums[i], nums[i - 1] + 1);
});

test("descubrimientos: nunca dos con el mismo nombre", () => {
  const names = all(4000).map((l) => l.text.match(/^NUEVO DESCUBRIMIENTO · \w+ «(.+)»$/)?.[1]).filter(Boolean);
  assert.ok(names.length > 30);
  assert.equal(new Set(names).size, names.length);
});

test("shouldSave: la primera vez y con cambios que importan, sí; por cada paquete, no", () => {
  const a = memoryOf({ seq: 10, learned: ["n:VIAJERO"] });
  assert.ok(shouldSave(null, a, 0, 0));
  assert.ok(!shouldSave(a, { ...a, seq: 11 }, 0, 60e3), "solo avanzó el paquete");
  assert.ok(shouldSave(a, { ...a, seq: 11 }, 0, 5 * 60e3), "pero cada 5 min, sí");
  assert.ok(shouldSave(a, { ...a, learned: ["n:VIAJERO", "n:SEÑAL"] }, 0, 1));
  assert.ok(shouldSave(a, { ...a, found: 1 }, 0, 1));
  assert.ok(!shouldSave(a, { ...a }, 0, 10 * 60e3), "nada cambió");
});

test("since: minutos, horas o días", () => {
  assert.equal(since(20e3), "HACE 1 MIN");
  assert.equal(since(45 * MIN), "HACE 45 MIN");
  assert.equal(since(5 * 60 * MIN), "HACE 5 H");
  assert.equal(since(3 * 24 * 60 * MIN), "HACE 3 DÍAS");
});

test("nodeLines: terminales nuevas y desconectadas, 3 como mucho", () => {
  const prev = new Map([["t1", "web"], ["t2", "docs"]]);
  const now = new Map([["t1", "web"], ["t5", "infra"]]);
  assert.deepEqual(nodeLines(prev, now).map((l) => l.text), ["NUEVO NODO t5 EN INFRA · ENLAZADO", "NODO t2 DESCONECTADO"]);
  assert.ok(nodeLines(prev, now).every((l) => l.real && !l.address));
  const many = new Map(["a", "b", "c", "d"].map((a) => [a, "x"]));
  assert.equal(nodeLines(new Map(), many).length, 3);
  assert.deepEqual(nodeLines(now, now), []);
});

test("historyText: las últimas 6, la más nueva arriba, con hora", () => {
  assert.equal(historyText([]), null);
  const at = new Date(2026, 11, 15, 9, 5).getTime();
  const h = Array.from({ length: 8 }, (_, i) => ({ at, text: `m${i}` }));
  const t = historyText(h).split("\n");
  assert.equal(t[0], "ÚLTIMOS MENSAJES");
  assert.equal(t.length, 7);
  assert.equal(t[1], "09:05  m0");
});