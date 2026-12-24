// La lengua de los canales: una lengua inventada que se genera desde una semilla
// (la de cada instalación, guardada con las transmisiones) y se aprende por
// contexto. Fonética, palabras, orden de las frases y afijos salen de la semilla:
// con la misma, siempre la misma lengua. Lógica pura (test/lengua.test.mjs).
//
// Unas 300 raíces (lo que se puede decir), un afijo de plural y otro de pasado,
// una partícula de pregunta y compuestos «A DE B» que se deducen cuando se
// saben las dos raíces: miles de palabras posibles. Lo frecuente sale mucho y
// es corto, como en las lenguas de verdad; lo raro tarda en aprenderse.
// Las traducciones van en estilo telegrama, sin artículos.

import { rng, int, pick, weighted } from "./lineas.js";

// ---- lo que se puede decir. El orden de cada lista es su frecuencia.

// Sustantivos: palabra, género (m/f) y clase: a (ser vivo, puede actuar),
// o (cosa o lugar contable), u (no contable: nunca en plural).
const NOUNS = `SEÑAL f o|VIAJERO m a|LUZ f o|CANAL m o|ESTRELLA f o|NAVE f o|CAMINO m o|NOCHE f o|SILENCIO m u|HOGAR m o
|AGUA f u|PUEBLO m a|VOZ f o|MUNDO m o|LUNA f o|PIEDRA f o|FUEGO m o|AIRE m u|TIEMPO m u|CICLO m o
|SOL m o|ORILLA f o|TORMENTA f o|MAR m o|CIELO m o|SUEÑO m o|NOMBRE m o|ESTACIÓN f o|PUERTO m o|CASA f o
|MADRE f a|HIJO m a|HERMANO m a|AMIGO m a|EXTRANJERO m a|GUARDIÁN m a|ANCIANO m a|NIÑO m a|MÁQUINA f o|METAL m u
|POLVO m u|HIELO m u|ARENA f u|BOSQUE m o|RAÍZ f o|SEMILLA f o|FLOR f o|ÁRBOL m o|PÁJARO m a|PEZ m a
|BESTIA f a|SERPIENTE f a|ENJAMBRE m a|ECO m o|CANCIÓN f o|PALABRA f o|MENSAJE m o|PROMESA f o|DEUDA f o|REGALO m o
|MAPA m o|PUERTA f o|MURO m o|TORRE f o|POZO m o|RÍO m o|MONTAÑA f o|VALLE m o|CUEVA f o|ISLA f o
|ANILLO m o|NÚCLEO m o|BORDE m o|CENTRO m o|VACÍO m u|SOMBRA f o|OJO m o|MANO f o|CORAZÓN m o|SANGRE f u
|HUESO m o|PIEL f o|MEMORIA f o|MIEDO m u|ALEGRÍA f u|DOLOR m o|HAMBRE f u|SED f u|PAZ f u|GUERRA f o
|LEY f o|RITO m o|DIOS m a|MUERTO m a|CAZADOR m a|PASTOR m a|HERRERO m a|PILOTO m a|CANTOR m a|VIGÍA m a
|ENEMIGO m a|RELOJ m o|LÁMPARA f o|ANTENA f o|MOTOR m o|ESCUDO m o|CUERDA f o|RUEDA f o|CAJA f o|LLAVE f o
|SAL f u|MIEL f u|PAN m o|HUMO m u|CENIZA f u|LLUVIA f u|VIENTO m o|NIEBLA f u|RAYO m o|NIEVE f u
|OLA f o|MAREA f o|ÓRBITA f o|COMETA m o|PLANETA m o|ABISMO m o|FARO m o|ALBA f o|OCASO m o|INVIERNO m o
|VERANO m o|AÑO m o|DÍA m o|RUIDO m o|COLOR m o|NÚMERO m o|FIN m o|PRINCIPIO m o|HUÉSPED m a|MENSAJERO m a`;

