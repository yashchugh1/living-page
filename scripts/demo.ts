/** Draws a silent clip of the moving pictures, media/diagrams.mp4, with the app's own engine (macOS only, for the encoder). Run: node scripts/demo.ts [--sheet] */
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createCanvas, loadImage, type SKRSContext2D } from "@napi-rs/canvas";
import type { Pixels } from "../src/engine/ink.ts";
import { Stage, type MakeSurface } from "../src/engine/render.ts";
import { Runtime } from "../src/engine/runtime.ts";
import { parseScene } from "../src/engine/scene.ts";

const W = 1080, H = 1350, FPS = 30, root = join(import.meta.dirname, ".."), FONT = '"Avenir Next", "Helvetica Neue", sans-serif';
interface Shot { name: string; seconds: number; hold?: number; words: [string, string?]; move?: (t: number) => Record<string, number>; finger?: string }
const ease = (t: number, a: number, b: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const SHOTS: Shot[] = [
  { name: "engine", seconds: 2.2, hold: 99, words: ["This is a picture", "of a page."] },
  { name: "engine", seconds: 5.2, words: ["Claude reads it,", "and it starts working."] },
  { name: "heart", seconds: 4.4, words: ["Hearts beat.", "Blood goes the right way."] },
  { name: "pulley", seconds: 5, words: ["Pull the rope:", "half the force, twice the distance."], move: (t) => ({ pull: 90 * ease(t, 0.6, 2.4) - 60 * ease(t, 3, 4.3) }), finger: "pull" },
  { name: "lens", seconds: 6, words: ["Move the object.", "The light obeys the lens equation."], move: (t) => ({ u: 25 + 17 * ease(t, 0.5, 1.8) - 32 * ease(t, 2.4, 4.6) }), finger: "u" },
  { name: "moon", seconds: 5, words: ["The Moon goes round.", "Its phase is worked out as it moves."] },
  { name: "spring", seconds: 3.6, words: ["Even on a", "chalkboard."] },
];
const END = 3;

async function load(name: string) {
  const again = join(root, "eval/runs-again", name, "scene.json"), raw = JSON.parse(readFileSync(existsSync(again) ? again : join(root, "eval/runs", name, "scene.json"), "utf8")) as { height: number }, scene = parseScene(raw, raw.height).scene!;
  const image = await loadImage(join(root, "eval/photos", `${name}.jpg`)), c = createCanvas(image.width, image.height), g = c.getContext("2d");
  g.drawImage(image, 0, 0);
  return { scene, image, stage: new Stage(g.getImageData(0, 0, c.width, c.height) as unknown as Pixels, scene, createCanvas as unknown as MakeSurface) };
}
const text = (g: SKRSContext2D, words: string, y: number, size: number, color = "#16150f", weight = 700) => { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = "left"; g.fillText(words, 48, y); };

async function* frames(): AsyncGenerator<SKRSContext2D> {
  const canvas = createCanvas(W, H), g = canvas.getContext("2d"), ground = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = "#ffd02e"; g.fillRect(0, 0, W, H); };
  for (const shot of SHOTS) {
    const { scene, image, stage } = await load(shot.name), run = new Runtime(scene), page = createCanvas(W - 96, Math.round(((W - 96) * scene.height) / 1000)), pg = page.getContext("2d") as unknown as CanvasRenderingContext2D;
    for (let i = 0; i < shot.seconds * FPS; i++) {
      const t = i / FPS;
      for (const [k, v] of Object.entries(shot.move?.(t) ?? {})) run.set(k, v);
      if (!shot.hold) { run.run(1 / FPS); stage.draw(pg, run, page.width); } else (pg as unknown as SKRSContext2D).drawImage(image, 0, 0, page.width, page.height);
      ground();
      text(g, shot.words[0], 130, 72); if (shot.words[1]) text(g, shot.words[1], 206, shot.words[1].length > 26 ? 54 : 72);
      const y = 250 + Math.max(0, (H - 250 - 110 - page.height) / 2);
      g.drawImage(page, 48, y);
      const part = shot.finger && scene.parts.findLast((p) => p.drag?.control === shot.finger), c = scene.controls.find((c) => c.id === shot.finger);
      if (part && part.drag && c) {
        const s = (run.scope[c.id]! - c.min) / (c.max - c.min), k = page.width / 1000, d = part.drag, x = 48 + (d.from[0] + (d.to[0] - d.from[0]) * s) * k, v = y + (d.from[1] + (d.to[1] - d.from[1]) * s) * k;
        g.beginPath(); g.arc(x, v, 30, 0, 7); g.fillStyle = "rgba(18,56,224,.14)"; g.fill(); g.strokeStyle = "#1238e0"; g.lineWidth = 5; g.stroke();
      }
      text(g, "Living Page   ·   diagrams drawn for this project", H - 48, 28, "#16150f", 500);
      yield g;
    }
  }
  for (let i = 0; i < END * FPS; i++) {
    ground(); text(g, "Living Page", 560, 150); text(g, "Take a photo of a diagram.", 670, 60, "#16150f", 600); text(g, "It starts working on the page.", 745, 60, "#16150f", 600); text(g, "Built with Claude Opus 5.6", 860, 38, "#16150f", 500);
    yield g;
  }
}

if (process.argv.includes("--sheet")) {
  const total = (SHOTS.reduce((s, x) => s + x.seconds, 0) + END) * FPS, every = Math.floor(total / 15), sheet = createCanvas(5 * 324, 3 * 405), sg = sheet.getContext("2d");
  let i = 0, n = 0;
  for await (const g of frames()) if (i++ % every === Math.floor(every / 2) && n < 15) { sg.drawImage(g.canvas, (n % 5) * 324, Math.floor(n / 5) * 405, 320, 400); n++; }
  writeFileSync(join(root, "media/demo-sheet.jpg"), sheet.toBuffer("image/jpeg", 85));
} else {
  const tool = join(mkdtempSync(join(tmpdir(), "living-page-")), "encode");
  execFileSync("swiftc", ["-O", join(import.meta.dirname, "encode.swift"), "-o", tool]);
  const p = spawn(tool, [join(root, "media/diagrams.mp4"), String(W), String(H), String(FPS)], { stdio: ["pipe", "inherit", "inherit"] });
  for await (const g of frames()) {
    const d = Buffer.from(g.getImageData(0, 0, W, H).data.buffer);
    for (let i = 0; i < d.length; i += 4) { const r = d[i]!; d[i] = d[i + 2]!; d[i + 2] = r; }
    if (!p.stdin.write(d)) await once(p.stdin, "drain");
  }
  p.stdin.end(); await once(p, "close");
}
