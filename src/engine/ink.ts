import { bounds, type Point } from "./geometry.ts";
import type { Scene } from "./scene.ts";

/** Plain RGBA pixels; ImageData fits this shape. */
export interface Pixels { width: number; height: number; data: Uint8ClampedArray }
/** A moving part cut out of the photo; x and y are its top left corner in photo pixels. */
export interface Piece { id: string; x: number; y: number; pixels: Pixels }

const blank = (width: number, height: number): Pixels => ({ width, height, data: new Uint8ClampedArray(width * height * 4) });

/** Calls visit for every pixel whose centre is inside the outline. */
export function fill(outline: readonly Point[], scale: number, width: number, height: number, visit: (index: number, x: number, y: number) => void): void {
  const b = bounds(outline);
  const top = Math.max(0, Math.floor(b.y0 * scale)), bottom = Math.min(height - 1, Math.ceil(b.y1 * scale));
  for (let y = top; y <= bottom; y++) {
    const cy = (y + 0.5) / scale, hits: number[] = [];
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
      const [ax, ay] = outline[i]!, [bx, by] = outline[j]!;
      if (ay > cy !== by > cy) hits.push((((bx - ax) * (cy - ay)) / (by - ay) + ax) * scale);
    }
    hits.sort((a, b) => a - b);
    for (let k = 0; k + 1 < hits.length; k += 2) {
      const from = Math.max(0, Math.ceil(hits[k]! - 0.5)), to = Math.min(width - 1, Math.ceil(hits[k + 1]! - 0.5) - 1);
      for (let x = from; x <= to; x++) visit(y * width + x, x, y);
    }
  }
}

/**
 * Splits the photo into the page with its moving parts removed, and the parts themselves.
 *
 * Parts are lifted as ink: paper becomes transparent, so a part can slide over other lines without
 * dragging a patch of paper along. Laying every piece back where it was gives the original photo.
 */
export function separate(photo: Pixels, scene: Scene): { page: Pixels; pieces: Piece[] } {
  const { width, height } = photo, scale = width / 1000;
  const moving = scene.parts.filter((p) => p.move);
  // 0: page, 1: erased, 2+n: part n. A pixel belongs to the last part that claims it, so nothing is lifted twice.
  const owner = new Uint8Array(width * height);
  for (const e of scene.erase) fill(e.outline, scale, width, height, (i) => { owner[i] = 1; });
  moving.forEach((p, n) => fill(p.outline, scale, width, height, (i) => { owner[i] = n + 2; }));

  const reach = Math.max(2, Math.round(CRUMBS * scale));
  gatherCrumbs(photo, owner, reach);

  const page: Pixels = { width, height, data: new Uint8ClampedArray(photo.data) };
  healPaper(page, owner);

  const pieces = moving.map((part, n): Piece => {
    const b = bounds(part.outline);
    const pad = reach + 1, x0 = Math.max(0, Math.floor(b.x0 * scale) - pad), y0 = Math.max(0, Math.floor(b.y0 * scale) - pad);
    const piece = blank(Math.max(1, Math.min(width, Math.ceil(b.x1 * scale) + 1 + pad) - x0), Math.max(1, Math.min(height, Math.ceil(b.y1 * scale) + 1 + pad) - y0));
    for (let y = 0; y < piece.height; y++) for (let x = 0; x < piece.width; x++) {
      const from = (y + y0) * width + x + x0, to = (y * piece.width + x) * 4;
      if (owner[from] === n + 2) lift(photo.data, page.data, from * 4, piece.data, to, part.solid === true);
    }
    return { id: part.id, x: x0, y: y0, pixels: piece };
  });
  return { page, pieces };
}

/** How far outside an outline, in scene units, a loose bit of ink still counts as part of it. */
const CRUMBS = 3;

/**
 * Gives bits of ink that an outline just missed to that outline, so that no crumbs stay behind when the part moves.
 * Only bits that lie wholly within reach are taken: a line that runs on further belongs to the page.
 */
