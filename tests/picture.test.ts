import { createCanvas } from "@napi-rs/canvas";
import { describe, expect, it } from "vitest";
import { separate, type Pixels } from "../src/engine/ink.ts";
import { Stage, type MakeSurface } from "../src/engine/render.ts";
import { review } from "../src/engine/review.ts";
import { Runtime } from "../src/engine/runtime.ts";
import { parseScene } from "../src/engine/scene.ts";
import { pendulum } from "./fixtures.ts";

const make = createCanvas as unknown as MakeSurface;
const W = 500, H = 350;
/** Unevenly lit paper with a red square crossed by a black line. */
function photo(): Pixels {
  const c = createCanvas(W, H), g = c.getContext("2d"), light = g.createLinearGradient(0, 0, W, H);
  light.addColorStop(0, "#fbf7ea"); light.addColorStop(1, "#cfc8b4");
  g.fillStyle = light; g.fillRect(0, 0, W, H);
  g.fillStyle = "#b03020"; g.fillRect(202, 152, 46, 46);
  g.fillStyle = "#111111"; g.fillRect(0, 172, W, 4);
  return g.getImageData(0, 0, W, H) as unknown as Pixels;
}
const square = (move: object, extra = {}) => parseScene({
  ...pendulum(), state: [], values: [{ id: "far", expr: "go*200" }], draw: [], whatIf: [],
  controls: [{ id: "go", label: "Go", kind: "slider", min: 0, max: 1, step: 0.01, default: 0 }],
  parts: [{ id: "box", name: "Box", explain: "A box.", outline: [[400, 300], [500, 300], [500, 400], [400, 400]], move, ...extra }],
  checks: [{ claim: "it goes", set: { go: 1 }, expect: "far==200" }],
}, 700).scene!;
function render(scene: ReturnType<typeof square>, set = {}) {
  const p = photo(), run = new Runtime(scene), c = createCanvas(W, H), g = c.getContext("2d");
  for (const [k, v] of Object.entries(set)) run.set(k, v as number);
  new Stage(p, scene, make).draw(g as unknown as CanvasRenderingContext2D, run, W);
  return { before: p.data, after: g.getImageData(0, 0, W, H).data };
}
const at = (d: ArrayLike<number>, x: number, y: number) => [0, 1, 2].map((c) => d[(y * W + x) * 4 + c]!);

describe("the photo", () => {
  it.each([{}, { solid: true }])("is unchanged while nothing has moved %j", (extra) => {
    const { before, after } = render(square({ dx: "far" }, extra));
    let worst = 0;
    for (let i = 0; i < before.length; i++) worst = Math.max(worst, Math.abs(before[i]! - after[i]!));
    expect(worst).toBeLessThanOrEqual(3);
  });
  it("takes along ink that the outline just missed, but not a line that runs on", () => {
    // The outline starts 3 units below the square's top edge. The black line crosses the square further down.
    const tight = square({ dx: "far" }, { outline: [[400, 307], [500, 307], [500, 400], [400, 400]] }), { before, after } = render(tight, { go: 1 });
    const [r, , b] = at(after, 225, 152); expect(r! - b!).toBeLessThan(40);
    expect(at(after, 190, 173)).toEqual(at(before, 190, 173));
  });
  it("shows paper where a part used to be, without smearing the line into it", () => {
    const { before, after } = render(square({ dx: "far" }), { go: 1 });
    const healed = at(after, 225, 160), paper = at(before, 190, 160);
    healed.forEach((v, c) => { expect(Math.abs(v - paper[c]!)).toBeLessThan(10); });
    const moved = at(after, 325, 160), box = at(before, 225, 160);
    moved.forEach((v, c) => { expect(Math.abs(v - box[c]!)).toBeLessThan(14); });
  });
  it("fills the gap of an arrow that lies across two colours with each colour on its own side", () => {
    const c = createCanvas(W, H), g = c.getContext("2d");
    g.fillStyle = "#1c3f9c"; g.fillRect(0, 0, W, 175); g.fillStyle = "#b3161b"; g.fillRect(0, 175, W, H - 175);
    g.fillStyle = "#ffffff"; g.fillRect(222, 120, 6, 80);
    const p = g.getImageData(0, 0, W, H) as unknown as Pixels, { page } = separate(p, square({ opacity: "1-go" }, { outline: [[440, 236], [460, 236], [460, 404], [440, 404]] }));
    const near = (y: number, want: number[]) => { at(page.data, 225, y).forEach((v, k) => { expect(Math.abs(v - want[k]!)).toBeLessThan(25); }); };
    near(140, [28, 63, 156]); near(194, [179, 22, 27]);
  });
  it("does not give an arrow the colour of a wide part that it touches", () => {
    const c = createCanvas(W, H), g = c.getContext("2d");
    g.fillStyle = "#f08090"; g.fillRect(0, 0, W, H); g.fillStyle = "#1c3f9c"; g.fillRect(150, 60, 150, 100); g.fillStyle = "#701015"; g.fillRect(150, 160, 150, 100);
    g.fillStyle = "#ffffff"; g.fillRect(222, 110, 6, 50);
    const scene = square({ opacity: "1-go" }, { outline: [[440, 216], [460, 216], [460, 320], [440, 320]] }), box = scene.parts[0]!;
    scene.parts.push({ ...box, id: "chamber", outline: [[296, 320], [604, 320], [604, 524], [296, 524]] });
    at(separate(g.getImageData(0, 0, W, H) as unknown as Pixels, scene).page.data, 225, 130).forEach((v, k) => { expect(Math.abs(v - [28, 63, 156][k]!)).toBeLessThan(25); });
  });
  it("lets a part slide over other lines without covering them with paper", () => {
    const { after } = render(square({ dx: "far" }), { go: 1 });
    expect(Math.max(...at(after, 303, 174))).toBeLessThan(40);
  });
});