// Adjetivos, en masculino: el femenino cambia la -O final por -A.
const ADJS = `ANTIGUO|LEJANO|CERCANO|NUEVO|GRANDE|PEQUEÑO|FRÍO|CALIENTE|OSCURO|CLARO
|VIVO|MUERTO|SOLO|ROTO|ENTERO|LENTO|RÁPIDO|ALTO|PROFUNDO|VACÍO
|LLENO|SAGRADO|PROHIBIDO|PERDIDO|ESCONDIDO|DESPIERTO|DORMIDO|CANSADO|HAMBRIENTO|HERIDO
|LIBRE|FUERTE|DÉBIL|AMABLE|EXTRAÑO|VERDADERO|FALSO|BELLO|TRISTE|ROJO
|AZUL|VERDE|BLANCO|NEGRO|DORADO|SILENCIOSO|ÚLTIMO|PRIMERO|ETERNO|SEGURO|PELIGROSO`;

// Verbos: infinitivo, transitividad (i intransitivo, t transitivo, b los dos),
// sujeto (a solo seres vivos, * cualquiera) y, si son irregulares, sus formas:
// él, ellos, nosotros, tú; y en pasado él, ellos, nosotros. «!» si el
// imperativo no es igual que la forma de él (VEN, no VIENE).
const VERBS = `ESCUCHAR b a|ESPERAR b a|VOLVER i a VUELVE VUELVEN VOLVEMOS VUELVES VOLVIÓ VOLVIERON VOLVIMOS|VER t a VE VEN VEMOS VES VIO VIERON VIMOS
|VENIR i a! VIENE VIENEN VENIMOS VIENES VINO VINIERON VINIMOS|IR i a! VA VAN VAMOS VAS FUE FUERON FUIMOS|BRILLAR i *|LLAMAR t a
|BUSCAR t a|ENCONTRAR t a ENCUENTRA ENCUENTRAN ENCONTRAMOS ENCUENTRAS ENCONTRÓ ENCONTRARON ENCONTRAMOS|CANTAR b a|DORMIR i a DUERME DUERMEN DORMIMOS DUERMES DURMIÓ DURMIERON DORMIMOS
|OÍR t a OYE OYEN OÍMOS OYES OYÓ OYERON OÍMOS|PERDER t a PIERDE PIERDEN PERDEMOS PIERDES PERDIÓ PERDIERON PERDIMOS|GUARDAR t a|LLEGAR i a
|CAER i * CAE CAEN CAEMOS CAES CAYÓ CAYERON CAÍMOS|ARDER i *|ROMPER t a|MORIR i a MUERE MUEREN MORIMOS MUERES MURIÓ MURIERON MORIMOS
|NACER i a|CRECER i *|HUIR i a HUYE HUYEN HUIMOS HUYES HUYÓ HUYERON HUIMOS|CAMINAR i a|VIAJAR i a|NAVEGAR i a|PARTIR i a|CRUZAR t a
|ABRIR t a|CERRAR t a CIERRA CIERRAN CERRAMOS CIERRAS CERRÓ CERRARON CERRAMOS|TRAER t a TRAE TRAEN TRAEMOS TRAES TRAJO TRAJERON TRAJIMOS|DAR t a DA DAN DAMOS DAS DIO DIERON DIMOS
|TOMAR t a|COMER b a|BEBER b a|RECORDAR t a RECUERDA RECUERDAN RECORDAMOS RECUERDAS RECORDÓ RECORDARON RECORDAMOS
|OLVIDAR t a|TEMER t a|AMAR t a|PROTEGER t a|SEGUIR t a SIGUE SIGUEN SEGUIMOS SIGUES SIGUIÓ SIGUIERON SEGUIMOS
|CONTAR t a CUENTA CUENTAN CONTAMOS CUENTAS CONTÓ CONTARON CONTAMOS|SABER t a! SABE SABEN SABEMOS SABES SUPO SUPIERON SUPIMOS
|CONSTRUIR t a CONSTRUYE CONSTRUYEN CONSTRUIMOS CONSTRUYES CONSTRUYÓ CONSTRUYERON CONSTRUIMOS|CALLAR i a|HABLAR b a|RESPONDER i a
|PEDIR t a PIDE PIDEN PEDIMOS PIDES PIDIÓ PIDIERON PEDIMOS|ESCONDER t a|DESPERTAR i a DESPIERTA DESPIERTAN DESPERTAMOS DESPIERTAS DESPERTÓ DESPERTARON DESPERTAMOS
|SOÑAR i a SUEÑA SUEÑAN SOÑAMOS SUEÑAS SOÑÓ SOÑARON SOÑAMOS|APAGAR t a|ENCENDER t a ENCIENDE ENCIENDEN ENCENDEMOS ENCIENDES ENCENDIÓ ENCENDIERON ENCENDIMOS
|TEJER t a|CAZAR t a|SEMBRAR t a SIEMBRA SIEMBRAN SEMBRAMOS SIEMBRAS SEMBRÓ SEMBRARON SEMBRAMOS|LLORAR i a|REÍR i a RÍE RÍEN REÍMOS RÍES RIO RIERON REÍMOS`;

