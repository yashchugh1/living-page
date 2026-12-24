import type { System } from "../system/system.ts";

export interface Place { x: number; y: number; z: number }
export interface Terrace { id: string; name: string; y: number; near: number; far: number; left: number; right: number }
export interface Layout { places: Map<string, Place>; terraces: Terrace[]; width: number; near: number; far: number }

const GAP = 2.5, STEP = 1.34;

/** Puts each zone on its own glass step, nearest first, and each station where its links are short and clear of others. Small zones share a step when there is room. */
export function layOut(system: System, most = 7): Layout {
  // LIP is the room along the front edge for the zone's name. Narrow screens show larger labels, so they get more of it.
  const wide = most > 4, ROW = wide ? 3 : 3.4, LIP = wide ? 0.42 : 0.8, sizes = system.zones.map((z) => system.stations.filter((s) => s.zone === z.id).length);
  const rows: { zone: number; ids: string[]; first: number; last: number }[] = [], line: number[] = [], level: number[] = []; let at = -1, used = 99, height = -1;
  const widest = Math.max(3, ...sizes.map((n) => Math.min(n, most)), ...(wide ? sizes.map((n, i) => (n + (sizes[i + 1] ?? 99) <= most ? n + sizes[i + 1]! : 0)) : []));
  system.zones.forEach((z, zone) => {
    const ids = system.stations.filter((s) => s.zone === z.id).map((s) => s.id), count = Math.ceil(ids.length / most), each = Math.ceil(ids.length / count);
    const joins = wide && count === 1 && used + ids.length <= widest; if (!joins) { at++; used = 0; height++; }
    for (let i = 0; i < count; i++) { if (i) at++; line.push(at); level.push(height); rows.push({ zone, ids: ids.slice(i * each, (i + 1) * each), first: used, last: 0 }); }
    used = count > 1 ? 99 : used + ids.length;
  });
  // A row that shares its step gets its own stretch of it. A row alone may use the whole width.
  const slots = widest * 2 - 1;
  rows.forEach((r, k) => { const mates = rows.filter((_, i) => line[i] === line[k]); if (mates.length === 1) { r.first = 0; r.last = slots - 1; return; } const spare = widest - mates.reduce((n, x) => n + x.ids.length, 0), extra = mates.at(-1) === r ? spare : 0; r.first *= 2; r.last = r.first + (r.ids.length + extra) * 2 - 2; });
  // Every row has half-width slots, so that a short row can sit between the stations of a long one.
  const slot = new Map<string, number>(), rowOf = new Map<string, number>();
  rows.forEach((r, k) => { r.ids.forEach((id, i) => { slot.set(id, Math.round(r.first + (r.ids.length === 1 ? (r.last - r.first) / 2 : (i * (r.last - r.first)) / (r.ids.length - 1)))); rowOf.set(id, k); }); });
  const zoneOf = (id: string) => rows[rowOf.get(id)!]!.zone, x = (id: string) => (slot.get(id)! - (slots - 1) / 2) * (GAP / 2), z = (id: string) => -line[rowOf.get(id)!]! * ROW;
  const ids = system.stations.map((s) => s.id);
  const cost = () => {
    let sum = 0;
    for (const l of system.links) {
      const ax = x(l.from), az = z(l.from), dx = x(l.to) - ax, dz = z(l.to) - az, long = Math.hypot(dx, dz) || 1; sum += long * (l.background ? 0.8 : 1) + long * long * 0.05;
      for (const s of ids) { if (s === l.from || s === l.to) continue; const t = ((x(s) - ax) * dx + (z(s) - az) * dz) / (long * long); if (t > 0.05 && t < 0.95 && Math.hypot(ax + dx * t - x(s), az + dz * t - z(s)) < 0.75) sum += 3; }
    }
    // Rows look settled when they are spread around the middle.
    for (const r of rows) sum += Math.abs(r.ids.reduce((m, id) => m + slot.get(id)!, 0) / r.ids.length - (r.first + r.last) / 2) * 1.1;
    return sum;
  };
  const free = (id: string, at: number) => at >= rows[rowOf.get(id)!]!.first && at <= rows[rowOf.get(id)!]!.last && ids.every((o) => o === id || rowOf.get(o) !== rowOf.get(id) || Math.abs(slot.get(o)! - at) >= 2);
  let seed = 7, now = cost(); const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let best = now, keep = new Map(slot), keepRows = new Map(rowOf);
  const swap = (a: string, b: string) => { const s = slot.get(a)!, r = rowOf.get(a)!; slot.set(a, slot.get(b)!); rowOf.set(a, rowOf.get(b)!); slot.set(b, s); rowOf.set(b, r); const ra = rows[rowOf.get(a)!]!, rb = rows[rowOf.get(b)!]!; if (ra !== rb) { ra.ids[ra.ids.indexOf(b)] = a; rb.ids[rb.ids.indexOf(a)] = b; } };
  for (let i = 0, rounds = 9000; i < rounds; i++) {
    const a = ids[Math.floor(random() * ids.length)]!, heat = 2.2 * (1 - i / rounds) ** 2 + 0.01;
    if (random() < 0.5) {
      const b = ids[Math.floor(random() * ids.length)]!; if (a === b || zoneOf(a) !== zoneOf(b)) continue;
      swap(a, b); const c = cost(); if (c < now || random() < Math.exp((now - c) / heat)) now = c; else swap(a, b);
    } else {
      const was = slot.get(a)!, to = was + (random() < 0.5 ? -1 : 1) * (random() < 0.4 ? 2 : 1); if (!free(a, to)) continue;
      slot.set(a, to); const c = cost(); if (c < now || random() < Math.exp((now - c) / heat)) now = c; else slot.set(a, was);
    }
    if (now < best - 1e-9) { best = now; keep = new Map(slot); keepRows = new Map(rowOf); }
  }
  slot.clear(); for (const [k, v] of keep) slot.set(k, v); rowOf.clear(); for (const [k, v] of keepRows) rowOf.set(k, v);
  const places = new Map(ids.map((id) => [id, { x: x(id), y: level[rowOf.get(id)!]! * STEP, z: z(id) - 0.26 }]));
  const terraces = system.zones.map((zo, i): Terrace => {
    const mine = rows.flatMap((r, k) => (r.zone === i ? [k] : [])), xs = mine.flatMap((k) => rows[k]!.ids.map(x)), shares = rows.some((_, k) => !mine.includes(k) && line[k] === line[mine[0]!]);
    return { id: zo.id, name: zo.name, y: level[mine[0]!]! * STEP, near: -line[mine[0]!]! * ROW + ROW / 2 + LIP, far: -line[mine.at(-1)!]! * ROW - ROW / 2, left: Math.min(...xs) - (shares ? 1.22 : 1.5), right: Math.max(...xs) + (shares ? 1.22 : 1.5) };
  });
  return { places, terraces, width: Math.max(...terraces.map((t) => t.right)) - Math.min(...terraces.map((t) => t.left)), near: Math.max(...terraces.map((t) => t.near)), far: Math.min(...terraces.map((t) => t.far)) };
}
