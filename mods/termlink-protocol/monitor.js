// Cabecera del monitor: [◄][►] logo proyecto · título  [ESTADO] [*] [IR] [X].
// Debajo, el layout pone la terminal en vivo (nodo monitor-term).
// ◄ ► recorren los agentes en curso o recién terminados, en orden fijo; IR va a su panel y cierra el monitor; X lo cierra.

import { div, image, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { terminals } from "herdr";
import { agents } from "./world.js";
import { C, root, statusTag, sound, monitorAddr, showMonitor, stepMonitor, goToMonitored, pin, tip } from "./kit.js";
import { ronda, stepAddr, monitorable, deadMonitorStep } from "./live.js";
import { agentEntry } from "./dir.js";

export default class Monitor {
  init() { this.leaving = false; this.gone = null; this.tries = 0; }

  render(cx) {
    const c = C();
    const addr = monitorAddr();
    const all = agents();
    const a = all.find((x) => x.address === addr);

    // Su terminal terminó: a la siguiente en curso, si no se puede cerrarlo, y si
    // tampoco, se queda quieto. Fuera del render.
    const alive = a || terminals().some((t) => t.address === addr);
    if (addr && !alive && !this.leaving) {
      if (this.gone !== addr) { this.gone = addr; this.tries = 0; }
      const step = deadMonitorStep(this.tries);
      if (step) {
        this.tries += 1;
        this.leaving = true;
        cx.timer.after(50, () => { this.leaving = false; showMonitor(step === "next" ? stepAddr(monitorable(ronda(all), null), null, 1) : null); });
      }
    }

    const btn = (id, label, tip, act) => div().id(id).flex_none().px(2).text_color(c.mid).cursor_pointer()
      .hover((s) => s.text_color(c.fg)).tooltip(tip)
      .on_click((_e, cx) => { cx.stop_propagation(); sound("tick"); act(); }).child(label);
    const who = a ? agentEntry(a) : { icon: null, text: addr ?? "" };
    const pic = who.icon && (who.tint ? svg(who.icon).size(14).flex_none().text_color(c.fg) : image(who.icon).w(14).h(14).flex_none());

    return root(h_flex().size_full().px(8).gap(8).items_center().text_color(c.fg).border_b(1).border_color(c.line), 19)
      .child(btn("mon-prev", "[◄]", tip("Anterior en curso", "termlink-protocol.prev"), () => stepMonitor(-1)))
      .child(btn("mon-next", "[►]", tip("Siguiente en curso", "termlink-protocol.next"), () => stepMonitor(1)))
      .when(Boolean(pic), (el) => el.child(pic))
      .child(div().flex_1().min_w(0).truncate().child(who.text))
      .when(Boolean(a?.status), (el) => el.child(statusTag(a.status, { ask: a.asking })))
      .when(Boolean(a), (el) => el.child(btn("mon-pin", "[*]", tip(a.pinned ? "Soltar" : "Fijar: siempre a la vista", "termlink-protocol.fijar"),
        () => pin({ terminal: a.address, pinned: !a.pinned })).when(a.pinned, (b) => b.text_color(c.fg))))
      .when(Boolean(addr), (el) => el.child(btn("mon-go", "[IR]", tip("Ir a su panel", "termlink-protocol.ir"), goToMonitored)))
      .child(btn("mon-close", "[X]", tip("Cerrar monitor", "termlink-protocol.monitor"), () => showMonitor(null)));
  }
}
