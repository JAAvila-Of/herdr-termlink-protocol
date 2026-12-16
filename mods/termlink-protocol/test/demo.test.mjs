import { test } from "node:test";
import assert from "node:assert/strict";
import { demoWorld, demoPane } from "../demo.js";
import { spaceRows, foldedStatus, agentEntry } from "../dir.js";
import { enCurso, fijados } from "../live.js";

const w = demoWorld(1_000_000_000_000);

test("demoWorld: un proyecto desplegado con foco y el resto plegados con su estado", () => {
  assert.equal(w.spaces.filter((s) => s.active).length, 1);
  assert.equal(w.panes.find((p) => p.focused)?.pane, w.focused.pane);
  assert.deepEqual(w.spaces.map((s) => foldedStatus(s)), [null, "working", "blocked", "done", null]);
});

test("demoWorld: hay de todo en EN CURSO y FIJADOS, y el árbol se pinta", () => {
  const st = new Set(w.agents.map((a) => a.status));
  for (const s of ["working", "blocked", "done"]) assert.ok(st.has(s), s);
  assert.ok(enCurso(w.agents).length >= 4);
  assert.equal(fijados(w.agents).length, 1);
  const rows = spaceRows(w.spaces[0], w.panes);
  assert.ok(rows.every((r) => r.kind === "pane" || r.kind === "sep"));
  assert.ok(rows.filter((r) => r.kind === "pane").length >= 4);
  assert.match(agentEntry(w.agents[0]).text, /^tienda-web · /);
});

test("demoWorld: los tiempos cuentan desde `now` y el registro nombra agentes de ejemplo", () => {
  assert.equal(w.agents[0].since, 1_000_000_000_000 - 4 * 60_000);
  assert.ok(w.log.length > 0 && w.log.every((e) => w.agents.includes(e.who)));
});

test("demoPane: el panel real del espacio demo toma carpeta, rama y estado por su nombre", () => {
  assert.equal(demoPane(w, "claude").status, "working");
  assert.equal(demoPane(w, "pwsh").cwd, "~/tienda-web");
  assert.equal(demoPane(w, "otro"), null);
  assert.equal(demoPane(w, null), null);
});
