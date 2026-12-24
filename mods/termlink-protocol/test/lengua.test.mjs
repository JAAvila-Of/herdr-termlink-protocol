import { test } from "node:test";
import assert from "node:assert/strict";
import { rng } from "../lineas.js";
import { tongue, sentence, frames, teach, lesson, gloss, understood, plural, keyOf, wordOf, meaning, concept, SCRIPT, ROOTS, CONFIRM_AT } from "../lengua.js";

const fresh = () => ({ learned: [], seen: {}, guess: {} });

test("tongue: la misma semilla, la misma lengua; otra semilla, otra", () => {
  const a = tongue(11), b = tongue(11), c = tongue(12);
  assert.equal(a, b);
  assert.notDeepEqual([...a.words.values()].slice(0, 30), [...c.words.values()].slice(0, 30));
  assert.ok(["SVO", "SOV", "VSO"].includes(a.order));
});

test("tongue: cientos de raíces, cada una una palabra distinta, y lo frecuente es corto", () => {
  for (const seed of [1, 2, 3, 77]) {
    const T = tongue(seed);
    const words = [...T.words.values()];
    assert.ok(ROOTS >= 250 && words.length === ROOTS, `${words.length}`);
    assert.equal(new Set(words).size, words.length, "sin repetir");
    for (const w of words) assert.match(w, /^[A-Z]{2,9}$/);
    assert.ok(!words.includes(T.affix.PL) && !words.includes(T.affix.PAST));
    for (const w of ["NO", "SI", "LA", "EL", "DE", "YA"]) assert.ok(!words.includes(w), `${w} es castellano`);
    const avg = (l) => l.reduce((n, w) => n + w.length, 0) / l.length;
    assert.ok(avg(words.slice(0, 20)) < avg(words.slice(200)), "las frecuentes, más cortas");
  }
});

test("plural en castellano: vocales, -Z, tildes y consonantes", () => {
  assert.equal(plural("NAVE"), "NAVES");
  assert.equal(plural("LUZ"), "LUCES");
  assert.equal(plural("ESTACIÓN"), "ESTACIONES");
  assert.equal(plural("ÁRBOL"), "ÁRBOLES");
  assert.equal(plural("LEY"), "LEYES");
  assert.equal(plural("GUARDIÁN"), "GUARDIANES");
});

test("sentence: frases cortas, con su castellano; las preguntas, entre ¿?", () => {
  const T = tongue(5), r = rng(5);
  for (let i = 0; i < 2000; i++) {
    const q = i % 4 === 0;
    const s = sentence(r, T, { question: q });
    assert.ok(s.toks.length >= 1 && s.toks.length <= 6, s.es);
    assert.ok(s.es.length > 0 && s.es.length <= 60, s.es);
    for (const t of s.toks) assert.ok(t.s && t.k && t.es, JSON.stringify(t));
    if (q) {
      assert.match(s.es, /^¿.+\?$/);
      assert.ok(s.toks.some((t) => t.k === "f:Q"), "lleva la partícula de pregunta");
      assert.ok(s.ask);
    }
  }
});

test("sentence: concuerda en género y número y conjuga según el sujeto", () => {
  const T = tongue(9), r = rng(9);
  const text = Array.from({ length: 4000 }, () => sentence(r, T).es).join("\n");
  // «CAMINO DE LUZ ANTIGUO» está bien: el adjetivo va con CAMINO.
  assert.doesNotMatch(text, /(?<!DE )\bLUZ (ANTIGUO|OSCURO|LEJANO|NUEVO)\b/, "LUZ es femenino");
  assert.doesNotMatch(text, /\b(MUCHOS|POCOS|TODOS) (NAVES|SEÑALES|LUCES|ESTRELLAS)\b/);
  assert.doesNotMatch(text, /\bDAS\b/, "DOS no cambia");
  assert.doesNotMatch(text, /\bNOSOTROS (ESPERA|ESCUCHA|VUELVE)\b/, "nosotros conjuga en plural");
  assert.match(text, /\bNOSOTROS \w+(AMOS|EMOS|IMOS)\b/);
  assert.match(text, /\b\w+(Ó|IÓ|IERON|ARON)\b/, "hay pasado");
  assert.match(text, /\bNO [A-ZÁÉÍÓÚÑ]+/, "hay negación");
});

