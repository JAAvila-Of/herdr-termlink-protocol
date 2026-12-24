import { test } from "node:test";
import assert from "node:assert/strict";
import { paneEntry, paneHead, spaceRows, agentEntry, foldedStatus, spaceStatus, streamPace, isOpen, toggleOpen, withAsk, spaceWithAsk } from "../dir.js";

const claude = { key: "claude", name: "Claude Code", icon: "icons/claude.svg", tint: false, shell: false };
const pwsh = { key: "shell", name: "pwsh", icon: "icons/shell.svg", tint: true, shell: true };
const raro = { key: "program", name: "foo", icon: null, tint: false, shell: false };

const pane = (pane, tab, program, title = "", name = null) => ({ pane, tab, program, title, name, status: null });
const tab = (id, index, o = {}) => ({ id, index, name: o.name ?? String(index), named: Boolean(o.name), active: Boolean(o.active), settled: false, status: null });

test("paneEntry: logo del harness y solo el título, sin el nombre del programa", () => {
  assert.deepEqual(paneEntry(pane("p1", "t1", claude, "✳ Layout para herdr")), { icon: "icons/claude.svg", tint: false, text: "Layout para herdr" });
});

test("paneEntry: sin título (o shell) queda el nombre del programa junto al logo", () => {
  assert.equal(paneEntry(pane("p1", "t1", claude, "")).text, "Claude Code");
  assert.equal(paneEntry(pane("p1", "t1", pwsh, "C:\\Users\\x")).text, "pwsh");
});

test("paneEntry: el nombre puesto a mano manda sobre el título", () => {
  assert.equal(paneEntry(pane("p1", "t1", claude, "algo", "revisor")).text, "revisor");
});

test("paneEntry: sin logo conserva el prefijo de texto para no perder el harness", () => {
  assert.deepEqual(paneEntry(pane("p1", "t1", raro, "corriendo")), { icon: null, tint: false, text: "foo · corriendo" });
});

const shape = (rows) => rows.map((r) => [r.kind, r.branch ?? "", r.text ?? ""]);

test("spaceRows: una pestaña no tiene fila; sus terminales cuelgan del proyecto", () => {
  const s = { tabs: [tab("t1", 1, { active: true })] };
  const ps = [pane("p1", "t1", claude, "Layout"), pane("p2", "t1", pwsh)];
  assert.deepEqual(shape(spaceRows(s, ps)), [
    ["pane", "├─ ", "Layout"],
    ["pane", "├─ ", "pwsh"],
  ]);
});

test("spaceRows: tampoco la pestaña con nombre tiene fila; manda el nombre de la terminal", () => {
  const s = { tabs: [tab("t1", 1, { name: "api" })] };
  const ps = [pane("p1", "t1", claude, "A"), pane("p2", "t1", claude, "B")];
  assert.deepEqual(shape(spaceRows(s, ps)), [
    ["pane", "├─ ", "A"],
    ["pane", "├─ ", "B"],
  ]);
});

test("spaceRows: una línea separa cada pestaña de la siguiente, tenga nombre o no", () => {
  const s = { tabs: [tab("t1", 1), tab("t2", 2), tab("t3", 3, { name: "web" }), tab("t4", 4)] };
  const ps = [pane("p1", "t1", claude, "A"), pane("p2", "t2", claude, "B"), pane("p3", "t3", claude, "C"), pane("p4", "t4", claude, "D")];
  assert.deepEqual(spaceRows(s, ps).map((r) => r.kind), ["pane", "sep", "pane", "sep", "pane", "sep", "pane"]);
});

test("spaceRows: una pestaña sin terminales no deja línea suelta", () => {
  const s = { tabs: [tab("t1", 1), tab("t2", 2), tab("t3", 3)] };
  const ps = [pane("p1", "t1", claude, "A"), pane("p3", "t3", claude, "C")];
  assert.deepEqual(spaceRows(s, ps).map((r) => r.kind), ["pane", "sep", "pane"]);
});

test("spaceRows: se saltan las pestañas guardadas (settled)", () => {
  const s = { tabs: [{ ...tab("t1", 1), settled: true }, tab("t2", 2)] };
  const ps = [pane("p1", "t1", claude, "A"), pane("p2", "t2", claude, "B")];
  assert.deepEqual(shape(spaceRows(s, ps)), [["pane", "├─ ", "B"]]);
});

