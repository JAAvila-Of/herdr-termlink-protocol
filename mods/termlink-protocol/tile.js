// Cabecera de una casilla del MOSAICO: logo proyecto · título  [ESTADO] [IR] [X].
// Debajo, el layout pone la terminal en vivo. Un clic le da el teclado; doble
// clic (o IR) cierra el mosaico y va a su panel; X la quita del mosaico.
// En un hueco de una distribución: [ HUECO n ], y debajo la lista (slot.js).

import { div, image, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { props, terminals, focused, run } from "herdr";
import { C, root, statusTag, sound, dropFromMosaic, goFromMosaic, mosaicSettled } from "./kit.js";
import { agents, panes, spaces } from "./world.js";
import { agentEntry, paneHead } from "./dir.js";

export default class Tile {
  init() { this.gone = false; }

  render(cx) {
    const c = C();
    const addr = props()?.terminal;
    if (!addr) {
      return root(h_flex().id(`tile-hueco-${props()?.slot}`).size_full().px(8).gap(8).items_center().border_b(1).border_color(c.line), 19)
        .text_color(c.dim)
        .child(div().flex_none().text_color(c.mid).child(`[ HUECO ${(props()?.slot ?? 0) + 1} ]`))
        .child(div().flex_1().min_w(0).truncate().child("elige abajo qué terminal va aquí"));
    }
    const a = agents().find((x) => x.address === addr);

    // Su terminal terminó: fuera del mosaico (una vez; fuera del render).
    const alive = a || terminals().some((t) => t.address === addr);
    if (addr && !alive && !this.gone && mosaicSettled()) {
      this.gone = true;
      cx.timer.after(50, () => dropFromMosaic(addr));
    }

    const on = focused()?.terminal === addr;
    const ink = on ? c.inv : c.fg;
    const btn = (id, label, text, act) => div().id(id).flex_none().px(2).text_color(on ? c.inv : c.mid).cursor_pointer()
      .hover((s) => s.text_color(on ? c.inv : c.fg)).tooltip(text)
      .on_click((_e, cx) => { cx.stop_propagation(); sound("tick"); act(); }).child(label);
    // Una shell no es agente: se nombra como su cabecera de panel.
    const pn = a ? null : panes().find((p) => p.terminal === addr);
    const who = a ? agentEntry(a) : pn ? paneHead(pn, spaces().find((s) => s.tabs.some((t) => t.id === pn.tab))?.name) : { icon: null, text: addr ?? "" };
    const pic = who.icon && (who.tint ? svg(who.icon).size(14).flex_none().text_color(ink) : image(who.icon).w(14).h(14).flex_none());

    // El color va después de root(), que pone el de fósforo: si no, con foco el
    // nombre saldría del mismo color que el fondo invertido.
    return root(h_flex().id(`tile-${addr}`).size_full().px(8).gap(8).items_center()
      .when(on, (el) => el.bg(c.fg)).border_b(1).border_color(c.line).cursor_pointer(), 19)
      .text_color(ink)
      .tooltip("Clic: escribir aquí · doble clic: ir a su panel")
      .on_click((e) => {
        if ((e?.click_count ?? 1) >= 2) goFromMosaic(addr);
        else run("pane.focus", { terminal: addr });
      })
      .when(Boolean(pic), (el) => el.child(pic))
      .child(div().flex_1().min_w(0).truncate().child(who.text))
      .when(Boolean(a?.status), (el) => el.child(statusTag(a.status, { ask: a.asking, ...(on && a.status !== "blocked" ? { color: c.inv } : {}) })))
      .child(btn(`tile-go-${addr}`, "[IR]", "Ir a su panel (cierra el mosaico)", () => goFromMosaic(addr)))
      .child(btn(`tile-x-${addr}`, "[X]", "Quitar del mosaico", () => dropFromMosaic(addr)));
  }
}
