/** Draws a finished run as a strip of moments for judging. Run: node eval/strip.ts <name> ... */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import type { Pixels } from "../src/engine/ink.ts";
import { show, Stage, type MakeSurface } from "../src/engine/render.ts";
import { Runtime } from "../src/engine/runtime.ts";
import { parseScene } from "../src/engine/scene.ts";

const make = createCanvas as unknown as MakeSurface;
for (const name of process.argv.slice(2)) {
  const dir = join(import.meta.dirname, process.env.RUNS ?? "runs", name), raw = JSON.parse(readFileSync(join(dir, "scene.json"), "utf8")) as { height: number };
  const scene = parseScene(raw, raw.height).scene!, image = await loadImage(join(import.meta.dirname, "photos", `${name}.jpg`));
  const c = createCanvas(image.width, image.height), cg = c.getContext("2d"); cg.drawImage(image, 0, 0);
  const stage = new Stage(cg.getImageData(0, 0, c.width, c.height) as unknown as Pixels, scene, make);
  const plans: { title: string; set: Record<string, number>; times: number[] }[] = [
    { title: "default", set: {}, times: [0, 0.2, 0.4, 0.6, 0.8, 1, 1.5, 2, 3] },
    ...scene.whatIf.map((w) => ({ title: w.question, set: w.set, times: [0.4, 1, 3] })),
    ...scene.controls.filter((k) => k.kind === "slider").map((k) => ({ title: `${k.label} from lowest to highest`, set: {}, times: [-1, -2, -3] })),
  ];
  const all = plans.flatMap((p) => p.times.map((t) => ({ ...p, t }))), W = 520, H = Math.round((W * scene.height) / 1000), columns = 3;
  for (let page = 0; page * 9 < all.length; page++) {
  const cells = all.slice(page * 9, page * 9 + 9);
    const sheet = createCanvas(W * columns, (H + 62) * Math.ceil(cells.length / columns)), g = sheet.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, sheet.width, sheet.height);
  cells.forEach((cell, i) => {
    const run = new Runtime(scene), frame = createCanvas(W, H), set = { ...cell.set };
    if (cell.t < 0) { const k = scene.controls.find((k) => cell.title.startsWith(k.label))!; set[k.id] = k.min + ((k.max - k.min) * (-cell.t - 1)) / 2; }
    for (const [id, v] of Object.entries(set)) run.set(id, v);
    run.restart(); run.run(cell.t < 0 ? 3 : cell.t);
    stage.draw(frame.getContext("2d") as unknown as CanvasRenderingContext2D, run, W);
    const x = (i % columns) * W, y = Math.floor(i / columns) * (H + 62);
    g.drawImage(frame, x, y + 60); g.fillStyle = "#111"; g.font = "700 15px sans-serif"; g.fillText(`${cell.title.slice(0, 52)}, at ${cell.t < 0 ? 3 : cell.t} s`, x + 6, y + 18);
    g.font = "13px sans-serif"; const words = [...scene.controls, ...scene.values.filter((v) => v.label)].map((v) => `${v.label}: ${show(run, v.id)}${v.unit ? ` ${v.unit}` : ""}`);
    let line = "", row = 0; for (const w of words) { if (g.measureText(line + w).width > W - 20) { g.fillText(line, x + 6, y + 36 + row * 16); line = ""; row++; } line += `${w}   `; } if (row < 2) g.fillText(line, x + 6, y + 36 + row * 16);
  });
  writeFileSync(join(dir, `strip-${page + 1}.jpg`), sheet.toBuffer("image/jpeg", 85));
  }
}
