// The human eye cut in half, looking at a candle.
import { M, THREE, ball, circle, glass, group, lathe, mesh, paint, plate, random, ring, rod, tube } from "../kit.js";

export default function eye() {
  const parts = [], cx = 2.7, R = 3.15, open = 0.62;                                   // where the white of the eye stops, as an angle from the front
  const named = {}, as = (id, ...items) => { const g = group(...items); (named[id] ??= []).push(g); parts.push(g); return g; };
  const states = (id, count, make) => { const all = Array.from({ length: count }, (_, k) => make(k)), g = as(id, all), pose = (k) => all.forEach((o, i) => { o.visible = i === k; }); pose(0); return { nodes: g, spin: { count, step: 10, whole: true, pose } }; };
  const sclera = paint("#f4f1ee", { roughness: 0.35 }), choroid = paint("#c9505a", { roughness: 0.6 }), retina = paint("#f3a58f", { roughness: 0.65, side: THREE.DoubleSide }), flesh = paint("#d8606a", { roughness: 0.45 });
  const half = (r, material, from = open) => { const g = new THREE.SphereGeometry(r, 128, 96, 0, Math.PI * 2, from, Math.PI - from), m = mesh(g, material); m.rotation.z = Math.PI / 2; return m; };
  // The far half of the ball, clipped by leaving out triangles nearer than the cut.
  const back = (m) => { const g = m.geometry.toNonIndexed(), p = g.attributes.position, keep = []; for (let i = 0; i < p.count; i += 3) if (Math.max(p.getZ(i), p.getZ(i + 1), p.getZ(i + 2)) <= 0.02) keep.push(i); const q = new Float32Array(keep.length * 9), n = new Float32Array(keep.length * 9); keep.forEach((i, k) => { q.set(p.array.subarray(i * 3, i * 3 + 9), k * 9); n.set(g.attributes.normal.array.subarray(i * 3, i * 3 + 9), k * 9); }); const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.BufferAttribute(q, 3)); o.setAttribute("normal", new THREE.BufferAttribute(n, 3)); m.geometry = o; m.position.x = cx; return m; };
  parts.push(back(half(R, sclera))); as("retina", back(half(R - 0.24, retina)));
  const arc = (r0, r1, from, to) => [...circle(r1, 90, 0, 0, from, to), ...circle(r0, 90, 0, 0, from, to).reverse()];
  parts.push(plate(arc(R - 0.1, R + 0.03, -Math.PI + open, Math.PI - open), 0.14, sclera, [cx, 0, 0], { bevel: 0.03 }), plate(arc(R - 0.17, R - 0.1, -Math.PI + open + 0.06, Math.PI - open - 0.06), 0.12, choroid, [cx, 0, 0], { bevel: 0.015 }), plate(arc(R - 0.27, R - 0.17, -Math.PI + open + 0.3, Math.PI - open - 0.3), 0.12, paint("#f7b59d", { roughness: 0.5 }), [cx, 0, 0], { bevel: 0.02 }));
  // Blood vessels spread from where the nerve leaves.
  const rand = random(11), disc = 0.36;
  for (let i = 0; i < 11; i++) {
    let a = Math.PI + (i / 11) * Math.PI * 2 + rand() * 0.3, t = 0.05; const pts = [];
    for (let k = 0; k < 16; k++) { const r = R - 0.27, d = V3(disc, t, a); if (d[2] > -0.1) break; pts.push([cx + d[0] * r, d[1] * r, d[2] * r]); t += 0.085; a += (rand() - 0.5) * 0.2; }
    if (pts.length > 3) parts.push(tube(pts, 0.018 + rand() * 0.012, i % 2 ? M.red : paint("#a63a4a", { roughness: 0.5 })));
  }
  function V3(d, t, a) { const x = Math.cos(t), y = Math.sin(t) * Math.cos(a), z = Math.sin(t) * Math.sin(a), c = Math.cos(d), s = Math.sin(d); const q = 0.35; const X = x * c + y * s, Y = -x * s + y * c; return [X * Math.cos(q) + z * Math.sin(q), Y, -Math.abs(-X * Math.sin(q) + z * Math.cos(q))]; }
  // Optic nerve and the muscles that turn the eye.
  as("nerve", tube([[cx + R * 0.9, -1.2, -0.3], [cx + R + 0.55, -1.5, -0.3], [cx + R + 1.3, -1.6, -0.3], [cx + R + 2.0, -1.55, -0.3]], 0.36, paint("#f0cf8e", { roughness: 0.55 })), tube([[cx + R * 0.88, -1.17, -0.02], [cx + R + 0.55, -1.48, 0.02], [cx + R + 1.3, -1.58, 0.02], [cx + R + 2.03, -1.53, 0.02]], 0.07, M.red), tube([[cx + R * 0.88, -1.1, 0.0], [cx + R + 0.6, -1.36, 0.02], [cx + R + 1.3, -1.44, 0.02], [cx + R + 2.03, -1.38, 0.02]], 0.05, M.indigo));
  for (const s of [1, -1]) { const p = [[-1.55, 2.92], [-0.6, 3.3], [0.8, 3.52], [2.4, 3.3], [4.3, 2.55], [5.1, 2.2]], q = [[5.1, 1.78], [4.2, 2.05], [2.5, 2.72], [0.8, 3.16], [-0.6, 3.1]]; if (s > 0) as("muscle", plate(new THREE.Shape(new THREE.SplineCurve([...p, ...q].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(120)), 0.5, flesh, [cx, 0, -0.35], { bevel: 0.12 })); else parts.push(plate(new THREE.Shape(new THREE.SplineCurve([[-1.55, -2.92], [-0.6, -3.3], [0.8, -3.52], [2.1, -3.4], [3.4, -3.0], [4.4, -2.7], [4.4, -2.38], [3.2, -2.55], [2.0, -2.85], [0.8, -3.16], [-0.6, -3.1]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(120)), 0.5, flesh, [cx, 0, -0.35], { bevel: 0.12 })); }
  // Cornea: a clear dome over the front.
  const face = cx - R * Math.cos(open), rim = R * Math.sin(open), bulge = 2.15, mid = face + Math.sqrt(bulge * bulge - rim * rim);
  const span = Math.asin(rim / bulge), dome = arc(bulge - 0.17, bulge + 0.02, Math.PI - span, Math.PI + span);
  as("cornea", plate(dome, 0.16, M.water, [mid, 0, 0], { bevel: 0.02 }));
  // Iris, seen as a cut disc with fibres, and the muscle ring that holds the lens.
  const ix = face + 0.3, irisMat = paint("#498ebc", { roughness: 0.45 });
  for (const s of [1, -1]) {
    as("ciliary", plate(new THREE.Shape(new THREE.SplineCurve([[-0.05, 1.7], [0.35, 1.45], [0.75, 1.5], [1.15, 1.85], [1.4, 2.3], [0.7, 2.25], [0.1, 1.95]].map(([x, y]) => new THREE.Vector2(x, y * s))).getPoints(80)), 0.4, paint("#b8434f", { roughness: 0.55 }), [ix, 0, -0.15], { bevel: 0.05 }));
    for (let k = 0; k < 5; k++) parts.push(tube([[ix + 0.36 + k * 0.07, 1.5 * s, -0.05], [ix + 0.58 + k * 0.07, 1.06 * s, -0.05]], 0.012, paint("#ffffff", { roughness: 0.4 })));
  }
  // The iris at eight widths of the pupil, and the lens at eight thicknesses.
  const iris = states("iris", 8, (k) => {
    const r = 0.34 + 0.1 * k, g = group();
    for (const s of [1, -1]) g.add(plate([[-0.06, r], [0.08, r - 0.02], [0.14, 1.72], [-0.1, 1.74]].map(([x, y]) => [x, y * s]), 0.3, irisMat, [ix, 0, -0.12], { bevel: 0.03 }));
    // The far half of the disc, one smooth surface: seen this flat, single fibres turn into specks.
    const far = mesh(new THREE.RingGeometry(r, 1.72, 128, 1, -Math.PI / 2, Math.PI), paint("#4d86ac", { roughness: 0.6, side: THREE.DoubleSide })); far.rotation.y = Math.PI / 2; far.position.set(ix + 0.02, 0, -0.1); g.add(far);
    return g;
  });
  const crystal = glass("#d6eaf8", { depth: 2.4, body: 0.06, rough: 0.02, ior: 1.32, glow: 0.12, tint: 0.1 });
  const lens = states("lens", 8, (k) => { const o = mesh(new THREE.SphereGeometry(1, 96, 64), crystal); o.scale.set(0.36 + 0.034 * k, 1.17 - 0.012 * k, 0.6); o.position.set(ix + 0.72, 0, 0.05); return o; });
  // The candle.
  const k = -7.2, candle = as("candle"), dress = (...items) => candle.add(...items); dress(lathe([[0, -1.95], [0.62, -1.95], [0.62, -1.88], [0.5, -1.82], [0.36, -1.7], [0.36, -1.66], [0, -1.66]], M.brass, [k, 0, 0]), lathe([[0, -1.7], [0.28, -1.7], [0.28, 0.22], [0.24, 0.3], [0.1, 0.24], [0, 0.22]], M.cream, [k, 0, 0]), tube([[k + 0.27, 0.2, 0.05], [k + 0.29, -0.1, 0.06], [k + 0.29, -0.5, 0.06]], 0.05, M.cream), rod(0.025, 0.26, M.dark, [k, 0.36, 0]));
  dress(lathe([[0, 0], [0.12, 0.06], [0.19, 0.22], [0.17, 0.42], [0.09, 0.68], [0, 0.98]], paint("#ffb03a", { emissive: new THREE.Color("#ff9a1f"), emissiveIntensity: 1.1, roughness: 0.5 }), [k, 0.42, 0]), lathe([[0, 0], [0.07, 0.05], [0.1, 0.16], [0.06, 0.32], [0, 0.48]], paint("#fff3c4", { emissive: new THREE.Color("#fff0b0"), emissiveIntensity: 1.3 }), [k, 0.46, 0.12]));
  // The picture of it at the back of the eye: the same candle, upside down.
  const small = candle.clone(); small.position.x = 7.2; const image = as("image", small); image.rotation.z = Math.PI; image.scale.setScalar(0.6); image.position.set(5.1, 0, -0.1);
  const still = (id) => ({ nodes: named[id], still: true });
  return { root: group(parts), parts: { candle: { nodes: candle }, image: { nodes: image }, iris, lens, retina: still("retina"), nerve: still("nerve"), muscle: still("muscle"), cornea: still("cornea"), ciliary: still("ciliary") }, width: 17.6, ratio: 1.7, centre: [0.35, 0, 0], tilt: [-6, 8, 60], behind: -4.4, points: { lens: [ix + 0.72, 0, 0], retina: [cx + R - 0.27, 0, 0], flame: [k, 1.4, 0], foot: [k, -1.9, 0], cornea: [mid - bulge, 0, 0] } };
}