function gatherCrumbs(photo: Pixels, owner: Uint8Array, reach: number): void {
  const { width, height } = photo, near = new Uint8Array(owner), band: number[] = [];
  const around = (i: number, visit: (j: number) => void) => {
    const x = i % width, y = (i / width) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const u = x + dx, v = y + dy;
      if ((dx || dy) && u >= 0 && v >= 0 && u < width && v < height) visit(v * width + u);
    }
  };
  let edge: number[] = [];
  for (let i = 0; i < owner.length; i++) if (owner[i]) edge.push(i);
  for (let d = 0; d < reach; d++) {
    const next: number[] = [];
    for (const i of edge) around(i, (j) => { if (!near[j]) { near[j] = near[i]!; next.push(j); band.push(j); } });
    edge = next;
  }
  // Ink is whatever differs from the paper that would be there without the part and its surroundings.
  const paper: Pixels = { width, height, data: new Uint8ClampedArray(photo.data) }, rim = new Set(edge);
  healPaper(paper, near);
  const differs = (i: number, by: number) => { for (let c = 0; c < 3; c++) if (Math.abs(photo.data[i * 4 + c]! - paper.data[i * 4 + c]!) > by) return true; return false; };
  const ink = new Set(band.filter((i) => differs(i, 24))), seen = new Set<number>(), crumbs: number[] = [];
  for (const start of ink) {
    if (seen.has(start)) continue;
    const bit = [start]; let loose = true;
    seen.add(start);
    for (let k = 0; k < bit.length; k++) {
      if (rim.has(bit[k]!)) loose = false;
      around(bit[k]!, (j) => { if (ink.has(j) && !seen.has(j)) { seen.add(j); bit.push(j); } });
    }
    if (loose) crumbs.push(...bit);
  }
  for (const i of crumbs) owner[i] = near[i]!;
  // The soft rim of each crumb goes with it.
  for (const i of crumbs) around(i, (j) => { if (!owner[j] && !ink.has(j) && differs(j, 6)) owner[j] = near[i]!; });
}

/** Finds a see-through colour that gives back the photo's pixel when laid over the healed page. */
function lift(photo: Uint8ClampedArray, page: Uint8ClampedArray, i: number, out: Uint8ClampedArray, o: number, solid: boolean): void {
  let alpha = solid ? 1 : 0;
  if (!solid) for (let c = 0; c < 3; c++) {
    const p = photo[i + c]!, q = page[i + c]!;
    alpha = Math.max(alpha, p > q ? (p - q) / (255 - q) : p < q ? (q - p) / q : 0);
  }
  if (alpha === 0) return;
  // A filled shape in a dark or strong colour hides what it passes over. Soft edges stay soft.
  if (alpha > 0.55) alpha = Math.min(1, 0.55 + (alpha - 0.55) * 2.25);
  // Rounded up to what a pixel can store, so that the colour below stays in range.
  const a = Math.ceil(alpha * 255 - 1e-6) / 255;
  for (let c = 0; c < 3; c++) out[o + c] = (photo[i + c]! - page[i + c]! * (1 - a)) / a;
  out[o + 3] = Math.round(a * 255);
}

/** Fills every owned region with paper, judged from the pixels just outside it. */
function healPaper(page: Pixels, owner: Uint8Array): void {
  const { width, height, data } = page, margin = Math.max(3, Math.round(width / 180));
  const grow = (start: number, seen: Uint8Array, alone: boolean) => {
    const region: number[] = [start], ring = new Set<number>();
    seen[start] = 1;
    for (let k = 0; k < region.length; k++) {
      const i = region[k]!, x = i % width, y = (i / width) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const u = x + dx, v = y + dy;
        if (u < 0 || v < 0 || u >= width || v >= height) continue;
        const j = v * width + u;
        if (owner[j]) { if (!seen[j] && (!alone || owner[j] === owner[start])) { seen[j] = 1; region.push(j); } }
        else {
          const fu = x + dx * margin, fv = y + dy * margin, far = fv * width + fu;
          ring.add(fu >= 0 && fv >= 0 && fu < width && fv < height && !owner[far] ? far : j);
        }
      }
    }
    return { region, ring: [...ring] };
  };
  const done = new Uint8Array(owner.length), looked = new Uint8Array(owner.length);
  // Narrow things first, each by itself: an arrow on a blue vessel must not take the colour of the wide part it touches.
  // One that lies across colours takes each on its own side. Wide gaps have too little around them to guess that from.
  for (let start = 0; start < owner.length; start++) if (owner[start] && !looked[start]) {
    const { region, ring } = grow(start, looked, true);
    if (ring.length < 12 || (region.length * 2) / ring.length > width / 40) continue;
    paint(data, width, region, ring, owner, likePaper(data, ring).length < ring.length * 0.8);
    for (const i of region) done[i] = 1;
  }
  for (let start = 0; start < owner.length; start++) if (owner[start] && !done[start]) { const { region, ring } = grow(start, done, false); paint(data, width, region, ring, owner); }
}