// Palabras de función: pronombres, respuestas, adverbios, cantidades. La
// partícula de pregunta («¿?») no tiene traducción: marca la frase.
const PRONOUNS = { "f:NOSOTROS": 2, "f:ELLOS": 1, "f:TÚ": 3 }; // persona del verbo
const ADVS = ["f:AQUÍ", "f:ALLÍ", "f:AHORA", "f:NUNCA", "f:SIEMPRE", "f:LEJOS"];
const QUANTS = ["f:MUCHOS", "f:POCOS", "f:TODOS", "f:DOS", "f:TRES", "f:CUATRO", "f:CINCO", "f:SIETE", "f:DIEZ"];
const FUNCS = ["f:NO", "f:SÍ", "f:Q", "f:NOSOTROS", "f:TÚ", "f:ELLOS", ...ADVS, ...QUANTS];

const lines = (s) => s.split("|").map((x) => x.trim()).filter(Boolean);
const deaccent = { Á: "A", É: "E", Í: "I", Ó: "O", Ú: "U" };

/** Plural en castellano: LUZ → LUCES, ESTACIÓN → ESTACIONES, ÁRBOL → ÁRBOLES. */
export function plural(w) {
  if (/[AEIOU]$/.test(w)) return w + "S";
  if (w.endsWith("Z")) return w.slice(0, -1) + "CES";
  return w.replace(/[ÁÉÍÓÚ](?=[NS]$)/, (c) => deaccent[c]) + "ES";
}
const fem = (w) => (w.endsWith("O") ? w.slice(0, -1) + "A" : w);
const agree = (w, g, pl) => { const x = g === "f" ? fem(w) : w; return pl ? (/[AEIOU]$/.test(x) ? x + "S" : x + "ES") : x; };
const quantEs = (k, g) => { const w = k.slice(2); return g === "f" && ["MUCHOS", "POCOS", "TODOS"].includes(w) ? w.slice(0, -2) + "AS" : w; };

/** Las siete formas de un verbo: él, ellos, nosotros, tú; él, ellos, nosotros en pasado. */
function conj(inf, irr) {
  if (irr.length === 7) return irr;
  const st = inf.slice(0, -2), t = inf.slice(-2);
  if (t === "AR") return [st + "A", st + "AN", st + "AMOS", st + "AS", st + "Ó", st + "ARON", st + "AMOS"];
  const p = t === "ER" ? ["E", "EN", "EMOS"] : ["E", "EN", "IMOS"];
  return [st + p[0], st + p[1], st + p[2], st + "ES", st + "IÓ", st + "IERON", st + "IMOS"];
}

/** Todo el vocabulario: clave → { k, cat, es (lema), … }, por frecuencia. */
const CONCEPTS = (() => {
  const out = [];
  FUNCS.forEach((k, i) => out.push({ k, cat: "f", es: k === "f:Q" ? "¿?" : k.slice(2), rank: i * 2 }));
  lines(NOUNS).forEach((s, i) => { const [w, g, c] = s.split(" "); out.push({ k: `n:${w}`, cat: "n", es: w, g, cls: c, rank: 4 + i * 1.1 }); });
  lines(VERBS).forEach((s, i) => {
    const [w, tr, sub, ...irr] = s.split(" ");
    out.push({ k: `v:${w}`, cat: "v", es: w, tr, sub: sub.replace("!", ""), imp: !sub.endsWith("!"), forms: conj(w, irr), rank: 5 + i * 1.6 });
  });
  lines(ADJS).forEach((w, i) => out.push({ k: `a:${w}`, cat: "a", es: w, rank: 6 + i * 1.9 }));
  return out.sort((a, b) => a.rank - b.rank).map((c, i) => ({ ...c, rank: i }));
})();
const BY_KEY = new Map(CONCEPTS.map((c) => [c.k, c]));
// Muy empinada: lo de arriba se repite tanto que se aprende pronto; la cola,
// casi nunca.
const zipf = (c) => 1 / (c.rank + 3) ** 1.4;

