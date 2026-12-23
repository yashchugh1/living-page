/** Copies finished evaluation runs into the gallery. Run: node scripts/gallery.ts pulley heart ... */
import { copyFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";

const root = join(import.meta.dirname, "..");
for (const name of process.argv.slice(2)) {
  copyFileSync(join(root, "eval", process.env.RUNS ?? "runs", name, "scene.json"), join(root, "gallery", `${name}.json`));
  const image = await loadImage(join(root, "eval/photos", `${name}.jpg`)), c = createCanvas(1200, Math.round((1200 * image.height) / image.width));
  c.getContext("2d").drawImage(image, 0, 0, c.width, c.height);
  writeFileSync(join(root, "gallery", `${name}.jpg`), c.toBuffer("image/jpeg", 78));
}
