import { createCanvas, type Canvas, type SKRSContext2D } from "@napi-rs/canvas";
import { smooth, type Point } from "../src/engine/geometry.ts";

/** Repeatable random numbers, so the same script always draws the same picture. */
export function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export interface Style { paper: string; ink: string; font: string; wobble: number; width: number; squared?: boolean; tilt: number; light: number; seed: number }
type Mark = { width?: number; color?: string; dash?: number[]; fill?: string; closed?: boolean; curve?: boolean };

/** Draws on a page 1000 units wide, neatly for print or shakily for a hand. */
export class Pen {
  readonly canvas: Canvas; readonly g: SKRSContext2D; readonly style: Style; readonly rnd: () => number;
  constructor(style: Style, height: number, scale = 1.4) {
    this.style = style; this.rnd = random(style.seed);
    this.canvas = createCanvas(1000 * scale, height * scale); this.g = this.canvas.getContext("2d");
    this.g.fillStyle = style.paper; this.g.fillRect(0, 0, 9999, 9999);
    this.g.scale(scale, scale);
    // Drawn slightly larger than the page and tilted, as a photo taken by hand is.
    this.g.translate(500, height / 2); this.g.rotate((style.tilt * Math.PI) / 180); this.g.translate(-500, -height / 2);
    this.g.lineCap = this.g.lineJoin = "round";
    if (style.squared) { this.g.strokeStyle = "#a9c4dd"; this.g.lineWidth = 0.9; for (let v = -60; v < 1100; v += 25) { this.g.beginPath(); this.g.moveTo(v, -60); this.g.lineTo(v, height + 60); this.g.moveTo(-60, v); this.g.lineTo(1060, v); this.g.stroke(); } }
  }
  path(points: Point[], o: Mark = {}): void {
    let pts = o.curve ? smooth(o.closed ? [...points, points[0]!] : points, 12) : o.closed ? [...points, points[0]!] : points;
    if (this.style.wobble) pts = this.shake(pts);
    const g = this.g;
    g.beginPath(); pts.forEach(([x, y], i) => { if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    if (o.fill) { g.fillStyle = o.fill; g.fill(); }
    if (o.width !== 0) { g.setLineDash(o.dash ?? []); g.strokeStyle = o.color ?? this.style.ink; g.lineWidth = o.width ?? this.style.width; g.stroke(); g.setLineDash([]); }
  }
  private shake(points: Point[]): Point[] {
    const out: Point[] = [], w = this.style.wobble; let a = 0, b = 0;
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1]!, [x1, y1] = points[i]!, n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 14));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) { a = a * 0.7 + (this.rnd() - 0.5) * w; b = b * 0.7 + (this.rnd() - 0.5) * w; out.push([x0 + ((x1 - x0) * k) / n + a, y0 + ((y1 - y0) * k) / n + b]); }
    }
    return out;
  }
  line(x0: number, y0: number, x1: number, y1: number, o: Mark = {}): void { this.path([[x0, y0], [x1, y1]], o); }
  circle(x: number, y: number, r: number, o: Mark = {}): void { this.arc(x, y, r, 0, Math.PI * 2, o); }
  arc(x: number, y: number, r: number, from: number, to: number, o: Mark = {}): void {
    const n = Math.max(10, Math.round((Math.abs(to - from) * r) / 9));
    this.path(Array.from({ length: n + 1 }, (_, i): Point => { const a = from + ((to - from) * i) / n; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }), o);
  }
  box(x: number, y: number, w: number, h: number, o: Mark = {}): void { this.path([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], { ...o, closed: true }); }
  arrow(points: Point[], o: Mark & { head?: number } = {}): void {
    this.path(points, o);
    const pts = o.curve ? smooth(points, 12) : points, [x, y] = pts[pts.length - 1]!, [u, v] = pts[pts.length - 2]!, a = Math.atan2(y - v, x - u), h = o.head ?? 15;
    this.path([[x - Math.cos(a - 0.45) * h, y - Math.sin(a - 0.45) * h], [x, y], [x - Math.cos(a + 0.45) * h, y - Math.sin(a + 0.45) * h]], { width: o.width, color: o.color, fill: this.style.wobble ? undefined : (o.color ?? this.style.ink) });
  }
  text(x: number, y: number, words: string, size = 24, o: { color?: string; align?: CanvasTextAlign; bold?: boolean; italic?: boolean } = {}): void {
    const g = this.g; g.save(); g.translate(x, y); if (this.style.wobble) g.rotate((this.rnd() - 0.5) * 0.03);
    g.font = `${o.italic ? "italic " : ""}${o.bold ? "700 " : ""}${size}px ${this.style.font}`; g.textAlign = o.align ?? "center"; g.textBaseline = "middle"; g.fillStyle = o.color ?? this.style.ink; g.fillText(words, 0, 0); g.restore();
  }
  /** A label with a thin line to the thing it names. */
  label(words: string, x: number, y: number, toX: number, toY: number, size = 22): void {
    const left = toX > x; this.text(x, y, words, size, { align: left ? "right" : "left" });
    this.line(x + (left ? 8 : -8), y, toX, toY, { width: 1.3 });
  }
  /** Diagonal strokes inside a shape. */
  hatch(shape: Point[], gap: number, color: string, width = 2): void {
    const g = this.g; g.save(); g.beginPath(); shape.forEach(([x, y], i) => { if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); g.clip();
    const xs = shape.map((p) => p[0]), ys = shape.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), h = y1 - y0;
    for (let x = x0 - h; x < x1; x += gap) this.line(x, y1, x + h, y0, { width, color });
    g.restore();
  }
  /** Turns the clean page into something that looks photographed: grain, uneven light, slight blur. */
  photo(): Canvas {
    const { width: w, height: h } = this.canvas, out = createCanvas(w, h), g = out.getContext("2d");
    g.filter = "blur(0.7px)"; g.drawImage(this.canvas, 0, 0); g.filter = "none";
    const image = g.getImageData(0, 0, w, h), d = image.data, L = this.style.light, rows = new Float32Array(w);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      rows[x] = rows[x]! * 0.6 + (this.rnd() - 0.5) * 7;
      const u = x / w - 0.35, v = y / h - 0.3, light = 1.02 - L * (u * u + v * v) - L * 0.18 * (x / w), i = (y * w + x) * 4, n = rows[x]! + (this.rnd() - 0.5) * 5;
      d[i] = d[i]! * light + n; d[i + 1] = d[i + 1]! * (light - 0.006) + n; d[i + 2] = d[i + 2]! * (light - 0.03) + n;
    }
    g.putImageData(image, 0, 0);
    return out;
  }
}
