// Barra lateral, de arriba abajo: el DIRECTORIO (espacio › terminal)
// con la barra de selección que se desliza; FIJADOS (terminal.pin, siempre a la
// vista aunque estén paradas) y EN CURSO (trabajando, bloqueados o recién
// terminados), donde un clic abre el agente en el monitor (otra vez, lo cierra)
// y un doble clic va a su panel; el flujo de datos; y el REGISTRO de eventos.
// Estrecha (< 160 px), se dibuja como riel de iniciales y estados. Cada agente se
// ve igual en todas partes: logo del harness, proyecto y título (dir.js).

import { div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { run, openOverlay, checking, nextCommand } from "herdr";
import { spaces, panes, agents, focused, demoOn, demo } from "./world.js";
import { ASSETS, C, root, statusTag, sound, hex, narrow, toggleRail, visible, monitorAddr, showMonitor, onBoot, monitorCommand, paper, calm, blink, frames, goToTarget, goToAgent, askNotice, mosaicOpen, mosaicParked, openSlotPicker } from "./kit.js";
import { enCurso, fijados, nextSince, ago, agentName, rowClick } from "./live.js";
import { spaceRows, agentEntry, foldedStatus, spaceStatus, streamPace, isOpen, toggleOpen } from "./dir.js";
import { noiseFrames, rng } from "./chatter.js";

const RH = 22;        // alto de fila del árbol
const SEP = 7;        // alto de la línea entre pestañas sin nombre
const GAP = 8;        // hueco entre un proyecto y el siguiente
const ICON = 14;      // logo del harness
const LOG_MAX = 5;
const LIVE_ROWS = 6;  // filas visibles de EN CURSO; el resto con scroll
const PIN_ROWS = 4;   // filas visibles de FIJADOS
// Flujo de datos entre EN CURSO y el pie: fotogramas fijos (semilla fija) para
// que redibujar la barra no reinicie la animación nativa.
const STREAM = noiseFrames(72, rng(11));

// En modo demo las filas son de ejemplo: sus ids no existen en herdr.
const go = (name, args) => (demoOn() ? null : run(name, args));
/** [icono del mosaico] de las filas: en qué casilla va esa terminal. */
const slotIcon = () => h_flex().gap(3).items_center().child("[").child(svg(`${ASSETS}/img/iconos/mosaico.svg`).size(14).flex_none()).child("]");
const two = (n) => String(n).padStart(2, "0");
const hhmm = (d) => `${two(d.getHours())}:${two(d.getMinutes())}`;

/** Logo del harness como en los mods de herdr: glifo de un color teñido, o la imagen tal cual. */
function logo(icon, tint, color, size = ICON) {
  return tint ? svg(icon).size(size).flex_none().text_color(color) : image(icon).w(size).h(size).flex_none();
}

export default class Tree {
  init(_props, cx) {
    this.revealed = checking() || calm(); // en modo calma, sin aparición escalonada
    this.prev = null;       // address -> status, para el registro
    this.names = new Map(); // address -> agentEntry, para nombrar a los que se desconectan
    this.since = new Map(); // address -> ms desde que está en curso o terminó
    this.open = new Map();  // id de proyecto o pestaña -> desplegado, tras un clic en su fila
    this.ticking = false;
    this.log = [];
    this.seq = 0;
    if (!this.revealed) cx.timer.after(1250, (cx) => { this.revealed = true; cx.notify(); });
    onBoot(cx);
    // Teclas del monitor (keys.json, layout:termlink-protocol). Solo escucha esta copia.
    // Un error en una orden no puede matar el bucle: dejaría muertas todas las teclas.
    if (!checking()) cx.spawn(async () => {
      for (;;) {
        const cmd = await nextCommand();
        try { monitorCommand(cmd); } catch (e) { console.log(`termlink-protocol: la orden ${cmd} falló: ${e?.message}`); }
      }
    });
  }

  // ---- registro de eventos

  track(cx) {
    // Al entrar o salir del modo demo, el registro empieza de cero (con el de
    // ejemplo en la demo): mezclar los dos mundos daría conexiones falsas.
    if (this.demo !== demoOn()) {
      this.demo = demoOn();
      this.prev = null;
      this.names = new Map();
      this.since = new Map();
      this.log = [];
      if (this.demo) {
        this.prev = new Map(agents().map((a) => [a.address, a.status]));
        this.since = new Map(agents().map((a) => [a.address, a.since]));
        for (const e of demo().log) this.push(cx, e.who ? agentEntry(e.who) : null, e.what, e.tone);
        return;
      }
    }
    const now = new Map(agents().map((a) => [a.address, a]));
    this.since = nextSince(this.since, this.prev, [...now.values()], Date.now());
    const gone = [...(this.prev?.keys() ?? [])].filter((addr) => !now.has(addr));
    const names = this.names;
    this.names = new Map([...now].map(([k, a]) => [k, agentEntry(a)]));
    if (!this.prev) {
      this.prev = new Map([...now].map(([k, a]) => [k, a.status]));
      this.push(cx, null, "sesión iniciada", "dim");
      return;
    }
    for (const [addr, a] of now) {
      const before = this.prev.get(addr);
      if (before === a.status) continue;
      const who = this.names.get(addr);
      if (before === undefined) this.push(cx, who, "conectado", "mid");
      else if (a.asking) { this.push(cx, who, "PREGUNTA.", "blocked"); cx.timer.after(0, () => askNotice(a)); }
      else if (a.status === "blocked") this.push(cx, who, "ACCESO DENEGADO.", "blocked");
      else if (a.status === "done") this.push(cx, who, "HECHO.", "fg");
      else if (a.status === "working" && before !== "working") this.push(cx, who, "trabajando", "mid");
    }
    for (const addr of gone) this.push(cx, names.get(addr) ?? { icon: null, text: addr }, "desconectado", "dim");
    this.prev = new Map([...now].map(([k, a]) => [k, a.status]));
  }

  /** Una línea del registro: quién (agentEntry, o null para avisos de la sesión) y qué. */
  push(cx, who, what, tone) {
    this.log.push({ id: ++this.seq, at: hhmm(new Date()), who, what, tone, shown: checking() });
    if (this.log.length > LOG_MAX) this.log.splice(0, this.log.length - LOG_MAX);
    try {
      cx?.timer?.after(40, (cx) => { for (const e of this.log) e.shown = true; cx.notify(); });
    } catch { for (const e of this.log) e.shown = true; }
  }

  // ---- filas del árbol

  /** Un proyecto solo se pliega y despliega al pulsarlo; abrir algo es cosa de
   *  las filas de terminal. Así un clic en él no cambia lo que tienes delante
   *  (ni deshace una división). */
  rows() {
    const out = [];
    const fold = (id, byDefault) => (cx) => { toggleOpen(this.open, id, byDefault); cx.notify(); };
    const all = panes();
    const foc = focused();
    let sel = -1;
    spaces().forEach((s, i) => {
      const open = isOpen(this.open, s.id, s.active);
      if (i > 0) out.push({ key: `gap-${s.id}`, gap: true });
      out.push({
        key: `s-${s.id}`, addr: hex(i), branch: open ? "▼ " : "▶ ", label: s.name,
        tone: s.active ? "fg" : "mid", status: foldedStatus(s, open), ask: s.asking,
        click: fold(s.id, s.active),
      });
      if (!open) return;
      const activeTab = s.active ? s.tabs.find((t) => t.active) : null;
      for (const r of spaceRows(s, all)) {
        const t = r.tab;
        if (r.kind === "sep") { out.push({ key: `sep-${t.id}`, sep: true }); continue; }
        const p = r.pane;
        out.push({
          key: `p-${p.pane}`, branch: r.branch, label: r.text, icon: r.icon, tint: r.tint,
          tone: s.active && t.active ? "fg" : "mid", status: p.status, ask: p.asking,
          // Con el mosaico abierto y la terminal fuera de él, lo guarda y la abre.
          click: () => goToTarget({ tab: t.id, pane: p.pane, terminal: p.terminal }),
          terminal: p.terminal,
        });
        if (foc?.pane === p.pane) sel = out.length - 1;
        // Sin foco reconocible, la primera terminal de la pestaña activa sin fila propia.
        else if (sel < 0 && t === activeTab) sel = out.length - 1;
      }
      // El menú de herdr crea en el proyecto activo: solo cuelga de ese.
      if (s.active) out.push({
        key: `new-${s.id}`, branch: "└─ ", label: "[ + terminal ]", tone: "dim",
        click: () => openOverlay({ mod: "new-menu", kind: "popup", width: 250, height: 512 }),
      });
    });
    return { rows: out, sel };
  }

  // ---- vistas

  tree() {
    const c = C();
    const { rows, sel } = this.rows();
    const tone = (r, on) => (on ? c.inv : { fg: c.fg, mid: c.mid, dim: c.dim }[r.tone] ?? c.fg);
    // [mosaico] en la fila bajo el ratón: en qué casilla del mosaico (abierto o guardado) ponerla.
    const slots = !demoOn() && (mosaicOpen() || mosaicParked());
    let top = 0, barTop = 0;
    const lines = rows.map((r, i) => {
      const on = i === sel;
      if (i === sel) barTop = top;
      top += r.gap ? GAP : r.sep ? SEP : RH;
      if (r.gap) return div().id(r.key).h(GAP);
      if (r.sep) {
        // Línea tenue entre dos pestañas sin nombre.
        return h_flex().id(r.key).h(SEP).pl(24).pr(4).items_center()
          .opacity(this.revealed ? 1 : 0).transition("opacity", { duration: 160, delay: this.revealed ? i * 35 : 0 })
          .child(div().flex_1().h(1).bg(c.line));
      }
      return h_flex().id(r.key).h(RH).px(4).gap(0).items_center().cursor_pointer()
        .opacity(this.revealed ? 1 : 0).transition("opacity", { duration: 160, delay: this.revealed ? i * 35 : 0 })
        .text_color(tone(r, on))
        .on_click((_e, cx) => { sound("tick"); r.click(cx); })
        .when(slots && Boolean(r.terminal), (el) => el.on_hover((h, cx) => {
          if (h) this.hoverRow = r.key; else if (this.hoverRow === r.key) this.hoverRow = null;
          cx.notify();
        }))
        .when(Boolean(r.addr), (el) => el.child(div().flex_none().mr(6).text_color(on ? c.inv : c.dim).child(r.addr)))
        .child(div().flex_none().whitespace_nowrap().text_color(on ? c.inv : c.dim).child(r.branch))
        .when(Boolean(r.icon), (el) => el.child(div().flex_none().mr(6).flex().items_center().child(logo(r.icon, r.tint, on ? c.inv : tone(r, false)))))
        .child(div().flex_1().min_w(0).truncate().child(r.label))
        .when(Boolean(r.mark), (el) => el.child(blink(div().flex_none().ml(6).text_color(on ? c.inv : c.blocked)).child(r.mark)))
        .when(Boolean(r.status), (el) => el.child(div().flex_none().ml(6).child(statusTag(r.status, { ask: r.ask, ...(on ? { color: c.inv } : {}) }))))
        .when(slots && Boolean(r.terminal) && this.hoverRow === r.key, (el) => el.child(div().id(`slot-${r.key}`).flex_none().ml(6)
          .text_color(on ? c.inv : c.mid).hover((st) => st.text_color(on ? c.inv : c.fg)).tooltip("Elegir en qué casilla del mosaico va")
          .on_click((_e, cx) => { cx.stop_propagation(); sound("tick"); openSlotPicker(r.terminal); }).child(slotIcon())));
    });
    const bar = div().id("sel-bar").absolute().left(0).right(0).h(RH).top(barTop).bg(c.fg)
      .opacity(this.revealed && sel >= 0 ? 1 : 0)
      .transition("top", { duration: 160, easing: "ease-out" });
    return div().id("tree-scroll").flex_1().min_h(0).overflow_y_scrollbar()
      .child(div().relative().child(bar).children(lines));
  }

  logView() {
    const c = C();
    const col = { blocked: c.blocked, fg: c.fg, mid: c.mid, dim: c.dim };
    return v_flex().flex_none().gap(1).text_size(18)
      .child(div().text_color(c.mid).child("> REGISTRO"))
      .children(this.log.map((e) => {
        const ink = col[e.tone] ?? c.mid;
        // Hora, logo, quién y qué; si no cabe, se recorta el título y el estado sigue a la vista.
        let el = h_flex().id(`log-${e.id}`).gap(6).items_center().text_color(ink)
          .opacity(e.shown ? 1 : 0).transition("opacity", { duration: 450, easing: "ease-out" })
          .child(div().flex_none().child(e.at))
          .when(Boolean(e.who?.icon), (r) => r.child(logo(e.who.icon, e.who.tint, ink, 13)))
          .child(div().flex_shrink(1).min_w(0).truncate().child(e.who ? e.who.text : e.what))
          .when(Boolean(e.who), (r) => r.child(div().flex_none().whitespace_nowrap().child(e.what)));
        if (e.tone === "blocked" && e === this.log[this.log.length - 1]) el = blink(el, 0.2);
        return el;
      }));
  }

  /** Una fila de agente: nombre, estado y tiempo; la del monitor, invertida. */
  agentRow(a, shown, t) {
    const c = C();
    const on = a.address === shown;
    const ink = on ? c.inv : a.status === "done" || a.status === "idle" ? c.mid : c.fg;
    const since = this.since.get(a.address);
    const who = agentEntry(a);
    const key = `live-${a.address}`;
    const slots = !demoOn() && (mosaicOpen() || mosaicParked());
    return h_flex().id(key).h(RH).px(4).gap(6).items_center().cursor_pointer()
      .text_color(ink).when(on, (el) => el.bg(c.fg))
      .hover((s) => (on ? s : s.bg(c.faint)))
      .tooltip(`${on ? "Cerrar monitor" : "Ver en el monitor"} · doble clic: abrir su panel`)
      .on_click((e) => {
        const act = rowClick(e?.click_count ?? 1, shown, a.address);
        if (!act.focus) sound("tick");
        if (demoOn()) return;
        showMonitor(act.monitor);
        if (act.focus) goToAgent(act.focus);
      })
      .when(slots, (el) => el.on_hover((h, cx) => {
        if (h) this.hoverRow = key; else if (this.hoverRow === key) this.hoverRow = null;
        cx.notify();
      }))
      .when(Boolean(who.icon), (el) => el.child(logo(who.icon, who.tint, ink)))
      .child(div().flex_1().min_w(0).truncate().child(who.text))
      .child(statusTag(a.status, { ask: a.asking, color: a.status === "blocked" && !on ? undefined : ink }))
      .when(slots && this.hoverRow === key, (el) => el.child(div().id(`slot-${key}`).flex_none()
        .text_color(on ? c.inv : c.mid).hover((st) => st.text_color(on ? c.inv : c.fg)).tooltip("Elegir en qué casilla del mosaico va")
        .on_click((_e, cx) => { cx.stop_propagation(); sound("tick"); openSlotPicker(a.address); }).child(slotIcon())))
      .child(div().flex_none().w(40).text_color(on ? c.inv : c.mid).child(since == null ? "" : ago(t - since)));
  }

  section(id, title, list, max, empty) {
    const c = C();
    const shown = monitorAddr();
    const t = Date.now();
    return v_flex().flex_none().gap(2)
      .child(div().text_color(c.mid).child(`> ${title}${list.length ? ` (${list.length})` : ""}`))
      .child(list.length
        ? div().id(`${id}-scroll`).max_h(max * RH).overflow_y_scrollbar().child(v_flex().children(list.map((a) => this.agentRow(a, shown, t))))
        : div().px(4).text_color(c.dim).child(empty));
  }

  liveView(cx) {
    const all = agents();
    const pins = fijados(all), list = enCurso(all);
    // Refresca los "2m" cada 30 s, solo con algo que cuente y la ventana visible.
    if (this.since.size && !this.ticking && visible() && cx?.timer) {
      this.ticking = true;
      cx.timer.after(30000, (cx) => { this.ticking = false; cx.notify(); });
    }
    return v_flex().flex_none().gap(10)
      .when(pins.length > 0, (el) => el.child(this.section("pin", "FIJADOS", pins, PIN_ROWS, "")))
      .child(this.section("live", "EN CURSO", list, LIVE_ROWS, "sin actividad"));
  }

  /** Flujo de datos: corre más rápido cuantos más agentes trabajan, quieto sin
   *  trabajo, rojo y parpadeando con alguno bloqueado. Animación nativa. */
  stream() {
    const c = C();
    const { period, alert } = streamPace(agents());
    let el = div().id(`stream-${period ?? "stop"}`).flex_none().whitespace_nowrap().overflow_hidden()
      .text_color(alert ? c.blocked : period ? c.mid : c.dim);
    el = period ? frames(el, STREAM, period) : el.child(STREAM[0]);
    if (alert) el = blink(el, 0.35);
    return el;
  }

  /** "> DIRECTORIO" con el botón de plegar a riel a la derecha. */
  heading() {
    const c = C();
    return h_flex().flex_none().items_center().text_color(c.mid)
      .child(div().flex_1().child("> DIRECTORIO"))
      .child(div().id("fold").px(2).cursor_pointer().hover((s) => s.text_color(c.fg))
        .on_click(() => { sound("tick"); toggleRail(); }).tooltip("Plegar a riel").child("[<]"));
  }

  rail() {
    const c = C();
    const cell = (id, el, tip, act, on = false) => div().id(id).w(40).h(RH).flex().items_center().justify_center().cursor_pointer()
      .when(on, (e) => e.bg(c.fg).text_color(c.inv)).hover((s) => (on ? s : s.text_color(c.fg)))
      .tooltip(tip).on_click(() => { sound("tick"); act(); }).child(el);
    const glyph = (st, on) => {
      if (st === "working") return frames(div(), ["▖", "▘", "▝", "▗"], 220);
      if (st === "blocked") return blink(div().text_color(on ? c.inv : c.blocked)).child("!");
      if (st === "done") return div().child("✓");
      return div().text_color(on ? c.inv : c.dim).child("·");
    };
    const sep = () => div().text_color(c.dim).child("──");
    const STATE = { working: "trabajando", blocked: "bloqueado", done: "hecho" };
    return v_flex().size_full().items_center().gap(6).py(10).text_color(c.mid)
      .children(spaces().map((s) => {
        const st = spaceStatus(s), initials = s.name.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2).toUpperCase() || "··";
        const label = st ? h_flex().gap(1).items_center().child(initials).child(glyph(st, s.active)) : initials;
        return cell(`r-${s.id}`, label, st ? `${s.name} · ${s.asking ? "pregunta" : STATE[st]}` : s.name, () => go("space.select", { id: s.id }), s.active);
      }))
      .child(sep())
      .children(agents().map((a) => cell(`ra-${a.address}`, glyph(a.status, a.focused), agentName(a), () => goToAgent(a.address), a.focused)))
      .child(div().flex_1())
      .child(cell("r-unfold", "[>]", "Desplegar", toggleRail));
  }

  render(cx) {
    this.track(cx);
    const c = C();
    if (narrow()) return root(paper(div().size_full().border_r(1).border_color(c.line))).child(this.rail());
    return root(paper(v_flex().size_full().p(10).gap(10).border_r(1).border_color(c.line)))
      .child(this.heading())
      .child(this.tree())
      .child(this.liveView(cx))
      .child(this.stream())
      .child(this.logView());
  }
}
