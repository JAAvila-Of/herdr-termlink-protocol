// Lógica pura de la línea de comando que se escribe (cmd.js), sin imports para
// poder probarla con node --test (mods/termlink-protocol/test/prompt.test.mjs).
//
// Lo escrito es una orden ("mosaico", "escena trabajo", "ir docs") o, si no
// empieza por ninguna, lo que buscas: terminales y proyectos cuyo nombre lo
// contenga. Sin tildes ni mayúsculas que valgan.

/** Órdenes: palabra, qué hace y la orden del mod que la ejecuta. Las de `arg`
 *  esperan algo detrás (una escena, una terminal). */
export const VERBS = [
  { word: "atender", hint: "ir al agente que te espera", cmd: "atender" },
  { word: "mosaico", hint: "fijadas y en curso a la vez", cmd: "mosaico" },
  { word: "monitor", hint: "abrir o cerrar el monitor", cmd: "monitor" },
  { word: "distribucion", hint: "formas fijas y escenas", cmd: "distribucion" },
  { word: "colocar", hint: "poner otra terminal a un lado", cmd: "colocar" },
  { word: "fijar", hint: "fijar o soltar la terminal en la que estás", cmd: "fijar" },
  { word: "ajustes", hint: "modo calma, tema y letra", cmd: "ajustes" },
  { word: "archivo", hint: "nave, léxico, hilos, bodega y viajeros", cmd: "archivo" },
  { word: "responder", hint: "contestar a un mensaje que espera respuesta", arg: true },
  { word: "ayuda", hint: "teclas y clics", cmd: "ayuda" },
  { word: "escena", hint: "abrir una escena guardada", arg: true },
  { word: "ir", hint: "a una terminal o un proyecto", arg: true },
];

export const MAX_CHOICES = 9;

/** Minúsculas y sin tildes. */
export function norm(s) {
  return String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Lo que se puede buscar: un objetivo por proyecto y uno por terminal.
 *  { kind: "space", space, label } | { kind: "pane", space, tab, pane, terminal, label, status } */
export function targets(spaces, panes, entry) {
  const tabSpace = new Map();
  for (const s of spaces) for (const t of s.tabs) tabSpace.set(t.id, { s, t });
  const out = spaces.map((s) => ({ kind: "space", space: s.id, label: s.name, status: s.status ?? null }));
  for (const p of panes) {
    const at = tabSpace.get(p.tab);
    if (!at || p.mod) continue;
    const tab = at.t.named ? ` › ${at.t.name}` : "";
    out.push({ kind: "pane", space: at.s.id, tab: p.tab, pane: p.pane, terminal: p.terminal, label: `${at.s.name}${tab} › ${entry(p).text}`, status: p.status ?? null });
  }
  return out;
}

const URGENT = { blocked: 3 }; // quien te espera sube; lo demás, por cómo casa

/** Puntos de `label` para las palabras `words`: null si falta alguna. Valen más
 *  las que empiezan palabra y, a igualdad, lo bloqueado y lo más corto. */
function score(label, words, status) {
  const l = norm(label);
  let pts = 0;
  for (const w of words) {
    const i = l.indexOf(w);
    if (i < 0) return null;
    pts += i === 0 || /[\s›·/\\._-]/.test(l[i - 1]) ? 3 : 1;
  }
  return pts * 10 + (URGENT[status] ?? 0) - l.length / 100;
}

/** Objetivos que casan con `query`, los mejores primero. */
export function findTargets(list, query) {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return list
    .map((t) => ({ t, pts: score(t.label, words, t.status) }))
    .filter((x) => x.pts !== null)
    .sort((a, b) => b.pts - a.pts)
    .map((x) => x.t);
}

const goTo = (t, prefix) => ({ text: t.label, hint: t.kind === "space" ? "proyecto" : statusHint(t.status), complete: `${prefix}${t.label}`, run: { go: t } });
const statusHint = (s) => ({ blocked: "te espera", done: "terminó", working: "trabajando", idle: "en reposo" })[s] ?? "terminal";

/** Para `responder`: a quién se contesta y con qué. Escrito algo, una opción
 *  por pregunta abierta (con lo escrito tal cual) y las sugerencias que casan;
 *  sin nada, las sugerencias de cada una, o que nadie espera respuesta.
 *  `asks`: [{ id, from, label, options, quote? }] (mensajes.js:asks). */
function replies(raw, asks) {
  if (!asks.length) return [{ text: "responder", hint: "nadie espera respuesta ahora", complete: "responder " }];
  const said = raw.replace(/^\S+\s*/, "").trim();
  const to = (a) => `a ${a.from.toLowerCase()} · ${a.label.toLowerCase()}${a.quote ? ` · ${a.quote}` : ""}`;
  const out = [];
  if (said) for (const a of asks) out.push({ text: `responder ${said}`, hint: to(a), complete: `responder ${said}`, run: { reply: { id: a.id, text: said } } });
  for (const a of asks) {
    (a.options ?? []).forEach((o, i) => {
      if (said && (!norm(o).startsWith(norm(said)) || norm(o) === norm(said))) return;
      // En la lengua ajena, lo que sabes de cada palabra: «es sí», «crees que es no».
      const gloss = a.glosses?.[i] ? `${a.glosses[i]} · ` : "";
      out.push({ text: `responder ${o}`, hint: `${gloss}${to(a)}`, complete: `responder ${o}`, run: { reply: { id: a.id, text: o } } });
    });
    if (!said && !(a.options ?? []).length) out.push({ text: "responder …", hint: to(a), complete: "responder " });
  }
  return out.slice(0, MAX_CHOICES);
}

/** Opciones para lo escrito: [{ text, hint, complete, run? }]. `run` es
 *  { cmd } | { go: objetivo } | { scene: nombre } | { reply: { id, text } };
 *  sin `run`, Enter completa. */
export function choices(text, { targets: list = [], scenes = [], asks = [] } = {}) {
  const raw = String(text ?? "").replace(/^\s+/, "");
  const q = norm(raw);
  if (!q.trim()) return [];
  const [first, ...rest] = q.split(/\s+/);
  const arg = rest.join(" ").trim();
  const spaced = /\s/.test(q);

  const exact = VERBS.find((v) => v.word === first);
  if (exact?.word === "responder") return replies(raw, asks);
  if (exact?.word === "escena" && spaced) {
    return scenes
      .filter((name) => norm(name).includes(arg))
      .slice(0, MAX_CHOICES)
      .map((name) => ({ text: `escena ${name}`, hint: "escena", complete: `escena ${name}`, run: { scene: name } }));
  }
  if (exact?.word === "ir" && spaced) return findTargets(list, arg).slice(0, MAX_CHOICES).map((t) => goTo(t, "ir "));
  if (exact && !exact.arg && !arg) return [{ text: exact.word, hint: exact.hint, complete: exact.word, run: { cmd: exact.cmd } }];

  const verbs = spaced ? [] : VERBS.filter((v) => v.word.startsWith(first)).map((v) =>
    v.arg ? { text: `${v.word} …`, hint: v.hint, complete: `${v.word} ` } : { text: v.word, hint: v.hint, complete: v.word, run: { cmd: v.cmd } });
  return [...verbs, ...findTargets(list, q).map((t) => goTo(t, ""))].slice(0, MAX_CHOICES);
}
