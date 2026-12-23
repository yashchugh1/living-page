/**
 * Runs the app's real pipeline one question at a time, so that it can be tested without an API key.
 * Each run replays the replies saved so far, then stops at the next question.
 * Run: node eval/step.ts <name>
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createCanvas, loadImage, type Canvas } from "@napi-rs/canvas";
import { CannotMake, makeScene } from "../src/ai/pipeline.ts";
import { gridPicture, paintPhoto, proofPictures } from "../src/ai/proof.ts";
import type { Pixels } from "../src/engine/ink.ts";
import type { MakeSurface } from "../src/engine/render.ts";

const name = process.argv[2];
if (!name || !/^[a-z0-9-]+$/.test(name)) throw new Error("Give the name of a picture in eval/photos");
const dir = join(import.meta.dirname, process.env.RUNS ?? "runs", name);
mkdirSync(dir, { recursive: true });
const make = createCanvas as unknown as MakeSurface;
const picture = await loadImage(join(import.meta.dirname, "photos", `${name}.jpg`));
const canvas = createCanvas(picture.width, picture.height), g = canvas.getContext("2d");
g.drawImage(picture, 0, 0);
const photo = g.getImageData(0, 0, canvas.width, canvas.height) as unknown as Pixels, height = Math.round((1000 * photo.height) / photo.width);
const jpeg = (c: unknown) => (c as Canvas).toBuffer("image/jpeg", 88);

class Waiting extends Error {}
let turn = 0;
try {
  const made = await makeScene<Buffer>({
    pixels: photo, height,
    pictures: { photo: jpeg(paintPhoto(photo, make)), grid: jpeg(gridPicture(photo, make)), proof: async (scene) => { const p = proofPictures(photo, scene, make); return { outlines: jpeg(p.outlines), moments: jpeg(p.moments), captions: p.captions }; } },
    ask: async (prompt, images) => {
      turn++;
      const reply = join(dir, `reply-${turn}.txt`);
      if (existsSync(reply)) return { text: readFileSync(reply, "utf8") };
      writeFileSync(join(dir, `question-${turn}.md`), prompt);
      images.forEach((b, i) => { writeFileSync(join(dir, `question-${turn}-image-${i + 1}.jpg`), b); });
      console.log(`QUESTION ${turn}\nRead ${join(dir, `question-${turn}.md`)}\nLook at ${images.map((_, i) => join(dir, `question-${turn}-image-${i + 1}.jpg`)).join("\n        ")}\nWrite your reply, exactly as the question asks, to ${reply}\nThen run this command again.`);
      throw new Waiting();
    },
  });
  writeFileSync(join(dir, "scene.json"), JSON.stringify(made.scene, null, 1));
  writeFileSync(join(dir, "result.json"), JSON.stringify({ outcome: "made", calls: made.calls, fixed: made.fixed, compared: made.compared }));
  const p = proofPictures(photo, made.scene, make);
  writeFileSync(join(dir, "final-outlines.jpg"), jpeg(p.outlines)); writeFileSync(join(dir, "final-moments.jpg"), jpeg(p.moments));
  console.log(`FINISHED ${name}: made in ${made.calls} questions`);
} catch (e) {
  if (e instanceof CannotMake) { writeFileSync(join(dir, "result.json"), JSON.stringify({ outcome: e.kind, message: e.message, calls: turn, problems: e.problems }, null, 1)); console.log(`FINISHED ${name}: ${e.kind}: ${e.message}`); }
  else if (!(e instanceof Waiting)) throw e;
}
