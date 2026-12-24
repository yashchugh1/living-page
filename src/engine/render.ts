import { along, bounds, contains, pathLength, smooth, type Point } from "./geometry.ts";
import { separate, type Pixels } from "./ink.ts";
import type { Runtime } from "./runtime.ts";
import type { Draw, Part, Scene } from "./scene.ts";

/** The part of the canvas API used here, so that the same code runs in the browser and in Node. */
export interface Surface { width: number; height: number; getContext(kind: "2d"): CanvasRenderingContext2D | null }
export type MakeSurface = (width: number, height: number) => Surface;

export interface Pose { dx: number; dy: number; turn: number; sx: number; sy: number; opacity: number; pivot: Point }

const unit = (x: number) => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0);

export function pose(part: Part, run: Runtime): Pose {
  const m = part.move ?? {}, b = bounds(part.outline);
  const get = (e: string | number | undefined, otherwise: number) => { const v = e === undefined ? otherwise : run.get(e); return Number.isFinite(v) ? v : otherwise; };
  return { dx: get(m.dx, 0), dy: get(m.dy, 0), turn: (get(m.rotate, 0) * Math.PI) / 180, sx: get(m.scaleX, 1), sy: get(m.scaleY, 1), opacity: unit(get(m.opacity, 1)), pivot: m.pivot ?? [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2] };
}
export function place(p: Pose, [x, y]: Point): Point {
  const u = (x - p.pivot[0]) * p.sx, v = (y - p.pivot[1]) * p.sy, c = Math.cos(p.turn), s = Math.sin(p.turn);
  return [u * c - v * s + p.pivot[0] + p.dx, u * s + v * c + p.pivot[1] + p.dy];
}

const lowest = (p: Pixels, i: number) => Math.min(p.data[i]!, p.data[i + 1]!, p.data[i + 2]!);
/** Whether the picture's border is plain white, as in a drawing made on a computer. */
export function onWhite(p: Pixels): boolean {
  let white = 0, all = 0;
  const look = (x: number, y: number) => { all++; if (lowest(p, (y * p.width + x) * 4) >= 249) white++; };
  for (let x = 0; x < p.width; x += 3) { look(x, 1); look(x, p.height - 2); }
  for (let y = 0; y < p.height; y += 3) { look(1, y); look(p.width - 2, y); }
  return white / all > 0.97;
}
/** Turns the white that reaches in from the border into clear, and soft shadows on it into see-through dark. */
export function clearWhite(p: Pixels): void {
  const { width: w, height: h, data } = p, seen = new Uint8Array(w * h), next: number[] = [];
  const visit = (x: number, y: number) => { const n = y * w + x; if (x < 0 || y < 0 || x >= w || y >= h || seen[n] || lowest(p, n * 4) < 176) return; seen[n] = 1; next.push(n); };
  for (let x = 0; x < w; x++) { visit(x, 0); visit(x, h - 1); }
  for (let y = 0; y < h; y++) { visit(0, y); visit(w - 1, y); }
  while (next.length) { const n = next.pop()!, x = n % w, y = (n - x) / w; visit(x + 1, y); visit(x - 1, y); visit(x, y + 1); visit(x, y - 1); }
  for (let n = 0; n < w * h; n++) if (seen[n]) {
    const i = n * 4, a = 1 - lowest(p, i) / 255;
    if (a < 0.012) { data[i + 3] = 0; continue; }
    for (let k = 0; k < 3; k++) data[i + k] = Math.round(255 - (255 - data[i + k]!) / a);
    data[i + 3] = Math.round(a * 255);
  }
}

/** Ready-cut pictures of the moving parts, for the diagrams that come from our own 3D models. A photo has none, so there the parts are lifted out of it. */
export interface LayerInfo {
  /** Size of the background picture, which every box below is measured in. */
  width: number; height: number;
  /** For each part: where it sits, and its place on the sheet for each angle it was pictured at, `step` degrees apart. `whole` angles are not turned any further. */
  parts: Record<string, { x: number; y: number; w: number; h: number; step: number; whole?: boolean; cells: Point[] }>;
}
export interface Layers { info: LayerInfo; back: CanvasImageSource; sheet: CanvasImageSource }

/** Draws a running scene onto its own photo. */
export class Stage {
  readonly scene: Scene;
  private readonly page: CanvasImageSource;
  private readonly layers?: Layers;
  private readonly pieces = new Map<string, { surface: Surface; x: number; y: number }>();
  private readonly paths = new Map<string, { points: Point[]; length: number }>();
  private readonly scale: number;

  /** Whether the picture stands on plain white, which was then made clear so that it can float on any light ground. */
  readonly floats: boolean;