export const AFFIX = { PL: "PLURAL", PAST: "PASADO" };

// ---- la lengua de una semilla

const CONS = ["K", "T", "V", "R", "S", "L", "M", "N", "Z", "D", "TH", "SH", "KH", "P", "G", "Q", "X", "B"];
const VOWELS = ["A", "E", "I", "O", "U"];
const CODAS = ["N", "L", "R", "S", "M", "TH", "SH", "K"];
const cache = new Map();
// Palabras castellanas que una palabra ajena no puede ser: «responder no»
// tiene que significar una sola cosa.
const SPANISH = new Set(`A AL DA DE DI DO EL EN ES HA HE LA LE LO ME MI NI NO OS SE SI SU TE TI TU UN UNO UNA VE VA YA YO
AMO ASA CASA COSA DOS ESA ESE ESO ESTA ESTE LAS LOS MAS MES NOS PARA PERO POR QUE SIN SOL SON TAN TOS TRES UNOS VEZ VOS
SALE MESA NADA TODO LUNA MANO MAR MAL MIL RES RIO RISA SAL SOLO TAL TELA TOMA VELA VINO`.split(/\s+/));

/** La lengua de la semilla `seed`: palabras, afijos y orden. Siempre la misma. */
export function tongue(seed) {
  if (cache.has(seed)) return cache.get(seed);
  const r = rng(seed ^ 0x5eed);
  const shuffled = (list) => list.map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
  const cons = shuffled(CONS).slice(0, int(r, 9, 12));
  const vows = shuffled(VOWELS).slice(0, int(r, 3, 5));
  const codas = CODAS.filter((c) => cons.includes(c));
  const onset = 0.75 + r() * 0.2, coda = 0.15 + r() * 0.25, long = r() * 0.12;
  const syl = () => (r() < onset ? pick(r, cons) : "") + pick(r, vows) + (r() < long ? pick(r, vows) : "") + (codas.length && r() < coda ? pick(r, codas) : "");
  const used = new Set();
  const make = (n) => {
    for (let tries = 0; ; tries++) {
      const w = Array.from({ length: n + (tries > 40 ? 1 : 0) }, syl).join("");
      if (w.length >= 2 && w.length <= 9 && !/[AEIOU]{3}/.test(w) && !SPANISH.has(w) && !used.has(w)) { used.add(w); return w; }
    }
  };
  const affix = { PL: make(1), PAST: make(1) };
  const words = new Map();
  for (const c of CONCEPTS) words.set(c.k, make(c.rank < 14 ? 1 : c.rank < 70 ? int(r, 1, 2) : c.rank < 200 ? 2 : int(r, 2, 3)));
  const T = {
    seed, words, affix,
    link: pick(r, vows),
    order: pick(r, ["SVO", "SOV", "VSO"]),
    adjAfter: r() < 0.7,
    quantAfter: r() < 0.4,
    qFirst: r() < 0.5,
  };
  T.byWord = new Map([...words].map(([k, w]) => [w, k]));
  cache.set(seed, T);
  return T;
}

export const concept = (k) => BY_KEY.get(k);
export const hasConcept = (k) => BY_KEY.has(k) || k === "PL" || k === "PAST";
/** Cuántas raíces tiene: las palabras sueltas, sin contar compuestos. */
export const ROOTS = CONCEPTS.length;

/** Qué significa una clave, como se escribe en el archivo. */
export const meaning = (k) => (k in AFFIX ? AFFIX[k] : k === "f:Q" ? "(PREGUNTA)" : BY_KEY.get(k)?.es ?? k);
/** Cómo se escribe una clave en la lengua: la palabra, o el afijo con guion. */
export const wordOf = (T, k) => (k in AFFIX ? `-${T.affix[k]}` : T.words.get(k) ?? k);
/** La clave de una palabra ajena, o null. */
export const keyOf = (T, w) => T.byWord.get(String(w ?? "").toUpperCase().trim()) ?? null;

