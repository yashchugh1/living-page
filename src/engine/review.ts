import { fill, findInk, type Pixels } from "./ink.ts";
import { place, pose } from "./render.ts";
import { Runtime } from "./runtime.ts";
import type { Part, Problem, Scene } from "./scene.ts";
import { bounds, type Point } from "./geometry.ts";

type Settings = Record<string, number>;

/** Everything a person could see on the photo at this moment, as numbers. */
export function look(run: Runtime): number[] {
  const s = run.scene, out: number[] = [];
  for (const p of s.parts) {
    if (p.move) { const q = pose(p, run); out.push(q.dx, q.dy, q.turn * 100, q.sx * 100, q.sy * 100, q.opacity * 100); }
    if (p.tint) out.push(run.get(p.tint.amount) * 100);
  }
  for (const d of s.draw) {
    const on = d.show === undefined || run.get(d.show) > 0;
    const parts = d.type === "line" ? [...d.points.flat(), d.width, d.alpha ?? 1] : d.type === "flow" ? [d.speed] : d.type === "glow" ? [d.x, d.y, d.radius, d.strength] : d.type === "dot" ? [d.x, d.y, d.radius] : [d.x, d.y, ...[...d.text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!)];
    out.push(...(on ? [1, ...parts.map((e) => run.get(e) * (d.type === "glow" || d.type === "text" ? 100 : 1))] : [0, ...parts.map(() => 0)]));
  }
  return out;
}
export const same = (a: number[], b: number[]) => a.every((x, i) => Math.abs(x - b[i]!) < 0.5);

function start(scene: Scene, set: Settings): Runtime {
  const run = new Runtime(scene);
  for (const [id, v] of Object.entries(set)) run.set(id, v);
  run.restart();
  return run;
}

/** Every combination of the lowest and highest setting, up to 32. */
function corners(scene: Scene): Settings[] {
  let all: Settings[] = [{}];
  for (const c of scene.controls) all = all.flatMap((s) => [{ ...s, [c.id]: c.min }, { ...s, [c.id]: c.max }]);
  return all;
}
const describe = (s: Settings) => Object.entries(s).map(([k, v]) => `${k}=${v}`).join(", ") || "the default settings";

/** Longest that a review may take. It runs in the page, which cannot answer clicks meanwhile. */
const PATIENCE = 6000;

