// Lógica pura del DIRECTORIO (proyecto › terminales), sin imports para poder
// probarla con node --test (mods/termlink-protocol/test/dir.test.mjs).
//
// Ninguna pestaña tiene fila, tenga nombre o no: sus terminales cuelgan del
// proyecto y una línea tenue separa una pestaña de la siguiente. Cada terminal
// se ve como logo del harness más su título.

// Codex puede preguntar sin pararse: sigue trabajando y así lo reporta, pero
// mientras la pregunta está abierta su título es «[ ! ] Action Required | …».
const ASKING = /^[^\p{L}\p{N}]*Action Required(?: \| |$)/u;

/** Un agente o panel de Codex que trabaja con una pregunta abierta cuenta como
 *  bloqueado (alguien te espera), con `asking` para que la etiqueta diga [PREG]. */
export function withAsk(x) {
  const codex = x?.program?.key === "codex" || x?.app === "codex";
  return codex && x.status === "working" && ASKING.test(x.title ?? "") ? { ...x, status: "blocked", asking: true } : x;
}

/** Un proyecto con alguna pregunta entre sus paneles (ya pasados por withAsk). */
export function spaceWithAsk(space, panes) {
  if (space.status === "blocked") return space;
  const tabs = new Set(space.tabs.map((t) => t.id));
  return panes.some((p) => p.asking && tabs.has(p.tab)) ? { ...space, status: "blocked", asking: true } : space;
}

/** Logo y texto de un panel. Sin logo, el texto conserva el nombre del programa. */
export function paneEntry(p) {
  const prog = p.program ?? {};
  const icon = prog.icon ?? null;
  const tint = Boolean(prog.tint);
  if (p.name) return { icon, tint, text: p.name };
  const base = prog.name || prog.key || p.app || "terminal";
  // Los agentes anteponen un indicador (✳, ⠂...) al título: fuera.
  const title = (p.title ?? "").replace(ASKING, "").replace(/^[^\p{L}\p{N}~/\\.]+/u, "").trim();
  if (!title || prog.shell || title === prog.name) return { icon, tint, text: base };
  return { icon, tint, text: icon ? title : `${base} · ${title}` };
}

/** Un agente (AgentInfo) como en el DIRECTORIO, precedido de su proyecto:
 *  lo usan REGISTRO, FIJADOS, EN CURSO y el monitor. */
export function agentEntry(a) {
  const e = paneEntry({ name: a.pane_name, title: a.title, program: a.program, app: a.app ?? "agente" });
  return { ...e, text: `${a.space_name} · ${e.text}` };
}

/** La cabecera de un panel, igual que la casilla del mosaico: logo, proyecto ·
 *  título. Un panel de mod (sin terminal) lleva su nombre. */
export function paneHead(p, spaceName) {
  const e = p.terminal === null && p.mod ? { icon: null, tint: false, text: p.name || p.title || p.mod } : paneEntry(p);
  return spaceName ? { ...e, text: `${spaceName} · ${e.text}` } : e;
}

/** Filas de un proyecto abierto: { kind: "pane" | "sep", tab, pane?, branch?, text? }.
 *  La fila "[ + terminal ]" que cierra el proyecto la pone quien llama. */
export function spaceRows(space, panes) {
  const out = [];
  for (const t of space.tabs) {
    if (t.settled) continue;
    const ps = panes.filter((p) => p.tab === t.id);
    if (!ps.length) continue;
    if (out.length) out.push({ kind: "sep", tab: t });
    for (const p of ps) out.push({ kind: "pane", tab: t, pane: p, branch: "├─ ", ...paneEntry(p) });
  }
  return out;
}

/** Estado que enseña un proyecto plegado: el más urgente de sus agentes
 *  (herdr ya lo calcula), salvo en reposo. Desplegado, lo dicen sus terminales. */
export function foldedStatus(space, open = space.active) {
  return open ? null : spaceStatus(space);
}

/** ¿Desplegado? Lo que diga el último clic en su fila (`open`, id → bool) o,
 *  sin clic, `byDefault` (el proyecto activo). */
export function isOpen(open, id, byDefault) {
  return open.has(id) ? open.get(id) : byDefault;
}

/** Clic en la fila de un padre: solo pliega o despliega, no abre nada. */
export function toggleOpen(open, id, byDefault) {
  open.set(id, !isOpen(open, id, byDefault));
}

/** Estado de un proyecto que vale la pena señalar (trabaja, bloqueado o hecho),
 *  o null. El riel lo enseña siempre: allí ningún proyecto está desplegado. */
export function spaceStatus(space) {
  return ["working", "blocked", "done"].includes(space.status) ? space.status : null;
}

/** Ritmo del flujo de la barra lateral (ms por paso, o null: quieto) según los
 *  agentes: más rápido cuantos más trabajan; con alguno bloqueado, en alerta. */
export function streamPace(agents) {
  const working = agents.filter((a) => a.status === "working").length;
  const alert = agents.some((a) => a.status === "blocked");
  if (!working) return { period: alert ? 260 : null, alert };
  return { period: Math.max(50, 220 - (working - 1) * 50), alert };
}