/** The points that share the most usual colour. Lines and shapes that touch a region are left out, or they would smear across it. */
function likePaper(data: Uint8ClampedArray, ring: number[]): number[] {
  const median = [0, 1, 2].map((c) => ring.map((i) => data[i * 4 + c]!).sort((a, b) => a - b)[ring.length >> 1]!);
  return ring.filter((i) => median.every((m, c) => Math.abs(data[i * 4 + c]! - m) < 36));
}

type Plane = [number, number, number];
/** Least squares fit of value = a + b*x + c*y for each colour. Falls back to a flat average when the points lie on a line. */
function fitPlanes(data: Uint8ClampedArray, width: number, points: number[]): Plane[] {
  const n = points.length;
  let mx = 0, my = 0;
  for (const i of points) { mx += i % width; my += (i / width) | 0; }
  mx /= n; my /= n;
  let xx = 0, xy = 0, yy = 0;
  for (const i of points) { const x = (i % width) - mx, y = ((i / width) | 0) - my; xx += x * x; xy += x * y; yy += y * y; }
  const det = xx * yy - xy * xy;
  return [0, 1, 2].map((c): Plane => {
    let mean = 0, vx = 0, vy = 0;
    for (const i of points) { const v = data[i * 4 + c]!; mean += v; vx += v * ((i % width) - mx); vy += v * (((i / width) | 0) - my); }
    mean /= n;
    if (det < 1e-3 * xx * yy || det <= 0) return [mean, 0, 0];
    const bx = (vx * yy - vy * xy) / det, by = (vy * xx - vx * xy) / det;
    return [mean - bx * mx - by * my, bx, by];
  });
}

/**
 * Fills a region so that it passes for untouched paper: the light around it, plus grain borrowed from close by.
 * With `colourful` there is no paper, and each spot takes the colours nearest to it.
 */
function paint(data: Uint8ClampedArray, width: number, region: number[], ring: number[], owner: Uint8Array, colourful = false): void {
  if (!ring.length) return;
  let paper = colourful ? ring : likePaper(data, ring);
  if (paper.length < 4) paper = ring;
  let light: Plane[] = colourful ? [[0, 0, 0], [0, 0, 0], [0, 0, 0]] : fitPlanes(data, width, paper);
  const off = (i: number) => Math.max(...light.map(([a, b, c], k) => Math.abs(data[i * 4 + k]! - (a + b * (i % width) + c * ((i / width) | 0)))));
  if (!colourful) for (const limit of [22, 13]) {
    const kept = paper.filter((i) => off(i) < limit);
    if (kept.length < Math.max(12, paper.length * 0.4)) break;
    paper = kept; light = fitPlanes(data, width, paper);
  }

  // What the plane misses, such as a soft shadow on one side, is carried in from the edge.
  const stride = Math.max(1, Math.floor(paper.length / 96)), samples = paper.filter((_, k) => k % stride === 0);
  const reach = Math.max(2, Math.round(width / 350)), height = data.length / 4 / width;
  const rest = samples.map((i) => {
    const x = i % width, y = (i / width) | 0, sum = [0, 0, 0]; let n = 0;
    for (let v = Math.max(0, y - reach); v <= Math.min(height - 1, y + reach); v++) for (let u = Math.max(0, x - reach); u <= Math.min(width - 1, x + reach); u++) {
      const j = v * width + u;
      if (owner[j] || !colourful && off(j) > 16) continue;
      n++; for (let c = 0; c < 3; c++) sum[c]! += data[j * 4 + c]! - (light[c]![0] + light[c]![1] * u + light[c]![2] * v);
    }
    return sum.map((s) => (n ? s / n : 0));
  });
  const cell = Math.max(4, Math.round(width / 160)), grid = new Map<number, [number, number, number]>();
  const at = (gx: number, gy: number) => {
    const key = gy * 4096 + gx;
    let v = grid.get(key);
    if (!v) {
      let sum = 0; v = [0, 0, 0];
      samples.forEach((i, k) => {
        const dx = (i % width) - gx * cell, dy = ((i / width) | 0) - gy * cell, near = dx * dx + dy * dy + cell, w = 1 / (near * near);
        sum += w; for (let c = 0; c < 3; c++) v![c]! += w * rest[k]![c]!;
      });
      for (let c = 0; c < 3; c++) v[c]! /= sum;
      grid.set(key, v);
    }
    return v;
  };
  const grain = colourful ? null : findGrain(data, width, owner, region, light);
  const colours = region.map((i) => {
    const px = i % width, py = (i / width) | 0, x = px / cell, y = py / cell, gx = Math.floor(x), gy = Math.floor(y), u = x - gx, v = y - gy;
    const a = at(gx, gy), b = at(gx + 1, gy), c = at(gx, gy + 1), d = at(gx + 1, gy + 1);
    return light.map(([base, bx, by], k) => base + bx * px + by * py + (a[k]! * (1 - u) + b[k]! * u) * (1 - v) + (c[k]! * (1 - u) + d[k]! * u) * v + (grain ? grain(px, py, k) : 0));
  });
  region.forEach((i, n) => { for (let c = 0; c < 3; c++) data[i * 4 + c] = colours[n]![c]!; });
}

