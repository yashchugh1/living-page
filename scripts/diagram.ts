/**
 * Puts a diagram from the render studio into the gallery: packs its layers, traces the outline of every part and
 * writes the scene from studio/scenes. Run after `node studio/render.ts engine --layers`: node scripts/diagram.ts engine
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createCanvas, loadImage, type Image } from "@napi-rs/canvas";
import type { Point } from "../src/engine/geometry.ts";
import type { Pixels } from "../src/engine/ink.ts";
import { Stage, type LayerInfo, type Layers, type MakeSurface } from "../src/engine/render.ts";
import { review } from "../src/engine/review.ts";
import { Runtime } from "../src/engine/runtime.ts";
import { parseScene } from "../src/engine/scene.ts";

const root = join(import.meta.dirname, ".."), make = createCanvas as unknown as MakeSurface;
interface Raw { width: number; height: number; parts: Record<string, { still?: true; x: number; y: number; w: number; h: number; count: number; step: number; whole: boolean }> }
/** Where the model's points fall in the picture, and how far one step along x, y or z goes. */
export type Places = Record<string, Point> & { height: number };

/** The edge of the largest solid area in a picture, as few points as keep it within a pixel or so. */
function outline(image: Image, channel: 0 | 3, k: number, dx: number, dy: number): Point[] {
  const w = image.width + 2, h = image.height + 2, c = createCanvas(w, h), g = c.getContext("2d"); g.drawImage(image, 1, 1);
  const d = g.getImageData(0, 0, w, h).data, on = new Uint8Array(w * h), seen = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) on[i] = +(d[i * 4 + channel]! > 110 && d[i * 4 + 3]! > 110);
  let best: number[] = [];
  for (let i = 0; i < w * h; i++) if (on[i] && !seen[i]) { const all = [i]; seen[i] = 1; for (let n = 0; n < all.length; n++) for (const j of [all[n]! + 1, all[n]! - 1, all[n]! + w, all[n]! - w]) if (on[j] && !seen[j]) { seen[j] = 1; all.push(j); } if (all.length > best.length) best = all; }
  const inside = new Set(best), is = (x: number, y: number) => inside.has(y * w + x), start = best.reduce((a, b) => Math.min(a, b));
  // Walk round the edge, keeping the shape on the right.
  const around = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]] as const, path: Point[] = [];
  let x = start % w, y = Math.floor(start / w), from = 6; const x0 = x, y0 = y;
  for (let n = 0; n < 40_000; n++) {
    path.push([x, y]); let k = 0;
    for (; k < 8; k++) { const [i, j] = around[(from + k) % 8]!; if (is(x + i, y + j)) { x += i; y += j; from = (from + k + 6) % 8; if (from % 2) from = (from + 7) % 8; break; } }
    if (k === 8 || (x === x0 && y === y0)) break;
  }
  const thin = (a: number, b: number, off: number): number[] => {
    let far = 0, at = 0; const [ax, ay] = path[a]!, [bx, by] = path[b]!, l = Math.hypot(bx - ax, by - ay);
    for (let i = a + 1; i < b; i++) { const [px, py] = path[i]!, e = l ? Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / l : Math.hypot(px - ax, py - ay); if (e > far) { far = e; at = i; } }
    return far > off ? [...thin(a, at, off), ...thin(at, b, off)] : [a];
  };
  let off = 0.8, keep = thin(0, path.length - 1, off); while (keep.length > 116) keep = thin(0, path.length - 1, off *= 1.25);
  const round = (v: number) => Math.round(v * 10) / 10;
  return keep.map((i) => [round((path[i]![0] - 0.5 + dx) * k), round((path[i]![1] - 0.5 + dy) * k)]);
}