test("frames: glifos de la fuente, luego palabra a palabra y, si se entiende todo, en castellano", () => {
  const T = tongue(4), r = rng(4);
  const st = fresh();
  for (let i = 0; i < 300; i++) {
    const s = sentence(r, T);
    const fr = frames(s.toks, st, T, s.es);
    for (const w of fr[0].split(" ")) assert.ok([...w].every((c) => SCRIPT.includes(c)), w);
    for (let k = 1; k < fr.length; k++) assert.notEqual(fr[k], fr[k - 1]);
    assert.equal(fr[fr.length - 1], s.toks.map((t) => t.s).join(" "), "sin saber nada, tal cual");
  }
  // Sabiéndolo todo, la última es la frase en castellano.
  const all = { learned: [...T.words.keys(), "PL", "PAST"], seen: {}, guess: {} };
  const s = sentence(rng(8), T);
  assert.ok(understood(s.toks, all));
  assert.equal(frames(s.toks, all, T, s.es).at(-1), `«${s.es}»`);
});

test("teach: se aprende por contexto, primero suponiendo y luego confirmando o corrigiendo", () => {
  const T = tongue(6), r = rng(6);
  const st = fresh();
  const guessed = new Map();
  let fixes = 0, confirms = 0;
  for (let i = 0; i < 6000; i++) {
    const s = sentence(r, T);
    // Lo supuesto antes de este mensaje se lee entre ¿?, lo sabido traducido.
    for (const t of s.toks) {
      const g = gloss(t, st, T);
      if (!t.c && st.learned.includes(t.k) && (!t.a || st.learned.includes(t.a))) assert.equal(g, t.es);
      if (!t.c && guessed.has(t.k)) assert.ok(g.startsWith(`¿${meaning(guessed.get(t.k))}?`), `${g} / ${meaning(guessed.get(t.k))}`);
    }
    for (const [text] of teach(r, st, T, s.toks)) {
      let m;
      if ((m = text.match(/^SUPOSICIÓN · (-?[A-Z]+) = ¿(.+)\?$/))) {
        const k = m[1].startsWith("-") ? (m[1].slice(1) === T.affix.PL ? "PL" : "PAST") : keyOf(T, m[1]);
        assert.ok(!guessed.has(k) && !st.learned.includes(k), `ya suponía o sabía ${k}`);
        guessed.set(k, st.guess[k]);
      } else if ((m = text.match(/^CONFIRMADO · (-?[A-Z]+) = (.+)$/))) {
        confirms++;
        const k = m[1].startsWith("-") ? (m[1].slice(1) === T.affix.PL ? "PL" : "PAST") : keyOf(T, m[1]);
        assert.equal(guessed.get(k), k);
        assert.equal(m[2], meaning(k));
        guessed.delete(k);
      } else if ((m = text.match(/^CORRECCIÓN · (-?[A-Z]+) NO ES (.+): ES (.+)$/))) {
        fixes++;
        const k = m[1].startsWith("-") ? (m[1].slice(1) === T.affix.PL ? "PL" : "PAST") : keyOf(T, m[1]);
        assert.notEqual(guessed.get(k), k);
        assert.equal(m[3], meaning(k));
        guessed.delete(k);
      }
    }
  }
  assert.ok(confirms > 20 && fixes > 0, `${confirms} confirmadas, ${fixes} corregidas`);
  assert.equal(new Set(st.learned).size, st.learned.length, "sin repetir");
  assert.ok(st.learned.includes("f:NO"), "lo más frecuente se aprende antes");
  for (const k of st.learned) assert.ok(st.seen[k] >= CONFIRM_AT, `${k}: visto ${st.seen[k]} veces`);
});

test("compuestos: sabidas las dos raíces, se deducen y se leen «A DE B»", () => {
  const T = tongue(3), r = rng(3);
  const st = { learned: [...T.words.keys()].filter((k) => k.startsWith("n:")), seen: {}, guess: {} };
  let found = null;
  for (let i = 0; i < 3000 && !found; i++) {
    const s = sentence(r, T);
    const t = s.toks.find((x) => x.c && !x.a);
    if (!t) continue;
    const said = teach(r, st, T, s.toks).map(([text]) => text);
    found = { t, said };
  }
  assert.ok(found, "algún compuesto");
  const [a, b] = found.t.c;
  assert.equal(found.t.s, T.words.get(a) + T.link + T.words.get(b));
  assert.equal(gloss(found.t, st, T), `${concept(a).es} DE ${concept(b).es}`);
  assert.ok(found.said.some((x) => x === `DEDUCIDO · ${found.t.s} = ${concept(a).es} DE ${concept(b).es}`), found.said.join(" | "));
});

test("lesson: enseña de golpe una de las raíces más frecuentes que aún no sabes", () => {
  const T = tongue(2), st = fresh();
  st.guess["n:LUZ"] = "n:SEÑAL";
  const k = lesson(rng(1), st);
  assert.ok(st.learned.includes(k));
  assert.ok(concept(k).rank < 25, `${k}`);
  assert.equal(keyOf(T, wordOf(T, k).toLowerCase()), k, "se reconoce escrita en minúsculas");
});
