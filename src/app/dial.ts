import { Runtime } from "../engine/runtime.ts";
import type { Scene } from "../engine/scene.ts";

/** How far each readout ranges, found by running the scene with every control at both ends. */
export function spans(scene: Scene): Record<string, [number, number]> {
  const shown = scene.values.filter((v) => v.label), out: Record<string, [number, number]> = {};
  const look = (run: Runtime) => { for (const v of shown) { const x = run.scope[v.id]!; if (!Number.isFinite(x)) continue; const s = out[v.id] ??= [x, x]; s[0] = Math.min(s[0], x); s[1] = Math.max(s[1], x); } };
  const tries: [string, number][] = [["", 0], ...scene.controls.flatMap((c): [string, number][] => [[c.id, c.min], [c.id, c.max]])];
  for (const [id, v] of tries) { const run = new Runtime(scene); if (id) { run.set(id, v); if (run.startsFrom(id)) run.restart(); } for (let i = 0; i < 90; i++) { look(run); run.advance(0.05); } }
  return Object.fromEntries(Object.entries(out).map(([id, [a, b]]) => {
    if (a >= 0 && a < b * 0.5) a = 0;
    const step = 10 ** Math.floor(Math.log10(Math.max(1e-9, b - a))) / 10;
    return [id, [Math.floor(a / step + 1e-6) * step, Math.ceil(b / step - 1e-6) * step]];
  }));
}

const NS = "http://www.w3.org/2000/svg", FROM = -130, TO = 130;
const at = (deg: number, r: number) => { const a = ((deg - 90) * Math.PI) / 180; return [80 + r * Math.cos(a), 80 + r * Math.sin(a)] as const; };
/** A round gauge. `set` takes a share from 0 to 1. */
export function dial(low: string, high: string): { svg: SVGSVGElement; set(share: number): void } {
  const svg = document.createElementNS(NS, "svg"), add = (tag: string, props: Record<string, string | number>, words = "") => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(props)) e.setAttribute(k, String(v)); e.textContent = words; svg.append(e); return e; };
  svg.setAttribute("viewBox", "0 0 160 146"); svg.setAttribute("class", "dial"); svg.setAttribute("aria-hidden", "true");
  const ticks = Array.from({ length: 41 }, (_, i) => { const d = FROM + ((TO - FROM) * i) / 40, [x1, y1] = at(d, i % 10 ? 69 : 67), [x2, y2] = at(d, 75); return add("line", { x1, y1, x2, y2, class: "tick" }); });
  const [ax, ay] = at(FROM, 56), [bx, by] = at(TO, 56), d = `M${ax} ${ay}A56 56 0 1 1 ${bx} ${by}`, length = (56 * Math.PI * (TO - FROM)) / 180;
  add("path", { d, class: "rail" }); const fill = add("path", { d, class: "fill", "stroke-dasharray": `${length} ${length * 2}` }), knob = add("circle", { r: 7, class: "knob" });
  const [lx, ly] = at(FROM, 56), [hx] = at(TO, 56);
  add("text", { x: lx, y: ly + 22, class: "end" }, low); add("text", { x: hx, y: ly + 22, class: "end" }, high);
  return { svg, set(share) {
    const s = Math.min(1, Math.max(0, Number.isFinite(share) ? share : 0)), [x, y] = at(FROM + (TO - FROM) * s, 56);
    fill.setAttribute("stroke-dashoffset", String(length * (1 - s))); knob.setAttribute("cx", String(x)); knob.setAttribute("cy", String(y));
    ticks.forEach((t, i) => { t.classList.toggle("on", i / 40 <= s + 0.001); });
  } };
}
