import { describe, expect, it } from "vitest";
import { compile } from "../src/engine/expr.ts";
import { Runtime } from "../src/engine/runtime.ts";
import { parseScene } from "../src/engine/scene.ts";
import { pendulum } from "./fixtures.ts";

const names = new Set(["x", "y"]);
const run = (s: string, scope = {}) => compile(s, names)(scope);

describe("formulas", () => {
  it.each([["1+2*3", 7], ["(1+2)*3", 9], ["-2^2", -4], ["2^3^2", 512], ["2^-1", 0.5], ["7%3", 1], ["-1%3", 2], ["1<2 && 3>2", 1], ["0||0", 0], ["!0", 1],
    ["1 ? 2 : 0 ? 3 : 4", 2], ["0 ? 2 : 0 ? 3 : 4", 4], ["max(1,5,3)", 5], ["clamp(9,0,4)", 4], ["1.5e2", 150], ["10-4-3", 3], ["cos(pi)", -1]])("%s = %d", (s, want) => {
    expect(run(s)).toBeCloseTo(want, 9);
  });
  it("reads names", () => { expect(run("x*y", { x: 3, y: 4 })).toBe(12); });
  it.each(["z", "constructor", "__proto__", "x.y", "x['a']", "fetch(1)", "constructor(1)", "toString()", "1+", "(1", "1 2", "", "x=1", "`a`", "sin()", "sin(1,2)"])("refuses %s", (s) => {
    expect(() => compile(s, names)).toThrow();
  });
  it("refuses nesting that would overflow the stack", () => {
    expect(() => compile("(".repeat(200) + "1" + ")".repeat(200), names)).toThrow(/deep/);
    expect(() => compile("-".repeat(300) + "1", names)).toThrow(/deep/);
  });
});

describe("reading a scene", () => {
  const broken = (change: (s: any) => void) => { const s: any = pendulum(); change(s); return parseScene(s, 700).problems.map((p) => `${p.where}: ${p.what}`).join("\n"); };
  it("accepts a good one", () => { expect(parseScene(pendulum(), 700).problems).toEqual([]); });
  it.each([
    ["an unknown name", (s: any) => { s.values[0].expr = "speed*2"; }, /values\[period\]\.expr: unknown name "speed"/],
    ["a duplicate id", (s: any) => { s.draw[0].id = "bob"; }, /used twice/],
    ["a built-in name", (s: any) => { s.controls[0].id = "sin"; }, /built-in/],
    ["a point off the photo", (s: any) => { s.parts[0].outline[0] = [480, 5000]; }, /off the photo/],
    ["a colour that is not hex", (s: any) => { s.draw[0].color = "url(x)"; }, /hex colour/],
    ["a tap on a slider", (s: any) => { s.parts[0].tap = "len"; }, /not a toggle/],
    ["a setting out of range", (s: any) => { s.checks[0].set.len = 99; }, /between 0.2 and 2/],
    ["no checks", (s: any) => { s.checks = []; }, /at least one check/],
    ["a default outside its range", (s: any) => { s.controls[0].default = 9; }, /controls\[len\]\.default/],
  ])("reports %s", (_n, change, want) => { expect(broken(change)).toMatch(want); });
  it("reports every problem at once", () => { expect(broken((s) => { s.title = ""; s.draw[0].color = "red"; s.values[0].expr = "1+"; }).split("\n")).toHaveLength(3); });
  it.each([null, 3, "x", [], {}])("survives %j", (x) => { expect(parseScene(x, 700).scene).toBeNull(); });
});

describe("running a scene", () => {
  const make = () => new Runtime(parseScene(pendulum(), 700).scene!);
  it.each([0.5, 1, 2])("swings a %d m pendulum at the textbook speed", (len) => {
    const r = make(); r.set("len", len); r.restart();
    let crossings = 0, first = 0, last = 0, before = r.scope.a!;
    for (let i = 0; i < 120 * 30; i++) {
      r.run(1 / 120);
      if (before < 0 && r.scope.a! >= 0) { crossings++; if (!first) first = r.scope.t!; last = r.scope.t!; }
      before = r.scope.a!;
    }
    expect((last - first) / (crossings - 1)).toBeCloseTo(2 * Math.PI * Math.sqrt(len / 9.81), 2);
  });
  it("does not lose or gain energy", () => {
    const r = make(); let peak = 0; r.run(60);
    for (let i = 0; i < 480; i++) { r.run(1 / 120); peak = Math.max(peak, Math.abs(r.scope.a!)); }
    expect(peak).toBeCloseTo(0.1, 3);
  });
  it("gives the same result for any frame rate", () => {
    const a = make(), b = make();
    for (let i = 0; i < 60; i++) a.advance(1 / 60);
    for (let i = 0; i < 20; i++) b.advance(1 / 20);
    expect(a.scope.a).toBeCloseTo(b.scope.a!, 2);
  });
  it("keeps controls inside their range and ignores unknown ones", () => {
    const r = make(); r.set("len", 50); r.set("nope", 1); r.set("len", NaN);
    expect(r.scope.len).toBe(2); expect(r.scope.nope).toBeUndefined();
  });
});

describe("untrusted and awkward scenes", () => {
  it("reports an id that is not text", () => {
    const s = pendulum(); (s.controls as unknown[]).push({ id: { toString: 0 }, label: "x", kind: "toggle", default: 0 });
    expect(parseScene(s, 700).problems.map((p) => p.what).join()).toMatch(/short name/);
  });
  it("keeps the size of flow dots drawable", () => {
    const s = pendulum(); (s.draw as unknown[]).push({ id: "f", type: "flow", path: [[100, 100], [300, 100]], color: "#112233", speed: 50, size: -6 });
    expect(parseScene(s, 700).scene!.draw.find((d) => d.id === "f")).toMatchObject({ size: 1 });
  });
  it("knows which controls only set the start", () => {
    const s = pendulum(); s.controls.push({ id: "begin", label: "Start angle", kind: "slider", min: 0, max: 1, step: 0.1, default: 0.2 } as never); (s.state[0] as { init: unknown }).init = "begin";
    const run = new Runtime(parseScene(s, 700).scene!);
    expect(run.startsFrom("begin")).toBe(true);
    for (const c of pendulum().controls) expect(run.startsFrom(c.id)).toBe(false);
  });
});
