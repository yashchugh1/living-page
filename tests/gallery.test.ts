import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { describe, expect, it } from "vitest";
import type { Pixels } from "../src/engine/ink.ts";
import { review } from "../src/engine/review.ts";
import { parseScene } from "../src/engine/scene.ts";

const dir = join(import.meta.dirname, "..", "gallery");
describe("every gallery page", () => {
  it.each(readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)))("%s still passes its own tests", async (name) => {
    const raw = JSON.parse(readFileSync(join(dir, `${name}.json`), "utf8")) as { height: number }, { scene, problems } = parseScene(raw, raw.height);
    expect(problems).toEqual([]);
    const image = await loadImage(join(dir, `${name}.jpg`)), c = createCanvas(image.width, image.height), g = c.getContext("2d");
    g.drawImage(image, 0, 0);
    expect(review(scene!, g.getImageData(0, 0, c.width, c.height) as unknown as Pixels)).toEqual([]);
  });
});