/** Runs a valid scene through its own claims and through everything a person could do to it. */
export function review(scene: Scene, photo?: Pixels, patience = PATIENCE): Problem[] {
  const problems: Problem[] = [];
  const bad = (where: string, what: string) => { if (!problems.some((p) => p.where === where)) problems.push({ where, what }); };

  const deadline = performance.now() + patience, late = () => performance.now() > deadline;
  const tooSlow: Problem[] = [{ where: "values", what: "take too long to calculate; use fewer and much shorter formulas" }];

  for (const [i, c] of scene.checks.entries()) {
    if (late()) return tooSlow;
    const where = `checks[${i}]`;
    if (typeof c.expect === "number" || !/[A-Za-z]/.test(c.expect)) { bad(where, `"${c.expect}" is always the same, so it proves nothing`); continue; }
    const run = start(scene, c.set);
    run.run(c.after ?? 0);
    const got = run.get(c.expect);
    if (!Number.isFinite(got) || got === 0) {
      const names = [...new Set(c.expect.match(/[A-Za-z_]\w*/g))].filter((n) => n in run.scope).map((n) => `${n}=${Number(run.scope[n]!.toFixed(4))}`).join(", ");
      bad(where, `the claim "${c.claim}" is false: ${c.expect} with ${describe(c.set)} after ${c.after ?? 0}s gave ${names}`);
    }
  }

  const middle = (p: Part, q: ReturnType<typeof pose>): Point => { const b = bounds(p.outline); return place(q, [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]); };
  const away = ([x, y]: Point) => x < -40 || x > 1040 || y < -40 || y > scene.height + 40;
  const inspect = (run: Runtime, set: Settings, ends = true) => {
    for (const [id, v] of Object.entries(run.scope)) if (!Number.isFinite(v) || Math.abs(v) > 1e7) bad(id, `becomes ${v} with ${describe(set)} after ${run.scope.t!.toFixed(1)}s; guard the division or limit it`);
    for (const p of scene.parts) if (p.move) {
      const raw = Object.entries(p.move).filter(([key, e]) => key !== "pivot" && e !== undefined && !Number.isFinite(run.get(e as string)));
      if (raw.length) bad(`parts[${p.id}].move`, `${raw[0]![0]} is not a finite number with ${describe(set)}`);
      if (!ends) continue;
      const q = pose(p, run), [x, y] = middle(p, q);
      if (away([x, y])) bad(`parts[${p.id}].move`, `carries the part off the photo to (${x.toFixed(0)}, ${y.toFixed(0)}) with ${describe(set)}`);
      if (Math.abs(q.sx) > 5 || Math.abs(q.sy) > 5) bad(`parts[${p.id}].move`, `scales the part by ${Math.max(Math.abs(q.sx), Math.abs(q.sy)).toFixed(1)} with ${describe(set)}`);
    }
    for (const d of scene.draw) if (d.type === "line" && (d.show === undefined || run.get(d.show) > 0) && !d.points.flat().every((e) => Number.isFinite(run.get(e)))) bad(`draw[${d.id}]`, `has a point that is not a finite number with ${describe(set)}`);
  };
  for (const set of [{}, ...corners(scene)]) {
    const run = start(scene, set);
    for (let k = 0; k <= 16; k++) { if (late()) return tooSlow; inspect(run, set); run.run(0.25); }
  }
  // Between the ends too, on the slider's own stops: a lens has no image at one exact distance.
  for (const c of scene.controls) if (c.kind === "slider") {
    const stops = Math.min(200, Math.max(1, Math.round((c.max - c.min) / c.step))), gone = new Map<Part, number[]>();
    for (let k = 1; k < stops; k++) {
      if (late()) return tooSlow;
      const set = { [c.id]: c.min + ((c.max - c.min) * k) / stops }, run = start(scene, set), exact = { [c.id]: run.scope[c.id]! };
      inspect(run, exact, false);
      for (const p of scene.parts) if (p.move && away(middle(p, pose(p, run)))) gone.set(p, [...(gone.get(p) ?? []), run.scope[c.id]!]);
      if (k % Math.ceil(stops / 8) === 0) for (let n = 0; n < 4; n++) { run.run(0.5); inspect(run, exact, false); }
    }
    // A few stops are fine: the image in a lens really does leave the page near one distance.
    for (const [p, at] of gone) if (at.length > stops * 0.35) bad(`parts[${p.id}].move`, `carries the part off the photo for much of the "${c.label}" slider, from ${c.id}=${at[0]} to ${c.id}=${at.at(-1)}`);
  }

  const others = (id: string) => corners({ ...scene, controls: scene.controls.filter((c) => c.id !== id) });
  for (const c of scene.controls) {
    const matters = others(c.id).concat({}).some((set) => {
      if (late()) return true;
      // The middle counts too: the two ends of a full circle look the same.
      const runs = [c.min, ...(c.kind === "slider" ? [c.min + (c.max - c.min) * 0.4] : []), c.max].map((v) => start(scene, { ...set, [c.id]: v }));
      for (let k = 0; k < 8; k++) { if (runs.some((r) => !same(look(runs[0]!), look(r)))) return true; for (const r of runs) r.run(0.3); }
      return false;
    });
    if (!matters) bad(`controls[${c.id}]`, `changing "${c.label}" changes nothing on the photo`);
  }

  if (late()) return tooSlow;

  for (const p of scene.parts) if (p.drag && p.move) {
    const c = scene.controls.find((c) => c.id === p.drag!.control)!, b = bounds(p.outline), centre: Point = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
    const [low, high] = [c.min, c.max].map((v) => { const run = start(scene, { [c.id]: v }); run.run(p.drag!.restart ? 0 : 3); return place(pose(p, run), centre); }) as [Point, Point];
    const want = [p.drag.to[0] - p.drag.from[0], p.drag.to[1] - p.drag.from[1]] as const, got = [high[0] - low[0], high[1] - low[1]] as const;
    const size = Math.hypot(...want), forward = (want[0] * got[0] + want[1] * got[1]) / size;
    if (forward < size * 0.4 || forward > size * 2.5) bad(`parts[${p.id}].drag`, `the handle travels (${want.map(Math.round)}) but the part moves (${got.map(Math.round)}); make the part follow the finger${p.drag.restart ? "" : "; if the part also moves by itself, add \"restart\": true and let the control set where it starts"}`);
  }

  if (photo) {
    const ink = findInk(photo), scale = photo.width / 1000;
    for (const p of scene.parts) {
      let inside = 0, dark = 0;
      fill(p.outline, scale, photo.width, photo.height, (i) => { inside++; dark += ink[i]!; });
      if (inside && dark / inside < 0.004) { const b = bounds(p.outline); bad(`parts[${p.id}].outline`, `covers blank paper around (${((b.x0 + b.x1) / 2).toFixed(0)}, ${((b.y0 + b.y1) / 2).toFixed(0)}); find where "${p.name}" really is`); }
    }
  }
  return problems;
}