  constructor(photo: Pixels, scene: Scene, make: MakeSurface, { float = false, layers }: { float?: boolean; layers?: Layers } = {}) {
    this.scene = scene; this.layers = layers;
    this.scale = photo.width / 1000;
    const surface = (p: Pixels) => {
      const s = make(p.width, p.height), g = s.getContext("2d")!, image = g.createImageData(p.width, p.height);
      image.data.set(p.data); g.putImageData(image, 0, 0);
      return s;
    };
    const { page, pieces } = layers ? { page: undefined, pieces: [] } : separate(photo, scene);
    this.floats = !!page && float && onWhite(photo);
    if (page && this.floats) clearWhite(page);
    this.page = page ? surface(page) as unknown as CanvasImageSource : layers!.back;
    for (const p of pieces) this.pieces.set(p.id, { surface: surface(p.pixels), x: p.x, y: p.y });
    for (const d of scene.draw) if (d.type === "flow") {
      const closed = d.closed ? [...d.path, d.path[0]!] : d.path, points = d.curve ? smooth(closed) : closed;
      this.paths.set(d.id, { points, length: pathLength(points) });
    }
  }

  /** Draws one frame, filling a surface `width` pixels wide. */
  draw(g: CanvasRenderingContext2D, run: Runtime, width: number, lit?: string): void {
    const k = width / 1000;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    if (this.floats) g.clearRect(0, 0, width, this.scene.height * k);
    g.drawImage(this.page, 0, 0, width, this.scene.height * k);
    g.scale(k, k);
    g.lineCap = g.lineJoin = "round";
    for (const d of this.scene.draw) if (d.under) this.item(g, d, run);
    for (const p of this.scene.parts) this.part(g, p, run);
    for (const d of this.scene.draw) if (!d.under) this.item(g, d, run);
    const part = lit === undefined ? undefined : this.scene.parts.find((p) => p.id === lit);
    if (part) {
      this.trace(g, part, run);
      g.strokeStyle = "#14212b"; g.lineWidth = 9; g.globalAlpha = 0.9; g.stroke();
      g.strokeStyle = "#c8f031"; g.lineWidth = 5; g.globalAlpha = 1; g.stroke();
    }
    g.restore();
  }

  /** The topmost part under a point, following parts to wherever they have moved. */
  hit(run: Runtime, x: number, y: number): Part | undefined {
    return [...this.scene.parts].reverse().find((part) => { const p = pose(part, run); return contains(part.outline.map((q) => place(p, q)), x, y); });
  }