/** The nearest square of plain paper, as differences from its own average light. It is mirrored to cover any area without seams. */
function findGrain(data: Uint8ClampedArray, width: number, owner: Uint8Array, region: number[], light: Plane[]): ((x: number, y: number, c: number) => number) | null {
  const height = data.length / 4 / width, size = Math.max(16, Math.round(width / 40)), middle = region[region.length >> 1]!, cx = middle % width, cy = (middle / width) | 0;
  const places: [number, number, number][] = [];
  for (let y = 0; y + size <= height; y += size >> 1) for (let x = 0; x + size <= width; x += size >> 1) places.push([x, y, Math.hypot(x + size / 2 - cx, y + size / 2 - cy)]);
  places.sort((a, b) => a[2] - b[2]);
  for (const [x0, y0] of places.slice(0, 600)) {
    const points: number[] = [];
    for (let y = y0; y < y0 + size; y++) for (let x = x0; x < x0 + size; x++) points.push(y * width + x);
    // Quick look at a few pixels first; most squares near a drawing have ink in them.
    const plain = (i: number, by: number) => !owner[i] && light.every(([a], c) => Math.abs(data[i * 4 + c]! - (a + light[c]![1] * (i % width) + light[c]![2] * ((i / width) | 0))) < by);
    if (!points.every((i, k) => k % 37 || plain(i, 40)) || !points.every((i) => !owner[i])) continue;
    const own = fitPlanes(data, width, points), rest = points.map((i) => own.map(([a, b, c], k) => data[i * 4 + k]! - (a + b * (i % width) + c * ((i / width) | 0))));
    if (rest.some((r) => r.some((v) => Math.abs(v) > 16))) continue;
    const fold = (v: number) => { const m = v % (2 * size); return m < size ? m : 2 * size - 1 - m; };
    return (x, y, c) => rest[fold(y) * size + fold(x)]![c]!;
  }
  return null;
}

/** Marks pixels that stand out from the paper around them. Works under uneven light. */
export function findInk(photo: Pixels): Uint8Array {
  const { width, height, data } = photo, ink = new Uint8Array(width * height), radius = Math.max(8, Math.round(width / 22));
  for (let c = 0; c < 3; c++) {
    const sums = new Float64Array((width + 1) * (height + 1));
    for (let y = 0; y < height; y++) for (let x = 0, row = 0; x < width; x++) {
      row += data[(y * width + x) * 4 + c]!;
      sums[(y + 1) * (width + 1) + x + 1] = sums[y * (width + 1) + x + 1]! + row;
    }
    for (let y = 0; y < height; y++) {
      const y0 = Math.max(0, y - radius), y1 = Math.min(height, y + radius + 1);
      for (let x = 0; x < width; x++) {
        const x0 = Math.max(0, x - radius), x1 = Math.min(width, x + radius + 1), w = width + 1;
        const mean = (sums[y1 * w + x1]! - sums[y0 * w + x1]! - sums[y1 * w + x0]! + sums[y0 * w + x0]!) / ((x1 - x0) * (y1 - y0));
        if (Math.abs(data[(y * width + x) * 4 + c]! - mean) > 26) ink[y * width + x] = 1;
      }
    }
  }
  return ink;
}