describe("the reviewer", () => {
  const judge = (change: (s: any) => void, p?: Pixels) => {
    const raw: any = pendulum(); change(raw);
    const { scene, problems } = parseScene(raw, 700);
    expect(problems).toEqual([]);
    return review(scene!, p).map((x) => `${x.where}: ${x.what}`).join("\n");
  };
  it("passes a good scene", () => { expect(judge(() => {})).toBe(""); });
  it.each([
    ["a false claim, with the numbers", (s: any) => { s.checks[0].expect = "period < 1"; }, /longer pendulum.*false.*period=2\.837/],
    ["a claim that proves nothing", (s: any) => { s.checks[0].expect = "1"; }, /proves nothing/],
    ["a control that does nothing", (s: any) => { s.controls.push({ id: "mass", label: "Mass", kind: "slider", min: 1, max: 5, step: 1, default: 1 }); }, /"Mass" changes nothing/],
    ["dividing by zero at a limit", (s: any) => { s.controls[0].min = 0; }, /with len=0/],
    ["a part that leaves the photo", (s: any) => { s.parts[0].move.dx = "t*900"; }, /off the photo/],
    ["a handle that runs away from the finger", (s: any) => { s.parts[0].move = { dx: "-len*100" }; s.parts[0].drag = { control: "len", from: [500, 400], to: [700, 400] }; }, /follow the finger/],
  ])("catches %s", (_n, change, want) => { expect(judge(change)).toMatch(want); });
  it("accepts dragging a part that swings by itself when the drag sets its start", () => {
    const change = (restart: boolean) => (s: any) => {
      s.controls.push({ id: "start", label: "Start angle", kind: "slider", min: -0.4, max: 0.4, step: 0.01, default: 0.1 });
      s.state[0].init = "start"; s.parts[0].move.rotate = "-(a-0.1)*180/pi";
      s.parts[0].drag = { control: "start", from: [383, 376], to: [617, 376], restart };
    };
    expect(judge(change(true))).toBe(""); expect(judge(change(false))).toMatch(/"restart": true/);
  });
  it("tries the settings between a slider's ends", () => {
    const slider = { id: "go", label: "Go", kind: "slider", min: 10, max: 60, step: 1, default: 40 };
    expect(judge((s) => { s.controls.push(slider); s.values.push({ id: "image", expr: "1/(1/20-1/go)" }); })).toMatch(/image.*go=20/);
    expect(judge((s) => { s.controls.push(slider); s.parts[0].move.dx = "(go-10)*(60-go)*10"; })).toMatch(/off the photo/);
  });
  it("gives up on a scene that would freeze the page", () => {
    const { scene } = parseScene(pendulum(), 700), long = Array.from({ length: 60 }, () => "sin(t)").join("+");
    scene!.values.push(...Array.from({ length: 38 }, (_, i) => ({ id: `v${i}`, expr: long, digits: 1 })));
    const begun = performance.now();
    expect(review(scene!, undefined, 150)[0]!.what).toMatch(/too long/);
    expect(performance.now() - begun).toBeLessThan(3000);
  });
  it("accepts a slider that goes full circle", () => {
    expect(judge((s) => { s.controls.push({ id: "turn", label: "Turn", kind: "slider", min: 0, max: 360, step: 1, default: 0 }); s.draw.push({ id: "spot", type: "dot", at: ["200+40*cos(turn*pi/180)", "200+40*sin(turn*pi/180)"], x: "200+40*cos(turn*pi/180)", y: "200+40*sin(turn*pi/180)", radius: 6, color: "#222222" }); })).toBe("");
  });
  it("counts a live number on the photo as a visible change", () => {
    expect(judge((s) => { s.controls.push({ id: "mass", label: "Mass", kind: "slider", min: 1, max: 5, step: 1, default: 1 }); s.draw.push({ id: "tag", type: "text", x: 200, y: 200, text: "{mass} kg", size: 26, color: "#1238e0" }); })).toBe("");
  });
  it("catches an outline on blank paper", () => {
    expect(judge((s) => { s.parts[0].outline = [[700, 100], [800, 100], [800, 200], [700, 200]]; }, photo())).toMatch(/blank paper around \(750, 150\)/);
  });
});
