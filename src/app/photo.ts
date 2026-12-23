import { gridPicture, paintPhoto, proofPictures } from "../ai/proof.ts";
import type { Pictures } from "../ai/pipeline.ts";
import type { Pixels } from "../engine/ink.ts";
import type { Surface } from "../engine/render.ts";
import { surface } from "./player.ts";

const LONGEST = 1400;
/** A photo as the app uses it. Height is in scene units, where the width is 1000. */
export interface Photo { canvas: HTMLCanvasElement; pixels: Pixels; height: number }

const load = async (source: Blob | string): Promise<HTMLImageElement> => {
  const url = typeof source === "string" ? source : URL.createObjectURL(source), image = new Image();
  // Not image.decode(), which waits for as long as the tab is in the background.
  try { await new Promise((ok, no) => { image.onload = ok; image.onerror = no; image.src = url; }); return image; }
  catch { throw new Error("This browser cannot open that picture. Try a JPEG or PNG."); }
  finally { if (typeof source !== "string") setTimeout(() => { URL.revokeObjectURL(url); }, 0); }
};

/** Opens a picture at a workable size, on white so that see-through pictures stay readable. */
export async function openPhoto(source: Blob | string, turns = 0): Promise<Photo> {
  const image = await load(source), w = image.naturalWidth, h = image.naturalHeight;
  if (Math.min(w, h) < 200) throw new Error("That picture is too small to read. Use one at least 200 pixels across.");
  if (Math.max(w, h) / Math.min(w, h) > 3) throw new Error("That picture is very long and thin. Crop it to just the diagram and try again.");
  const k = Math.min(1, LONGEST / Math.max(w, h)), side = turns % 2 === 1, a = Math.round(w * k), b = Math.round(h * k);
  const canvas = surface(side ? b : a, side ? a : b) as HTMLCanvasElement, g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, canvas.width, canvas.height);
  g.translate(canvas.width / 2, canvas.height / 2); g.rotate((turns * Math.PI) / 2); g.drawImage(image, -a / 2, -b / 2, a, b); g.setTransform(1, 0, 0, 1, 0, 0);
  return { canvas, pixels: g.getImageData(0, 0, canvas.width, canvas.height), height: Math.round((1000 * canvas.height) / canvas.width) };
}

const jpeg = (s: Surface) => new Promise<Blob>((ok, no) => { (s as HTMLCanvasElement).toBlob((b) => { if (b) ok(b); else no(new Error("The picture could not be prepared.")); }, "image/jpeg", 0.88); });

export async function picturesFor(photo: Photo): Promise<Pictures<Blob>> {
  const [clean, grid] = await Promise.all([jpeg(paintPhoto(photo.pixels, surface)), jpeg(gridPicture(photo.pixels, surface))]);
  return { photo: clean, grid, proof: async (scene) => {
    const p = proofPictures(photo.pixels, scene, surface), [outlines, moments] = await Promise.all([jpeg(p.outlines), jpeg(p.moments)]);
    return { outlines, moments, captions: p.captions };
  } };
}
