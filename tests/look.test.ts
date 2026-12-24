import { describe, expect, it } from "vitest";
import { spans } from "../src/app/dial.ts";
import { heart } from "../src/app/player.ts";
import { contains } from "../src/engine/geometry.ts";
import type { Pixels } from "../src/engine/ink.ts";
import { clearWhite, onWhite } from "../src/engine/render.ts";
import { type Scene, parseScene } from "../src/engine/scene.ts";
import engine from "../eval/runs/pulley/scene.json";

const picture = (back: number, dot: [number, number, number]): Pixels => {
  const p: Pixels = { width: 40, height: 30, data: new Uint8ClampedArray(40 * 30 * 4) };
  for (let i = 0; i < 1200; i++) { const inside = i % 40 > 12 && i % 40 < 26 && i > 400 && i < 800; p.data.set(inside ? [...dot, 255] : [back, back, back, 255], i * 4); }
  return p;
};
const at = (p: Pixels, x: number, y: number) => [...p.data.slice((y * p.width + x) * 4, (y * p.width + x) * 4 + 4)];

describe("pictures on plain white", () => {
  it("are told apart from photos of paper", () => { expect(onWhite(picture(255, [20, 40, 200]))).toBe(true); expect(onWhite(picture(236, [20, 40, 200]))).toBe(false); });
  it("lose the white around them and keep the drawing", () => { const p = picture(255, [20, 40, 200]); clearWhite(p); expect(at(p, 2, 2)[3]).toBe(0); expect(at(p, 18, 15)).toEqual([20, 40, 200, 255]); });
  it("keep white that is enclosed by the drawing", () => { const p = picture(255, [20, 40, 200]); p.data.set([255, 255, 255, 255], (15 * 40 + 18) * 4); clearWhite(p); expect(at(p, 18, 15)[3]).toBe(255); });
  it("keep a soft shadow looking the same on white", () => {
    const p = picture(255, [20, 40, 200]); p.data.set([210, 214, 230, 255], (3 * 40 + 3) * 4); clearWhite(p);
    const [r, g, b, a] = at(p, 3, 3) as [number, number, number, number], back = [r, g, b].map((v) => Math.round((v * a) / 255 + 255 - a));
    [210, 214, 230].forEach((v, i) => { expect(Math.abs(back[i]! - v)).toBeLessThanOrEqual(3); });
  });
});

describe("dials", () => {
  it("span everything the controls can reach", () => {
    const { scene } = parseScene(engine, engine.height), s = spans(scene!), shown = scene!.values.filter((v) => v.label);
    expect(Object.keys(s).sort()).toEqual(shown.map((v) => v.id).sort());
    for (const [low, high] of Object.values(s)) { expect(Number.isFinite(low + high)).toBe(true); expect(high).toBeGreaterThanOrEqual(low); }
  });
});

describe("the pin of a part", () => {
  const square = (x: number, y: number, r: number) => [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]];
  const scene = (parts: object[]) => ({ title: "t", height: 600, controls: [], state: [], values: [], parts, draw: [], erase: [], whatIf: [], checks: [] }) as unknown as Scene;
  it("sits in the middle when nothing covers it", () => { const s = scene([{ id: "a", name: "A", outline: square(300, 300, 100) }]); expect(heart(s, s.parts[0]!)).toEqual([300, 300]); });
  it("moves to where a covered part can still be seen", () => {
    const s = scene([{ id: "a", name: "A", outline: square(300, 300, 200) }, { id: "b", name: "B", outline: square(300, 300, 100) }]), at = heart(s, s.parts[0]!);
    expect(contains(s.parts[0]!.outline, ...at)).toBe(true); expect(contains(s.parts[1]!.outline, ...at)).toBe(false);
  });
});
