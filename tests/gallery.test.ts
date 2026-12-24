import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { describe, expect, it } from "vitest";
import type { Pixels } from "../src/engine/ink.ts";
import { review } from "../src/engine/review.ts";
import type { LayerInfo } from "../src/engine/render.ts";
import { parseScene, type Scene } from "../src/engine/scene.ts";

const dir = join(import.meta.dirname, "..", "gallery");
const names = readdirSync(dir).filter((f) => /^\w+\.json$/.test(f)).map((f) => f.slice(0, -5));
describe("every gallery page", () => {
  it.each(names)("%s still passes its own tests", async (name) => {
    const raw = JSON.parse(readFileSync(join(dir, `${name}.json`), "utf8")) as { height: number }, { scene, problems } = parseScene(raw, raw.height);
    expect(problems).toEqual([]);
    const image = await loadImage(join(dir, `${name}.jpg`)), c = createCanvas(image.width, image.height), g = c.getContext("2d");
    g.drawImage(image, 0, 0);
    expect(review(scene!, g.getImageData(0, 0, c.width, c.height) as unknown as Pixels)).toEqual([]);
  });
  it.each(names)("%s has a picture on its sheet for every moving part", async (name) => {
    const read = (f: string) => JSON.parse(readFileSync(join(dir, f), "utf8")) as unknown, info = read(`${name}.layers.json`) as LayerInfo, scene = read(`${name}.json`) as Scene;
    const back = await loadImage(join(dir, `${name}.back.webp`)), sheet = await loadImage(join(dir, `${name}.parts.webp`)), pictured = Object.entries(info.parts);
    expect([back.width, back.height]).toEqual([info.width, info.height]);
    for (const [id, p] of pictured) { expect(scene.parts.map((q) => q.id)).toContain(id); for (const [x, y] of p.cells) expect(x >= 0 && y >= 0 && x + p.w <= sheet.width && y + p.h <= sheet.height).toBe(true); }
    // Without its own picture a part cannot move here, so the scene must not ask it to.
    for (const q of scene.parts) if (q.move) expect(Object.keys(info.parts)).toContain(q.id);
  });
});
