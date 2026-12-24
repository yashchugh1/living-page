import { gridPicture, paintPhoto, proofPictures } from "../ai/proof.ts";
import type { Pictures } from "../ai/pipeline.ts";
import type { Pixels } from "../engine/ink.ts";
import type { LayerInfo, Layers, Surface } from "../engine/render.ts";
import { surface } from "./player.ts";
import { workingSize } from "./size.ts";

/** A photo as the app uses it. Height is in scene units, where the width is 1000. `small` is the original size of a picture that had to be enlarged a lot. */
export interface Photo { canvas: HTMLCanvasElement; pixels: Pixels; height: number; small?: string }

const load = async (source: Blob | string): Promise<HTMLImageElement> => {
  const url = typeof source === "string" ? source : URL.createObjectURL(source), image = new Image();
  // Not image.decode(), which waits for as long as the tab is in the background.
  try { await new Promise((ok, no) => { image.onload = ok; image.onerror = no; image.src = url; }); return image; }
  catch { throw new Error("This browser cannot open that picture. Try a JPEG or PNG."); }
  finally { if (typeof source !== "string") setTimeout(() => { URL.revokeObjectURL(url); }, 0); }
};

/** Opens a picture at a workable size, on white so that see-through pictures stay readable. */
export async function openPhoto(source: Blob | string, turns = 0): Promise<Photo> {
  const image = await load(source), w = image.naturalWidth, h = image.naturalHeight, { width: a, height: b, small } = workingSize(w, h), side = turns % 2 === 1;
  const canvas = surface(side ? b : a, side ? a : b) as HTMLCanvasElement, g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, canvas.width, canvas.height);
  g.imageSmoothingQuality = "high";
  g.translate(canvas.width / 2, canvas.height / 2); g.rotate((turns * Math.PI) / 2); g.drawImage(image, -a / 2, -b / 2, a, b); g.setTransform(1, 0, 0, 1, 0, 0);
  return { canvas, pixels: g.getImageData(0, 0, canvas.width, canvas.height), height: Math.round((1000 * canvas.height) / canvas.width), ...(small && { small: `${w} × ${h}` }) };
}

/** A picture that comes as a background and a sheet of separately pictured parts. Both are addresses of pictures. */
export interface LayerFiles { info: LayerInfo; back: string; sheet: string }
export async function openLayers({ info, back, sheet }: LayerFiles): Promise<Layers> { const [b, s] = await Promise.all([load(back), load(sheet)]); return { info, back: b, sheet: s }; }

const jpeg = (s: Surface) => new Promise<Blob>((ok, no) => { (s as HTMLCanvasElement).toBlob((b) => { if (b) ok(b); else no(new Error("The picture could not be prepared.")); }, "image/jpeg", 0.88); });

export async function picturesFor(photo: Photo): Promise<Pictures<Blob>> {
  const [clean, grid] = await Promise.all([jpeg(paintPhoto(photo.pixels, surface)), jpeg(gridPicture(photo.pixels, surface))]);
  return { photo: clean, grid, proof: async (scene) => {
    const p = proofPictures(photo.pixels, scene, surface), [outlines, moments] = await Promise.all([jpeg(p.outlines), jpeg(p.moments)]);
    return { outlines, moments, captions: p.captions };
  } };
}
