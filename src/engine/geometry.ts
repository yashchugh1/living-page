export type Point = [number, number];
export interface Box { x0: number; y0: number; x1: number; y1: number }

export function bounds(points: readonly Point[]): Box {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const [x, y] of points) {
    b.x0 = Math.min(b.x0, x); b.y0 = Math.min(b.y0, y);
    b.x1 = Math.max(b.x1, x); b.y1 = Math.max(b.y1, y);
  }
  return b;
}
export function area(points: readonly Point[]): number {
  let sum = 0;
  points.forEach(([x, y], i) => { const [u, v] = points[(i + 1) % points.length]!; sum += x * v - u * y; });
  return Math.abs(sum) / 2;
}
export function contains(points: readonly Point[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i]!, [bx, by] = points[j]!;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}
export function pathLength(points: readonly Point[]): number {
  let sum = 0;
  for (let i = 1; i < points.length; i++) sum += Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]);
  return sum;
}
/** The point a given distance along a path, with its direction in radians. */
export function along(points: readonly Point[], distance: number): { x: number; y: number; angle: number } {
  let left = Math.max(0, distance);
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1]!, [bx, by] = points[i]!;
    const len = Math.hypot(bx - ax, by - ay);
    if (left <= len || i === points.length - 1) {
      const k = len ? Math.min(left / len, 1) : 0;
      return { x: ax + (bx - ax) * k, y: ay + (by - ay) * k, angle: Math.atan2(by - ay, bx - ax) };
    }
    left -= len;
  }
  const [x, y] = points[0] ?? [0, 0];
  return { x, y, angle: 0 };
}
/** Catmull-Rom smoothing, so a path given by a few points reads as a curve. */
export function smooth(points: readonly Point[], steps = 8): Point[] {
  if (points.length < 3) return [...points];
  const out: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[Math.max(0, i - 1)]!, b = points[i]!, c = points[i + 1]!, d = points[Math.min(points.length - 1, i + 2)]!;
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      const f = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(points[points.length - 1]!);
  return out;
}
/** How far (0..1) a pointer has travelled along the segment from a to b. */
export function progress(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = dx * dx + dy * dy;
  return len ? Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len)) : 0;
}

/** How far a point is from the nearest edge of an outline. */
export function toEdge([x, y]: Point, outline: readonly Point[]): number {
  let near = Infinity;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length]!, dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0;
    near = Math.min(near, Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy));
  });
  return near;
}