test("isOpen: sin tocar, abierto lo que herdr enseña; un clic manda sobre eso", () => {
  const open = new Map();
  assert.equal(isOpen(open, "s1", true), true);
  assert.equal(isOpen(open, "s2", false), false);
  toggleOpen(open, "s2", false);
  assert.equal(isOpen(open, "s2", false), true);
  toggleOpen(open, "s1", true);
  assert.equal(isOpen(open, "s1", true), false);
  toggleOpen(open, "s1", true);
  assert.equal(isOpen(open, "s1", true), true);
});

test("foldedStatus: lo que decide es si está desplegado, no si es el activo", () => {
  assert.equal(foldedStatus({ active: true, status: "blocked" }, false), "blocked");
  assert.equal(foldedStatus({ active: false, status: "working" }, true), null);
});

test("agentEntry: el logo y el texto del agente salen igual que su fila del DIRECTORIO", () => {
  const a = { space_name: "Docs", pane_name: null, title: "✳ Dónde nos quedamos", program: claude };
  assert.deepEqual(agentEntry(a), { icon: "icons/claude.svg", tint: false, text: "Docs · Dónde nos quedamos" });
});

test("paneHead: la cabecera de un panel dice lo mismo que su casilla del mosaico", () => {
  const p = { terminal: "t3", name: null, title: "✳ Dónde nos quedamos", program: claude };
  assert.deepEqual(paneHead(p, "Docs"), { icon: "icons/claude.svg", tint: false, text: "Docs · Dónde nos quedamos" });
  // Sin proyecto conocido, solo el título; un panel de mod, su nombre.
  assert.equal(paneHead(p, null).text, "Dónde nos quedamos");
  assert.equal(paneHead({ terminal: null, mod: "files", title: "Archivos", name: null }, "Docs").text, "Docs · Archivos");
});

test("foldedStatus: un proyecto plegado enseña si algo trabaja, se bloqueó o terminó", () => {
  assert.equal(foldedStatus({ active: false, status: "working" }), "working");
  assert.equal(foldedStatus({ active: false, status: "blocked" }), "blocked");
  assert.equal(foldedStatus({ active: false, status: "done" }), "done");
  assert.equal(foldedStatus({ active: false, status: "idle" }), null);
  assert.equal(foldedStatus({ active: false, status: null }), null);
  // Desplegado, ya lo dicen sus terminales.
  assert.equal(foldedStatus({ active: true, status: "blocked" }), null);
});

test("spaceStatus: en el riel el proyecto activo también enseña su estado", () => {
  assert.equal(spaceStatus({ active: true, status: "blocked" }), "blocked");
  assert.equal(spaceStatus({ active: false, status: "working" }), "working");
  assert.equal(spaceStatus({ active: true, status: "idle" }), null);
});

test("streamPace: quieta sin trabajo, más rápida con más agentes, roja con un bloqueo", () => {
  const ag = (...st) => st.map((status) => ({ status }));
  assert.deepEqual(streamPace(ag("idle", "done")), { period: null, alert: false });
  const one = streamPace(ag("working")), three = streamPace(ag("working", "working", "working"));
  assert.ok(one.period > three.period, `${one.period} > ${three.period}`);
  assert.ok(three.period >= 50);
  assert.deepEqual(streamPace(ag("blocked", "idle")).alert, true);
  assert.ok(streamPace(ag("blocked")).period != null, "con un bloqueo también corre");
});

test("Codex que pregunta sin pararse cuenta como bloqueado; lo demás no cambia", () => {
  const cx = (title, status = "working", key = "codex") => ({ status, title, tab: "x", program: { key, name: key, icon: "i.svg" } });
  for (const t of ["[ ! ] Action Required | Migrar | web", "[ . ] Action Required | Migrar | web", "[ ! ] Action Required"]) {
    assert.deepEqual([withAsk(cx(t)).status, withAsk(cx(t)).asking], ["blocked", true], t);
  }
  for (const a of [cx("⠹ Migrar | web"), cx("Action Required en el login | web"), cx("[ ! ] Action Required | Migrar", "blocked"), cx("[ ! ] Action Required | Migrar", "working", "claude")]) {
    assert.equal(withAsk(a), a, a.title);
  }
  // El parpadeo del título no llega al nombre.
  assert.equal(paneEntry(cx("[ . ] Action Required | Migrar | web")).text, "Migrar | web");
  assert.equal(paneEntry(cx("[ ! ] Action Required")).text, "codex");
});

test("un proyecto plegado enseña la pregunta de una de sus terminales", () => {
  const s = { status: "working", tabs: [{ id: "x" }] };
  assert.deepEqual(spaceWithAsk(s, [{ tab: "x", asking: true }]), { ...s, status: "blocked", asking: true });
  assert.equal(spaceWithAsk(s, [{ tab: "y", asking: true }]), s);
});
