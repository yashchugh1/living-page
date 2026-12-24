/** Turns finished renders from studio/out into the photos that the evaluation reads. Run: node scripts/photo.ts engine home ... */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";

const root = join(import.meta.dirname, "..");
for (const name of process.argv.slice(2)) {
  const image = await loadImage(join(root, "studio/out", `${name}.png`)), c = createCanvas(1400, Math.round((1400 * image.height) / image.width)), g = c.getContext("2d");
  g.imageSmoothingQuality = "high"; g.drawImage(image, 0, 0, c.width, c.height);
  writeFileSync(join(root, "eval/photos", `3d-${name}.jpg`), c.toBuffer("image/jpeg", 92));
}
