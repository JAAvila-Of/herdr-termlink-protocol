// Piezas comunes del tráfico de la línea de comando (chatter.js, mensajes.js,
// lengua.js): azar con semilla, líneas y medidas de tiempo. Lógica pura, sin imports.

/** Aleatorio con semilla (mulberry32), para tests; en vivo vale Math.random. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
export const pick = (r, list) => list[Math.floor(r() * list.length)];
export const two = (n) => String(n).padStart(2, "0");
export const hex4 = (r) => int(r, 0, 0xffff).toString(16).toUpperCase().padStart(4, "0");
export const mhz = (r) => (int(r, 1000, 1599) / 10).toFixed(1);
export const short = (s, n = 34) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

/** Elige con pesos: [[cosa, peso], …]. */
export function weighted(r, list) {
  let x = r() * list.reduce((n, [, w]) => n + w, 0);
  for (const [v, w] of list) if ((x -= w) < 0) return v;
  return list[list.length - 1]?.[0];
}

export const line = (text, tone, hold, trail) => ({ text, tone, hold, ...(trail ? { trail } : {}) });
// Paso intermedio de una secuencia (se lee y sigue) y su final (se queda más).
export const step = (r, text, tone = "dim") => line(text, tone, int(r, 1100, 1800));
export const last = (r, text, tone = "mid", trail) => line(text, tone, int(r, 2600, 4000), trail);

/** Medidor de señal de 0 a 4 rayas. ▁▂▃ salen con huecos en la letra del layout. */
export const meter = (n) => "▰".repeat(n) + "▱".repeat(4 - n);

const BAR = 10;
export const bar = (pct) => "▰".repeat(Math.round((pct / 100) * BAR)) + "▱".repeat(BAR - Math.round((pct / 100) * BAR));

export const MIN = 60e3, HOUR = 60 * MIN;

/** Hace cuánto: HACE 5 MIN, HACE 3 H, HACE 2 DÍAS. */
export function since(ms) {
  const m = Math.max(1, Math.round(ms / MIN));
  if (m < 60) return `HACE ${m} MIN`;
  const h = Math.round(m / 60);
  return h < 48 ? `HACE ${h} H` : `HACE ${Math.round(h / 24)} DÍAS`;
}

/** Cuánto falta, para plazos: 40 MIN, 2 H. */
export function span(ms) {
  const m = Math.max(1, Math.round(ms / MIN));
  return m < 60 ? `${m} MIN` : `${Math.round(m / 60)} H`;
}

export const hhmm = (ms) => { const d = new Date(ms); return `${two(d.getHours())}:${two(d.getMinutes())}`; };
export const stamp = (ms) => { const d = new Date(ms); return `${two(d.getDate())}.${two(d.getMonth() + 1)} ${hhmm(ms)}`; };

export const night = (snap) => snap.hour != null && snap.hour >= 0 && snap.hour < 6;
export const working = (snap) => snap.agents.filter((a) => a.status === "working").length;

// Sílabas para nombres inventados: viajeros, naves, lugares, especies.
const SYL = ["OR", "VEN", "KA", "LIS", "DRA", "MO", "TEK", "SU", "RAN", "IL", "BO", "ZE", "NAR", "U", "QUI", "SEL", "TA", "MER", "GO", "LEN"];
export const coined = (r, lo, hi) => Array.from({ length: int(r, lo, hi) }, () => pick(r, SYL)).join("");
export const cap = (s) => s[0] + s.slice(1).toLowerCase();