  private trace(g: CanvasRenderingContext2D, part: Part, run: Runtime): void {
    const p = pose(part, run);
    g.beginPath();
    part.outline.forEach((q, i) => { const [x, y] = place(p, q); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    g.closePath();
  }

  private part(g: CanvasRenderingContext2D, part: Part, run: Runtime): void {
    const piece = this.pieces.get(part.id), layer = this.layers?.info.parts[part.id];
    if (layer) {
      const p = pose(part, run), k = 1000 / this.layers!.info.width, n = layer.cells.length;
      // The nearest pictured angle, so that light and depth look right, then the small rest of the turn.
      const near = layer.step ? Math.round((p.turn * 180) / Math.PI / layer.step) : 0, [sx, sy] = layer.cells[((near % n) + n) % n]!;
      g.save();
      g.globalAlpha = p.opacity;
      g.translate(p.pivot[0] + p.dx, p.pivot[1] + p.dy); if (!layer.whole) g.rotate(p.turn - (near * layer.step * Math.PI) / 180); g.scale(p.sx, p.sy); g.translate(-p.pivot[0], -p.pivot[1]);
      g.drawImage(this.layers!.sheet, sx, sy, layer.w, layer.h, layer.x * k, layer.y * k, layer.w * k, layer.h * k);
      g.restore();
    }
    if (piece) {
      const p = pose(part, run);
      g.save();
      g.globalAlpha = p.opacity;
      g.translate(p.pivot[0] + p.dx, p.pivot[1] + p.dy); g.rotate(p.turn); g.scale(p.sx, p.sy); g.translate(-p.pivot[0], -p.pivot[1]);
      g.scale(1 / this.scale, 1 / this.scale);
      g.drawImage(piece.surface as unknown as CanvasImageSource, piece.x, piece.y);
      g.restore();
    }
    if (part.tint) {
      const amount = unit(run.get(part.tint.amount)) * 0.75;
      if (amount > 0) {
        g.save(); this.trace(g, part, run);
        g.globalCompositeOperation = "multiply"; g.globalAlpha = amount; g.fillStyle = part.tint.color; g.fill(); g.restore();
      }
    }
  }

  private item(g: CanvasRenderingContext2D, d: Draw, run: Runtime): void {
    if (d.show !== undefined && !(run.get(d.show) > 0)) return;
    g.save();
    switch (d.type) {
      case "line": {
        let pts = d.points.map(([x, y]): Point => [run.get(x), run.get(y)]);
        const width = Math.min(60, Math.max(0, run.get(d.width)));
        if (!pts.flat().every(Number.isFinite) || !(width > 0)) break;
        if (d.curve) pts = smooth(pts);
        g.globalAlpha = d.alpha === undefined ? 1 : unit(run.get(d.alpha));
        g.strokeStyle = g.fillStyle = d.color; g.lineWidth = width;
        if (d.dash) g.setLineDash([width * 3, width * 2.5]);
        const end = pts[pts.length - 1]!, prior = [...pts].reverse().find((p) => Math.hypot(p[0] - end[0], p[1] - end[1]) > 0.5);
        const head = d.arrow && prior ? Math.max(12, width * 3.2) : 0;
        const angle = prior ? Math.atan2(end[1] - prior[1], end[0] - prior[0]) : 0;
        const total = pathLength(pts);
        // An arrow shorter than its own head shrinks instead of turning inside out.
        const h = Math.min(head, total * 0.8);
        g.beginPath();
        pts.forEach(([x, y], i) => { if (i === 0) g.moveTo(x, y); else if (i === pts.length - 1 && h) g.lineTo(x - Math.cos(angle) * h * 0.8, y - Math.sin(angle) * h * 0.8); else g.lineTo(x, y); });
        g.stroke();
        if (h > 1) {
          g.setLineDash([]); g.beginPath(); g.moveTo(end[0], end[1]);
          for (const side of [-1, 1]) g.lineTo(end[0] - Math.cos(angle + side * 0.42) * h, end[1] - Math.sin(angle + side * 0.42) * h);
          g.closePath(); g.fill();
        }
        break;
      }
      case "flow": {
        const { points, length } = this.paths.get(d.id)!, speed = run.get(d.speed);
        const count = Math.min(200, Math.max(1, Math.round(length / (d.spacing ?? 34))));
        // No flow, no dots: a stopped current must not look like a slow one.
        const strength = unit(Math.abs(speed) / 6), size = d.size ?? 6;
        if (!strength || !length) break;
        for (let i = 0; i < count; i++) {
          const s = ((((i * length) / count + (run.travelled[d.id] ?? 0)) % length) + length) % length, { x, y } = along(points, s);
          g.globalAlpha = strength * (d.closed ? 1 : unit(Math.min(s, length - s) / (size * 2.5)));
          g.beginPath(); g.arc(x, y, size, 0, Math.PI * 2);
          g.fillStyle = d.color; g.fill(); g.strokeStyle = "#ffffff"; g.lineWidth = size * 0.35; g.stroke();
        }
        break;
      }
      case "glow": {
        const x = run.get(d.x), y = run.get(d.y), r = run.get(d.radius), a = unit(run.get(d.strength));
        if (!(r > 0) || !a || !Number.isFinite(x + y + r)) break;
        const light = g.createRadialGradient(x, y, 0, x, y, r);
        light.addColorStop(0, d.color + "e6"); light.addColorStop(0.35, d.color + "8c"); light.addColorStop(1, d.color + "00");
        g.globalAlpha = a; g.fillStyle = light; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
        break;
      }
      case "dot": {
        const x = run.get(d.x), y = run.get(d.y), r = run.get(d.radius);
        if (!(r > 0) || !Number.isFinite(x + y + r)) break;
        g.fillStyle = d.color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
        break;
      }
      case "text": {
        const x = run.get(d.x), y = run.get(d.y);
        const words = d.text.replace(/\{(\w+)\}/g, (_, id: string) => show(run, id));
        g.font = `600 ${Math.min(60, Math.max(16, d.size))}px Geist, system-ui, sans-serif`;
        g.textAlign = "center"; g.textBaseline = "middle";
        g.strokeStyle = "#ffffff"; g.lineWidth = 7; g.strokeText(words, x, y);
        g.fillStyle = d.color; g.fillText(words, x, y);
      }
    }
    g.restore();
  }
}

/** A value as a person would write it, without its unit. */
export function show(run: Runtime, id: string): string {
  const v = run.scope[id] ?? NaN, value = run.scene.values.find((x) => x.id === id), control = run.scene.controls.find((x) => x.id === id);
  const digits = value ? value.digits ?? 1 : control ? Math.min(3, (String(control.step).split(".")[1] ?? "").length) : 1;
  if (!Number.isFinite(v)) return "?";
  const words = (Math.abs(v) < 0.5 * 10 ** -digits ? 0 : v).toFixed(digits);
  // 29700 reads better as 29,700. Four digits are left alone, so that a year stays a year.
  return Math.abs(v) >= 10_000 ? Number(words).toLocaleString("en-US", { minimumFractionDigits: digits }) : words;
}
