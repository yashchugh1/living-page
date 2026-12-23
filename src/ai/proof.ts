import type { Pixels } from "../engine/ink.ts";
import { bounds } from "../engine/geometry.ts";
import { Stage, type MakeSurface, type Surface } from "../engine/render.ts";
import { look, same } from "../engine/review.ts";
import { Runtime } from "../engine/runtime.ts";
import type { Scene } from "../engine/scene.ts";

const HUES = ["#d6127e", "#0a7d33", "#1238e0", "#c04a00", "#6a1fb0", "#00798c"];

export function paintPhoto(photo: Pixels, make: MakeSurface): Surface {
  const s = make(photo.width, photo.height), g = s.getContext("2d")!, image = g.createImageData(photo.width, photo.height);
  image.data.set(photo.data); g.putImageData(image, 0, 0);
  return s;
}

/** The photo with labelled lines every 100 units, which is what lets Claude give accurate positions. */
export function gridPicture(photo: Pixels, make: MakeSurface): Surface {
  const s = paintPhoto(photo, make), g = s.getContext("2d")!, k = photo.width / 1000, height = photo.height / k;
  g.scale(k, k);
  for (let v = 50; v < Math.max(1000, height); v += 50) {
    const major = v % 100 === 0;
    g.strokeStyle = major ? "rgba(0,90,255,0.55)" : "rgba(0,90,255,0.2)"; g.lineWidth = major ? 1.4 : 1;
    if (v < 1000) { g.beginPath(); g.moveTo(v, 0); g.lineTo(v, height); g.stroke(); }
    if (v < height) { g.beginPath(); g.moveTo(0, v); g.lineTo(1000, v); g.stroke(); }
  }
  g.font = "700 15px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  for (let x = 0; x <= 900; x += 100) for (let y = 0; y < height; y += 100) {
    if (x % 300 && y % 300 && x && y) continue;
    const words = y === 0 ? `${x}` : x === 0 ? `${y}` : `${x},${y}`, px = x === 0 ? 18 : x, py = y === 0 ? 11 : y;
    g.fillStyle = "rgba(255,255,255,0.8)"; g.fillRect(px - words.length * 4.6 - 2, py - 9, words.length * 9.2 + 4, 18);
    g.fillStyle = "#0040c0"; g.fillText(words, px, py);
  }
  return s;
}

function outlinePicture(photo: Pixels, scene: Scene, make: MakeSurface): Surface {
  const s = paintPhoto(photo, make), g = s.getContext("2d")!, k = photo.width / 1000;
  g.scale(k, k); g.font = "700 17px sans-serif"; g.lineJoin = "round";
  const outline = (points: [number, number][], colour: string, label: string, dashed: boolean) => {
    g.beginPath(); points.forEach(([x, y], i) => { if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath();
    g.setLineDash(dashed ? [7, 5] : []); g.strokeStyle = colour; g.lineWidth = 2.5; g.stroke(); g.setLineDash([]);
    const b = bounds(points), y = Math.max(16, b.y0 - 5);
    g.strokeStyle = "#ffffff"; g.lineWidth = 4; g.strokeText(label, b.x0, y); g.fillStyle = colour; g.fillText(label, b.x0, y);
  };
  scene.erase.forEach((e) => { outline(e.outline, "#e00000", `erase:${e.id}`, true); });
  scene.parts.forEach((p, i) => {
    outline(p.outline, HUES[i % HUES.length]!, p.id, !p.move);
    if (p.drag) { g.beginPath(); g.moveTo(...p.drag.from); g.lineTo(...p.drag.to); g.strokeStyle = "#ff8800"; g.lineWidth = 5; g.stroke(); g.beginPath(); g.arc(...p.drag.to, 9, 0, 7); g.fillStyle = "#ff8800"; g.fill(); }
  });
  return s;
}

/** The moments worth looking at: as it opens, then each control at the end furthest from its default. */
export function moments(scene: Scene): { caption: string; set: Record<string, number>; after: number }[] {
  const list = [{ caption: "as it opens", set: {}, after: 0 }, { caption: "default settings after 0.7 s", set: {}, after: 0.7 }];
  for (const c of scene.controls.slice(0, 4)) {
    const ends = c.kind === "toggle" ? [1 - c.default] : [c.min, c.max];
    for (const v of ends) if (v !== c.default) {
      // A slider may show nothing until a switch is on, as with the voltage of an open circuit.
      const at = (set: Record<string, number>) => { const run = new Runtime(scene); for (const [k, x] of Object.entries(set)) run.set(k, x); run.restart(); run.run(1.3); return look(run); };
      const flipped = scene.controls.filter((s) => s.kind === "toggle" && s !== c).map((s) => ({ [s.id]: 1 - s.default }));
      const extra = [{}, ...flipped].find((e) => !same(at(e), at({ ...e, [c.id]: v }))) ?? {}, set = { ...extra, [c.id]: v };
      list.push({ caption: `${Object.entries(set).map(([k, x]) => `${k}=${x}`).join(", ")} after 1.3 s`, set, after: 1.3 });
    }
  }
  return list.slice(0, 6);
}

export function proofPictures(photo: Pixels, scene: Scene, make: MakeSurface): { outlines: Surface; moments: Surface; captions: string[] } {
  const list = moments(scene), stage = new Stage(photo, scene, make);
  const columns = list.length > 4 || scene.height < 600 ? 2 : list.length > 1 ? 2 : 1, cell = 700, tall = Math.round((cell * photo.height) / photo.width);
  const sheet = make(cell * columns, (tall + 30) * Math.ceil(list.length / columns)), g = sheet.getContext("2d")!;
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, sheet.width, sheet.height);
  list.forEach((m, i) => {
    const run = new Runtime(scene), frame = make(cell, tall);
    for (const [id, v] of Object.entries(m.set)) run.set(id, v);
    run.restart(); run.run(m.after);
    stage.draw(frame.getContext("2d")!, run, cell);
    const x = (i % columns) * cell, y = Math.floor(i / columns) * (tall + 30);
    g.drawImage(frame as unknown as CanvasImageSource, x, y + 30);
    g.fillStyle = "#111111"; g.font = "700 18px sans-serif"; g.fillText(`(${i + 1}) ${m.caption}`, x + 8, y + 21);
    g.strokeStyle = "#999999"; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 30.5, cell - 1, tall - 1);
  });
  return { outlines: outlinePicture(photo, scene, make), moments: sheet, captions: list.map((m) => m.caption) };
}