// ---- frases

const choose = (r, list) => weighted(r, list.map((c) => [c, zipf(c)]));
const of = (pred) => CONCEPTS.filter(pred);
const ANIMATE = of((c) => c.cat === "n" && c.cls === "a");
const NOUN = of((c) => c.cat === "n");
const COUNT = of((c) => c.cat === "n" && c.cls !== "u");
const ADJ = of((c) => c.cat === "a");
const INTR = of((c) => c.cat === "v" && c.tr !== "t");
const TRANS = of((c) => c.cat === "v" && c.tr !== "i");

const tok = (T, k, es, extra = {}) => ({ s: T.words.get(k), k, es, ...extra });

/** Sintagma nominal: { toks (orden ajeno), es, pl }. */
function np(r, T, pool, { quant = 0.18, plural: pl = 0.15, adj = 0.3, comp = 0.1 } = {}) {
  const n = choose(r, pool);
  const countable = n.cls !== "u";
  const q = countable && r() < quant ? BY_KEY.get(pick(r, QUANTS)) : null;
  const isPl = Boolean(q) || (countable && r() < pl);
  const head = { ...tok(T, n.k, isPl ? plural(n.es) : n.es), ...(isPl ? { a: "PL", s: T.words.get(n.k) + T.affix.PL } : {}) };
  let es = head.es;
  if (n.cls === "o" && r() < comp) {
    // Compuesto: dos raíces en una palabra, «CASA DE LUZ».
    const m = choose(r, NOUN.filter((x) => x.k !== n.k));
    head.c = [n.k, m.k];
    head.s = T.words.get(n.k) + T.link + T.words.get(m.k) + (isPl ? T.affix.PL : "");
    es = head.es = `${head.es} DE ${m.es}`;
  }
  const toks = [head];
  if (r() < adj) {
    const a = choose(r, ADJ);
    const t = tok(T, a.k, agree(a.es, n.g, isPl));
    if (T.adjAfter) toks.push(t); else toks.unshift(t);
    es = `${es} ${t.es}`;
  }
  if (q) {
    const t = tok(T, q.k, quantEs(q.k, n.g));
    if (T.quantAfter) toks.push(t); else toks.unshift(t);
    es = `${t.es} ${es}`;
  }
  return { toks, es, pl: isPl };
}

/** Pone sujeto, verbo y objeto en el orden de la lengua. */
const arrange = (T, S, V, O) => {
  const parts = { S, V, O };
  return [...T.order].flatMap((x) => parts[x] ?? []);
};

/** Una frase: { toks, es } con lo que dice en castellano (estilo telegrama).
 *  `question`: pregunta de sí o no dirigida a ti (lleva `ask`). */
export function sentence(r, T, { question = false } = {}) {
  for (let i = 0; i < 30; i++) {
    const s = question ? ask(r, T) : statement(r, T);
    if (s.toks.length <= 6 && s.es.length <= 60) return s;
  }
  return { toks: [tok(T, "f:NO", "NO")], es: "NO" };
}

