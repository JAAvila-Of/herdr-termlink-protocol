import { test } from "node:test";
import assert from "node:assert/strict";
import { VERBS, norm, targets, findTargets, choices, MAX_CHOICES } from "../prompt.js";

const entry = (p) => ({ text: p.name ?? p.title });
const spaces = [
  { id: "s1", name: "Tienda web", status: "blocked", tabs: [{ id: "a", named: false, name: "1" }, { id: "b", named: true, name: "Pagos" }] },
  { id: "s2", name: "Documentación", status: null, tabs: [{ id: "c", named: false, name: "1" }] },
];
const panes = [
  { pane: "p1", tab: "a", terminal: "t1", title: "Catálogo", status: "working" },
  { pane: "p2", tab: "b", terminal: "t2", title: "Cobros", status: "blocked" },
  { pane: "p3", tab: "c", terminal: "t3", title: "Guía de instalación", status: "done" },
  { pane: "p4", tab: "c", terminal: null, mod: "files", title: "Archivos" },
];
const list = targets(spaces, panes, entry);

test("norm quita tildes y mayúsculas", () => {
  assert.equal(norm("Distribución ÁMBAR"), "distribucion ambar");
});

test("targets: un objetivo por proyecto y por terminal, sin los paneles de mods", () => {
  assert.deepEqual(list.map((t) => t.label), ["Tienda web", "Documentación", "Tienda web › Catálogo", "Tienda web › Pagos › Cobros", "Documentación › Guía de instalación"]);
  assert.equal(list[3].terminal, "t2");
  assert.equal(list[3].tab, "b");
});

test("findTargets: todas las palabras, sin tildes, y primero lo que empieza palabra", () => {
  assert.deepEqual(findTargets(list, "guia").map((t) => t.terminal), ["t3"]);
  assert.deepEqual(findTargets(list, "tienda cob").map((t) => t.terminal), ["t2"]);
  assert.equal(findTargets(list, "nada de esto").length, 0);
  assert.equal(findTargets(list, "  ").length, 0);
});

test("findTargets: a igual coincidencia, gana quien te espera", () => {
  const two = [
    { kind: "pane", label: "A › shell", status: null, terminal: "x" },
    { kind: "pane", label: "A › shell", status: "blocked", terminal: "y" },
  ];
  assert.equal(findTargets(two, "shell")[0].terminal, "y");
});

test("choices: vacío no ofrece nada", () => {
  assert.deepEqual(choices("   ", { targets: list }), []);
});

test("choices: el comienzo de una orden la ofrece antes que las terminales", () => {
  const c = choices("mo", { targets: list });
  assert.deepEqual(c.slice(0, 2).map((x) => x.text), ["mosaico", "monitor"]);
  assert.deepEqual(c[0].run, { cmd: "mosaico" });
});

test("choices: la orden exacta se ejecuta tal cual", () => {
  assert.deepEqual(choices("atender", { targets: list }), [{ text: "atender", hint: VERBS[0].hint, complete: "atender", run: { cmd: "atender" } }]);
  assert.deepEqual(choices("distribucion", {})[0].run, { cmd: "distribucion" });
  assert.deepEqual(choices("Distribución", {})[0].run, { cmd: "distribucion" });
});

test("choices: archivo enseña lo que recuerdan las transmisiones", () => {
  assert.deepEqual(choices("archivo", {})[0].run, { cmd: "archivo" });
  assert.deepEqual(choices("arch", {}).map((x) => x.text), ["archivo"]);
});

const asks = [
  { id: "h1", from: "UBO", want: "sino", label: "SÍ O NO", options: ["sí", "no"] },
  { id: "h2", from: "CONTROL DE PUERTO LISEL", want: "nombre", label: "UN NOMBRE", options: [] },
];

test("choices: responder sin nadie esperando lo dice y no envía nada", () => {
  const c = choices("responder", {});
  assert.equal(c.length, 1);
  assert.equal(c[0].run, undefined);
  assert.match(c[0].hint, /nadie espera/);
  assert.deepEqual(choices("resp", {}).map((x) => x.text), ["responder …"]);
});

test("choices: responder ofrece lo que sugiere cada pregunta y envía lo escrito tal cual", () => {
  assert.deepEqual(choices("responder", { asks }).map((x) => x.text), ["responder sí", "responder no", "responder …"]);
  assert.deepEqual(choices("responder ", { asks })[0].run, { reply: { id: "h1", text: "sí" } });
  const c = choices("responder Gaviota Azul", { asks });
  assert.deepEqual(c.map((x) => x.run.reply), [{ id: "h1", text: "Gaviota Azul" }, { id: "h2", text: "Gaviota Azul" }]);
  assert.equal(c[1].hint, "a control de puerto lisel · un nombre");
  // Con lo que preguntaron, se ve al elegir.
  const quoted = [{ ...asks[0], quote: "«¿TRATO?»" }];
  assert.equal(choices("responder", { asks: quoted })[0].hint, "a ubo · sí o no · «¿TRATO?»");
  // Lo empezado se completa con lo que casa.
  assert.deepEqual(choices("responder s", { asks }).map((x) => x.text), ["responder s", "responder s", "responder sí"]);
});

test("choices: una orden que espera algo se completa con un espacio y no se ejecuta", () => {
  const c = choices("esc", { scenes: ["trabajo"] });
  assert.equal(c[0].complete, "escena ");
  assert.equal(c[0].run, undefined);
});

test("choices: escena lista las guardadas que casan", () => {
  const c = choices("escena tra", { scenes: ["Trabajo", "Repaso", "tranquilo"] });
  assert.deepEqual(c.map((x) => x.run.scene), ["Trabajo", "tranquilo"]);
  assert.equal(choices("escena ", { scenes: ["a", "b"] }).length, 2);
});

test("choices: ir busca solo terminales y proyectos", () => {
  const c = choices("ir guia", { targets: list });
  assert.equal(c.length, 1);
  assert.equal(c[0].run.go.terminal, "t3");
  assert.equal(c[0].complete, "ir Documentación › Guía de instalación");
  assert.equal(c[0].hint, "terminó");
});

test("choices: un texto que no es orden busca terminales y proyectos", () => {
  const c = choices("docu", { targets: list });
  assert.deepEqual(c.map((x) => x.text), ["Documentación", "Documentación › Guía de instalación"]);
  assert.equal(c[0].hint, "proyecto");
});

test("choices: como mucho MAX_CHOICES", () => {
  const many = Array.from({ length: 20 }, (_, i) => ({ kind: "pane", label: `x ${i}`, status: null, terminal: `t${i}` }));
  assert.equal(choices("x", { targets: many }).length, MAX_CHOICES);
});
