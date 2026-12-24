import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { place, pose } from "../src/engine/render.ts";
import { Runtime } from "../src/engine/runtime.ts";
import { parseScene, type Scene } from "../src/engine/scene.ts";
import type { Point } from "../src/engine/geometry.ts";

const load = (name: string): Scene => { const raw = JSON.parse(readFileSync(join(import.meta.dirname, "..", "gallery", `${name}.json`), "utf8")) as { height: number }; return parseScene(raw, raw.height).scene!; };
const start = (scene: Scene, set: Record<string, number> = {}) => { const run = new Runtime(scene); for (const [k, v] of Object.entries(set)) run.set(k, v); run.restart(); return run; };
const part = (scene: Scene, id: string) => scene.parts.find((p) => p.id === id)!;

// The rules in eval/rubric.md, "Third set".
describe("the engine", () => {
  const scene = load("engine"), run = start(scene), seen: Record<string, number>[] = []; for (let i = 0; i < 600; i++) { run.advance(0.01); seen.push({ ...run.scope }); }
  it("keeps the rod joined to the crank all the way round", () => {
    const r = start(scene), rod = part(scene, "rod"), crank = part(scene, "crank"), centre = crank.move!.pivot!, wrist = rod.move!.pivot!;
    // The crank's pin, found from the crank alone, and the rod's lower end, found from the rod alone.
    const pin0: Point = [centre[0], centre[1] - 1.05 * 59.672], first = pose(rod, r), at = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const big = place(pose(crank, r), pin0), c = Math.cos(-first.turn), s = Math.sin(-first.turn), u = big[0] - wrist[0] - first.dx, v = big[1] - wrist[1] - first.dy, own: Point = [wrist[0] + (u * c - v * s) / first.sx, wrist[1] + (u * s + v * c) / first.sy];
    for (let i = 0; i < 60; i++) { r.advance(0.1); expect(at(place(pose(crank, r), pin0), place(pose(rod, r), own))).toBeLessThan(6); }
  });
  it("opens the inlet only on intake and the outlet only on exhaust, and fires after the squeeze", () => {
    for (const q of seen) { if (q.inlet! > 0.02) expect(q.stroke).toBe(1); if (q.outlet! > 0.02) expect(q.stroke).toBe(4); if (q.power! > 2) expect(q.stroke).toBe(3); }
  });
  it("moves the piston up and down twice in four strokes", () => { const y = seen.map((q) => q.fall!); expect(y.filter((v, i) => i && i < y.length - 1 && v < y[i - 1]! && v <= y[i + 1]!).length).toBe(2); });
});

describe("the gearbox", () => {
  const scene = load("gearbox");
  it("rolls without slipping, whichever part is held", () => {
    for (const held of [0, 1]) { const run = start(scene, { held, motor: 60 }); run.run(3); const { sunTurn: s, carrierTurn: c, ringTurn: r } = run.scope as Record<string, number>, planet = 2 * c! - s!;
      // Teeth passing each meeting point, seen from the carrier: 18 on the sun, 18 on a planet, 54 on the ring.
      expect(18 * (s! - c!) + 18 * (planet - c!)).toBeCloseTo(0, 6); expect(18 * (planet - c!) - 54 * (r! - c!)).toBeCloseTo(0, 6); }
  });
  it("carries the planets round in the same direction as the sun", () => { const run = start(scene, { held: 1, motor: 60 }); run.run(1); expect(run.scope.carrierTurn).toBeCloseTo(90, 0); });
});

describe("the eye", () => {
  const scene = load("eye"), settle = (set: Record<string, number>) => { const run = start(scene); for (const [k, v] of Object.entries(set)) run.set(k, v); run.run(4); return run.scope as Record<string, number>; };
  it("bends more for a nearer candle and makes a larger picture", () => { const near = settle({ distance: 25 }), far = settle({ distance: 115 }); expect(near.power).toBeGreaterThan(far.power! + 2); expect(near.grow).toBeGreaterThan(far.grow!); });
  it("brings the rays together on the retina only when it can focus", () => { expect(Math.abs(settle({ distance: 25, soft: 1 }).miss!)).toBeLessThan(0.05); expect(settle({ distance: 25, soft: 0 }).miss).toBeGreaterThan(3); });
});

describe("the dam", () => {
  const scene = load("dam"), settle = (gate: number, head: number) => { const run = start(scene, { gate, head }); run.run(8); return run.scope as Record<string, number>; };
  it("makes more power with more water, more power from deeper water, and none when shut", () => {
    expect(settle(80, 50).power).toBeGreaterThan(settle(40, 50).power!); expect(settle(0, 60).power).toBeCloseTo(0, 3);
    const deep = settle(60, 60), low = settle(60, 30); expect(deep.power! / deep.flow!).toBeCloseTo((2 * low.power!) / low.flow!, 4);
  });
});

describe("the home", () => {
  it("balances its power at every moment and keeps the battery between empty and full", () => {
    const scene = load("home");
    for (const sunshine of [0, 30, 100]) for (const car of [0, 1]) for (const heat of [0, 1]) { const run = start(scene, { sunshine, car, heat }); for (let i = 0; i < 1200; i++) { run.advance(0.05); const q = run.scope as Record<string, number>; expect(q.solar! + q.buy! - q.sell! - q.store! - q.use!).toBeCloseTo(0, 6); expect(q.charge! >= -0.001 && q.charge! <= 100.001).toBe(true); } }
  });
});

describe("the clock", () => {
  const scene = load("clock");
  it("moves the wheel one way only, half a tooth for each swing", () => {
    const run = start(scene); let last = run.scope.wheelTurn!; const first = last;
    for (let i = 0; i < 1000; i++) { run.advance(0.01); expect(run.scope.wheelTurn!).toBeGreaterThanOrEqual(last - 1e-9); last = run.scope.wheelTurn!; }
    expect((last - first) / 6).toBeGreaterThan(8.9); expect((last - first) / 6).toBeLessThan(11.1);
  });
  it("always rests with a tooth against the tip that is down", () => {
    // Teeth stand every 12 degrees from the top; the tips reach the wheel 45 degrees to either side.
    const run = start(scene); for (let i = 0; i < 400; i++) { run.advance(0.01); const q = run.scope as Record<string, number>; if (Math.abs(q.swing!) < 3) continue; const tip = q.swing! > 0 ? -45 : 45; expect((((tip - q.wheelTurn!) % 12) + 12) % 12).toBeCloseTo(0, 6); }
  });
  it("slows with the square root of its length and ignores the weight of the bob", () => {
    const tick = (set: Record<string, number>) => start(scene, set).scope.tick!; expect(tick({ long: 100 }) / tick({ long: 64 })).toBeCloseTo(1.25, 6); expect(tick({ mass: 3 })).toBe(tick({ mass: 0.5 }));
  });
});