function statement(r, T) {
  const kind = weighted(r, [["sv", 3], ["svo", 4], ["neg", 2], ["past", 3], ["pred", 2], ["imp", 1.5], ["yes", 1]]);
  if (kind === "pred") {
    const n = np(r, T, NOUN, { adj: 0, quant: 0.1 });
    const a = choose(r, ADJ);
    const g = BY_KEY.get(n.toks.find((t) => t.k.startsWith("n:")).k).g;
    const t = tok(T, a.k, agree(a.es, g, n.pl));
    return { toks: T.adjAfter ? [...n.toks, t] : [t, ...n.toks], es: `${n.es} ${t.es}` };
  }
  if (kind === "imp") {
    const v = choose(r, TRANS.filter((x) => x.imp));
    const o = np(r, T, COUNT, { quant: 0.1 });
    const vt = tok(T, v.k, v.forms[0]);
    return { toks: T.order.indexOf("O") < T.order.indexOf("V") ? [...o.toks, vt] : [vt, ...o.toks], es: `${vt.es} ${o.es}` };
  }
  const trans = kind === "svo" || ((kind === "neg" || kind === "past") && r() < 0.5);
  const v = choose(r, trans ? TRANS : INTR);
  // Sujeto: alguien (o algo, si el verbo lo admite) o un pronombre.
  const past = kind === "past";
  let S, person;
  if (r() < 0.35) {
    // En pasado, sin TÚ: no hay forma de tú en pasado.
    const k = weighted(r, [["f:NOSOTROS", 5], ["f:ELLOS", 3], ["f:TÚ", past ? 0 : 2]]);
    S = { toks: [tok(T, k, k.slice(2))], es: k.slice(2) };
    person = PRONOUNS[k];
  } else {
    S = np(r, T, v.sub === "*" ? NOUN : ANIMATE, { comp: 0 });
    person = S.pl ? 1 : 0;
  }
  const form = v.forms[past ? 4 + person : person];
  const V = [past ? { ...tok(T, v.k, form), a: "PAST", s: T.words.get(v.k) + T.affix.PAST } : tok(T, v.k, form)];
  let es = form;
  if (kind === "neg") { V.unshift(tok(T, "f:NO", "NO")); es = `NO ${es}`; }
  const O = trans ? np(r, T, COUNT) : null;
  let toks = arrange(T, S.toks, V, O?.toks);
  es = `${S.es} ${es}${O ? ` ${O.es}` : ""}`;
  if (kind !== "neg" && r() < 0.25) {
    const adv = BY_KEY.get(pick(r, ADVS));
    toks = [tok(T, adv.k, adv.es), ...toks];
    es = `${adv.es} ${es}`;
  }
  if (kind === "yes") {
    const k = r() < 0.6 ? "f:SÍ" : "f:NO";
    toks = [tok(T, k, k.slice(2)), ...toks];
    es = `${k.slice(2)}. ${es}`;
  }
  return { toks, es };
}

/** Pregunta de sí o no: ¿ERES VIAJERO?, ¿ESCUCHAS SEÑAL? */
function ask(r, T) {
  const q = tok(T, "f:Q", "¿?");
  const you = tok(T, "f:TÚ", "TÚ");
  let toks, es;
  if (r() < 0.4) {
    const n = choose(r, ANIMATE);
    toks = [you, tok(T, n.k, n.es)];
    es = `¿ERES ${n.es}?`;
  } else {
    const v = choose(r, TRANS);
    const o = np(r, T, COUNT, { quant: 0.05, comp: 0.05 });
    const vt = tok(T, v.k, v.forms[3]);
    toks = arrange(T, [you], [vt], o.toks);
    es = `¿${vt.es} ${o.es}?`;
  }
  return { toks: T.qFirst ? [q, ...toks] : [...toks, q], es, ask: true };
}

// ---- leer lo que se sabe

/** Su escritura: cada letra, siempre el mismo glifo. Solo glifos que VT323 tiene. */
export const SCRIPT = "Ω∑∏∫≈÷√∞¬¤§¶†‡°◊Δ±";
export const script = (w) => [...w].map((c) => SCRIPT[(c.charCodeAt(0) * 7) % SCRIPT.length]).join("");

const knows = (st, k) => st.learned.includes(k);

/** Cómo se lee una palabra con lo que se sabe: traducida, supuesta entre ¿?,
 *  con el afijo aparte si no se sabe, o tal cual. */
export function gloss(t, st, T) {
  if (t.c) return t.c.every((k) => knows(st, k)) && (!t.a || knows(st, t.a)) ? t.es : t.s;
  const aff = t.a ? (knows(st, t.a) ? `+${AFFIX[t.a]}` : `+${T.affix[t.a]}`) : "";
  if (knows(st, t.k)) return t.a && !knows(st, t.a) ? BY_KEY.get(t.k).es + aff : t.es;
  if (st.guess[t.k]) return `¿${meaning(st.guess[t.k])}?${aff}`;
  return t.s;
}

/** Si se entiende todo: cada raíz y afijo, sabidos. */
export const understood = (toks, st) => toks.every((t) => (t.c ?? [t.k]).every((k) => knows(st, k)) && (!t.a || knows(st, t.a)));

/** Los fotogramas de un mensaje: glifos, transcripción palabra a palabra, lo
 *  que se sabe o supone y, si se entiende todo, la frase en castellano. */