for (const name of process.argv.slice(2)) {
  const from = join(root, "studio/out", name), raw = JSON.parse(readFileSync(join(from, "info.json"), "utf8")) as Raw, k = 1000 / raw.width, ids = Object.keys(raw.parts);
  const outlines: Record<string, Point[]> = {}, info: LayerInfo = { width: raw.width, height: raw.height, parts: {} }, cells: { image: Image; x: number; y: number }[] = [];
  // Pack the pictures in rows, tallest first.
  const WIDE = 2048; let x = 0, y = 0, row = 0;
  for (const id of ids.sort((a, b) => (raw.parts[b]!.h || 0) - (raw.parts[a]!.h || 0))) {
    const p = raw.parts[id]!;
    if (p.still) { outlines[id] = outline(await loadImage(join(from, `cover-${id}.png`)), 0, k, 0, 0); continue; }
    const places: Point[] = [];
    for (let n = 0; n < p.count; n++) {
      const image = await loadImage(join(from, `${id}-${n}.png`));
      if (n === 0) outlines[id] = outline(image, 3, k, p.x, p.y);
      if (x + p.w > WIDE) { x = 0; y += row; row = 0; }
      places.push([x, y]); cells.push({ image, x, y }); x += p.w + 2; row = Math.max(row, p.h + 2);
    }
    info.parts[id] = { x: p.x, y: p.y, w: p.w, h: p.h, step: p.step, ...(p.whole ? { whole: true } : {}), cells: places };
  }
  const sheet = createCanvas(WIDE, y + row), sg = sheet.getContext("2d"); for (const c of cells) sg.drawImage(c.image, c.x, c.y);
  const places = JSON.parse(readFileSync(join(root, "studio/out", `${name}.points.json`), "utf8")) as Places;
  const written = ((await import(join(root, "studio/scenes", `${name}.ts`))) as { default: (at: Places, outlines: Record<string, Point[]>) => { height: number } }).default(places, outlines);
  const { scene, problems } = parseScene(written, places.height); if (!scene) { console.log(name, problems); process.exitCode = 1; continue; }
  const lost = Object.keys(info.parts).filter((id) => !scene.parts.some((q) => q.id === id)); if (lost.length) { console.log(`${name}: pictured but not in the scene:`, lost); process.exitCode = 1; continue; }
  const backImage = await loadImage(join(from, "back.png")), back = createCanvas(raw.width, raw.height); back.getContext("2d").drawImage(backImage, 0, 0);
  const layers = { info, back, sheet } as unknown as Layers, blank = { width: raw.width, height: raw.height, data: new Uint8ClampedArray(0) } as unknown as Pixels, stage = new Stage(blank, scene, make, { layers });
  const shot = (set: Record<string, number>, seconds: number, wide: number) => { const run = new Runtime(scene); for (const [id, v] of Object.entries(set)) run.set(id, v); run.restart(); run.run(seconds); const c = createCanvas(wide, Math.round((wide * scene.height) / 1000)); stage.draw(c.getContext("2d") as unknown as CanvasRenderingContext2D, run, wide); return c; };
  const still = shot({}, 0, 1200), picture = still.getContext("2d").getImageData(0, 0, still.width, still.height) as unknown as Pixels;
  const faults = review(scene, picture); for (const f of faults) console.log(`${name}:`, f);
  writeFileSync(join(root, "gallery", `${name}.json`), JSON.stringify(written)); writeFileSync(join(root, "gallery", `${name}.layers.json`), JSON.stringify(info));
  const sizes = [[`${name}.jpg`, still.toBuffer("image/jpeg", 84)], [`${name}.back.webp`, back.toBuffer("image/webp", 88)], [`${name}.parts.webp`, sheet.toBuffer("image/webp", 88)]] as const;
  for (const [file, data] of sizes) writeFileSync(join(root, "gallery", file), data);
  console.log(`${name}: ${sizes.map(([f, d]) => `${f} ${Math.round(d.length / 1024)} KB`).join(", ")}, ${faults.length} faults`);
  // A sheet of moments to look over: the start, time passing, and each what-if.
  const moments = [[{}, 0], [{}, 0.7], [{}, 1.5], [{}, 2.6], ...scene.whatIf.slice(0, 3).map((q) => [q.set, 3])] as [Record<string, number>, number][], M = 620, tall = Math.round((M * scene.height) / 1000), all = createCanvas(M * 3, tall * 2), ag = all.getContext("2d");
  moments.slice(0, 6).forEach(([set, s], i) => { ag.drawImage(shot(set, s, M), (i % 3) * M, Math.floor(i / 3) * tall); });
  writeFileSync(join(root, "studio/out", `${name}-moments.jpg`), all.toBuffer("image/jpeg", 88));
}