export function frames(toks, st, T, es) {
  const cur = toks.map((t) => script(t.s));
  const out = [cur.join(" ")];
  toks.forEach((t, i) => { cur[i] = t.s; out.push(cur.join(" ")); });
  toks.forEach((t, i) => { const g = gloss(t, st, T); if (g !== cur[i]) { cur[i] = g; out.push(cur.join(" ")); } });
  if (es && understood(toks, st)) out.push(`«${es}»`);
  return out;
}

export const GUESS_AT = 2;   // veces vista una raíz para aventurar qué significa
export const CONFIRM_AT = 3; // veces vista para saberlo seguro (o corregirlo)

/** Lo que un mensaje enseña, como mucho dos cosas: confirmar o corregir una
 *  suposición y aventurar otra, deducir un compuesto o, si no, cuánto queda.
 *  Cuenta lo visto (cada clave, una vez por mensaje). Devuelve [[texto, tono]]. */
export function teach(r, st, T, toks) {
  const keys = new Set();
  for (const t of toks) {
    if (!t.c) keys.add(t.k);
    if (t.a) keys.add(t.a);
  }
  const open = [...keys].filter((k) => !knows(st, k));
  for (const k of open) st.seen[k] = (st.seen[k] ?? 0) + 1;
  const name = (k) => wordOf(T, k);
  const out = [];
  const sure = open.filter((k) => st.guess[k] && st.seen[k] >= CONFIRM_AT);
  if (sure.length) {
    const k = pick(r, sure), g = st.guess[k];
    delete st.guess[k];
    st.learned.push(k);
    out.push(g === k ? [`CONFIRMADO · ${name(k)} = ${meaning(k)}`, "fg"] : [`CORRECCIÓN · ${name(k)} NO ES ${meaning(g)}: ES ${meaning(k)}`, "fg"]);
  }
  const hunch = open.filter((k) => !st.guess[k] && !knows(st, k) && st.seen[k] >= GUESS_AT);
  if (hunch.length) {
    const k = pick(r, hunch);
    st.guess[k] = r() < 0.75 ? k : wrong(r, k);
    out.push([`SUPOSICIÓN · ${name(k)} = ¿${meaning(st.guess[k])}?`, "mid"]);
  }
  const fresh = out.length < 2 && deduce(st, toks);
  if (fresh) {
    const [a, b] = fresh.c;
    out.push([`DEDUCIDO · ${T.words.get(a)}${T.link}${T.words.get(b)} = ${BY_KEY.get(a).es} DE ${BY_KEY.get(b).es}`, "fg"]);
  }
  if (out.length) return out;
  if (!open.length) return [["TRADUCCIÓN COMPLETA", "dim"]];
  const left = open.filter((k) => !st.guess[k]).length;
  return [[left ? `${left} ${left === 1 ? "PALABRA" : "PALABRAS"} SIN DESCIFRAR` : "PENDIENTE DE CONFIRMAR", "dim"]];
}

/** Una suposición errónea: otro significado de la misma clase. */
function wrong(r, k) {
  if (k in AFFIX) return k === "PL" ? "PAST" : "PL";
  const cat = BY_KEY.get(k).cat;
  const near = CONCEPTS.filter((c) => c.cat === cat && c.k !== k && Math.abs(c.rank - BY_KEY.get(k).rank) < 40);
  return pick(r, near).k;
}

/** Un compuesto cuyas dos raíces ya se saben y que no se había visto: se
 *  apunta como deducido. */
function deduce(st, toks) {
  st.deduced ??= [];
  const t = toks.find((x) => x.c && x.c.every((k) => knows(st, k)) && !st.deduced.includes(x.c.join("+")));
  if (!t) return null;
  st.deduced.push(t.c.join("+"));
  if (st.deduced.length > 300) st.deduced.splice(0, st.deduced.length - 300);
  return t;
}

/** Una raíz frecuente que aún no se sabe: la que te enseñan si les respondes
 *  en su lengua. Se aprende ya, sin suposición. */
export function lesson(r, st) {
  const open = CONCEPTS.filter((c) => !knows(st, c.k)).slice(0, 25);
  if (!open.length) return null;
  const c = pick(r, open);
  delete st.guess[c.k];
  st.learned.push(c.k);
  return c.k;
}
