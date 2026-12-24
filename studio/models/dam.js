// A hydroelectric dam cut open: reservoir, gate, penstock, turbine and the wires that carry the power away.
import { M, THREE, ball, box, circle, glass, glassPlate, group, lathe, paint, plate, random, ring, rod, tube } from "../kit.js";

export default function dam() {
  const parts = [], D = 3.4, z = -D / 2, front = 0.02, rand = random(5), TAU = Math.PI * 2;
  const concrete = paint("#e0e8ec", { roughness: 0.85 }), rock = paint("#c4b8b0", { roughness: 0.95 }), rock2 = paint("#a99c98", { roughness: 0.95 }), grass = paint("#8fbf6d", { roughness: 0.9 }), water = glass("#49a4e1", { depth: 1.5, body: 0.05, rough: 0.04, ior: 1.24, glow: 0.12, tint: 0.2 }), deep = glass("#53aae3", { depth: 2, body: 0.1, rough: 0.05, ior: 1.2, glow: 0.2, tint: 0.2 });
  const named = {}, as = (id, ...items) => { const g = group(...items); (named[id] ??= []).push(g); parts.push(g); return g; };
  const pt = (list) => list.map(([x, y]) => new THREE.Vector2(x, y)), smooth = (list) => new THREE.SplineCurve(pt(list)).getPoints(80).map((p) => [p.x, p.y]);
  // Ground, in two layers, with turf along the right bank.
  parts.push(plate([[-9.6, -5.4], [9.6, -5.4], [9.6, -4.1], [2.2, -4.1], [1.4, -4.4], [-5.2, -4.4], ...smooth([[-5.2, -4.4], [-7.2, -3.9], [-8.6, -2.6], [-9.6, -2.2]]).slice(1)], D, rock, [0, 0, z], { bevel: 0.05 }), plate([[-9.62, -6.1], [9.62, -6.1], [9.62, -5.35], [-9.62, -5.35]], D + 0.02, rock2, [0, 0, z], { bevel: 0.05 }));
  for (let i = 0; i < 46; i++) { const x = -9 + rand() * 18, y = -5.85 + rand() * 1.2; parts.push(ball(0.05 + rand() * 0.11, rand() > 0.5 ? rock2 : paint("#d9cfc8", { roughness: 0.95 }), [x, y, -0.02])); parts.at(-1).scale.z = 0.4; }
  // The reservoir.
  // Pictured at eight heights of the water.
  const heights = 8, lake = Array.from({ length: heights }, (_, k) => {
    const y = 0.25 + (k / (heights - 1)) * 3, x = -3.6 + ((y + 4.34) / 7.64) * 0.35;
    return group(plate([[-9.55, -2.14], ...smooth([[-9.55, -2.14], [-8.6, -2.53], [-7.2, -3.83], [-5.2, -4.34]]), [-3.6, -4.34], [x, y], [-9.6, y]], D - 0.1, water, [0, 0, z], { bevel: 0.03 }), box(x + 9.58, 0.07, D - 0.05, paint("#d6eaf8", { roughness: 0.1 }), [(x - 9.58) / 2, y + 0.02, z], 0.03));
  }), fill = (k) => lake.forEach((o, i) => { o.visible = i === k; }), lakePart = as("lake", lake); fill(heights - 1);
  // Dam wall, in two pieces around the penstock, with a road and railing on top.
  const top = smooth([[-2.0, -1.0], [-1.0, -2.0], [0.6, -2.95], [2.2, -3.2]]);
  as("wall", plate([[-3.6, -1.55], [-3.25, 4.2], [-1.75, 4.2], [-1.75, 2.9], ...smooth([[-1.75, 2.9], [-1.3, 1.0], [0.0, -0.9], [1.9, -2.2]]).slice(1), [1.9, -2.72], ...smooth([[1.9, -2.72], [0.3, -2.32], [-1.3, -1.72], [-3.6, -1.55]]).slice(1, -1)], D, concrete, [0, 0, z], { bevel: 0.04 }));
  parts.push(plate([[-3.72, -4.4], [-3.64, -2.75], ...smooth([[-3.64, -2.75], [-1.6, -2.9], [0.2, -3.52], [1.9, -3.95]]).slice(1), [1.9, -4.4]], D, concrete, [0, 0, z], { bevel: 0.04 }));
  parts.push(tube([[-3.65, -2.15, z], [-1.5, -2.32, z], [0.25, -2.92, z], [2.1, -3.38, z]], 0.62, deep), box(1.9, 0.14, D + 0.1, M.dark, [-2.5, 4.27, z], 0.04));
  for (let i = 0; i < 6; i++) parts.push(rod(0.03, 0.5, M.polished, [-3.35 + i * 0.34, 4.58, 0]), rod(0.03, 0.5, M.polished, [-3.35 + i * 0.34, 4.58, -D + 0.02]));
  parts.push(rod(0.03, 1.8, M.polished, [-2.5, 4.82, 0], "x"), rod(0.03, 1.8, M.polished, [-2.5, 4.62, 0], "x"));
  // The gate, its guide and lifting gear, standing in front of the intake.
  parts.push(box(0.12, 6.6, 0.12, M.iron, [-3.98, 0.55, -0.1], 0.02), box(0.12, 6.6, 0.12, M.iron, [-3.66, 0.55, -0.3], 0.02));
  as("gateway", rod(0.06, 6.3, M.polished, [-3.82, 1.7, -0.1]), box(0.3, 1.45, 0.5, M.red, [-3.82, -2.15, -0.12], 0.05), box(0.36, 0.1, 0.54, M.dark, [-3.82, -1.45, -0.1], 0.02), box(0.36, 0.1, 0.54, M.dark, [-3.82, -2.85, -0.1], 0.02));
  as("hoist", box(0.95, 0.75, 0.9, M.indigo, [-3.78, 4.55, -0.3], 0.1), rod(0.26, 0.14, M.brass, [-3.78, 4.55, 0.2], "z"), rod(0.09, 0.2, M.dark, [-3.78, 4.55, 0.24], "z"));
  // Powerhouse of glass, with the turbine facing us.
  const tx = 3.55, ty = -2.75;
  parts.push(glassPlate([[2.0, -4.1], [6.1, -4.1], [6.1, 0.6], [2.0, 0.6]], D - 0.6, [0, 0, z], { holes: [[[2.22, -3.98], [5.9, -3.98], [5.9, 0.42], [2.22, 0.42]]] }), box(4.5, 0.2, D - 0.3, M.indigo, [4.05, 0.72, z], 0.05), box(3.7, 0.12, D - 0.8, paint("#f0f7fb", { roughness: 0.7 }), [4.06, -1.28, z], 0.02));
  const casing = []; for (let i = 0; i <= 80; i++) { const a = Math.PI * 0.95 + (i / 80) * TAU, q = 1.2 - 0.26 * (i / 80); casing.push([q * Math.cos(-a), q * Math.sin(-a)]); }
  as("casing", plate(casing.reverse(), 0.8, paint("#94b2c6", { metalness: 0.8, roughness: 0.3 }), [tx, ty, -0.75], { bevel: 0.06, holes: [[0, 0, 0.84]] }), plate(circle(0.85), 0.1, paint("#e1f0fa", { roughness: 0.8, emissive: new THREE.Color("#abd0e9"), emissiveIntensity: 0.35 }), [tx, ty, -0.95], { bevel: 0.01 }));
  const blade = pt([[0.2, -0.05], [0.42, 0.12], [0.62, 0.18], [0.79, 0.12], [0.79, 0.05], [0.62, 0.09], [0.44, 0.02], [0.24, -0.14]]), runner = group(ring(0.78, 0.035, M.polished, [0, 0, 0]), rod(0.25, 0.5, M.brass, [0, 0, 0], "z"), rod(0.12, 0.6, M.polished, [0, 0, 0], "z"), Array.from({ length: 9 }, (_, i) => plate(new THREE.Shape(blade), 0.36, M.polished, [0, 0, 0], { bevel: 0.015, turn: [0, 0, (i / 9) * TAU] })));
  runner.position.set(tx, ty, -0.45); as("runner", runner);
  // Draft tube and the river leaving.
  parts.push(plate([[4.6, -3.75], [9.6, -3.75], [9.6, -2.55], [6.2, -2.55], [6.2, -3.2], [4.6, -3.2]], D - 0.2, water, [0, 0, z], { bevel: 0.03 }), box(3.35, 0.06, D - 0.2, paint("#d6eaf8", { roughness: 0.1 }), [7.92, -2.53, z], 0.02), box(5.0, 0.36, D, rock, [7.1, -3.92, z], 0.05));
  // Generator on the floor above, with copper windings, and a belt of light leading out.
  as("generator", rod(0.98, 1.5, paint("#64a9d6", { metalness: 0.5, roughness: 0.3 }), [tx, -0.42, -1.15]), rod(1.02, 0.12, M.steel, [tx, 0.26, -1.15]), rod(1.02, 0.12, M.steel, [tx, -1.12, -1.15]), rod(0.4, 0.2, M.brass, [tx, 0.38, -1.15]), rod(0.14, 0.7, M.polished, [tx, -1.45, -1.05]));
  const coils = as("coils"); coils.position.set(tx, -0.42, -1.15); for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; coils.add(rod(0.06, 1.12, M.copper, [0.99 * Math.cos(a), 0, 0.99 * Math.sin(a)])); }
  as("panel", box(0.75, 1.15, 0.6, M.white, [5.3, -0.62, -0.8], 0.06), box(0.5, 0.32, 0.04, M.indigo, [5.3, -0.36, -0.49], 0.02), ball(0.05, M.green, [5.12, -0.72, -0.48]), ball(0.05, M.red, [5.28, -0.72, -0.48]), tube([[tx + 0.95, -0.2, -0.7], [4.75, -0.1, -0.7], [5.3, -0.02, -0.8]], 0.045, M.copper));
  // The far bank, with pylons, wires and trees.
  const bz = -2.75;
  parts.push(box(3.35, 1.75, 1.25, rock, [7.92, -3.1, bz], 0.06), box(3.4, 0.16, 1.32, grass, [7.92, -2.18, bz], 0.07));
  for (const [x, h] of [[7.2, 4.6], [9.0, 4.2]]) {
    const y0 = -2.15, s = 0.42, parts = { push: (...o) => as("pylons", ...o) }; for (const [a, b] of [[-1, 0], [1, 0], [-1, -0.6], [1, -0.6]]) parts.push(tube([[x + a * s, y0, bz + 0.3 + b], [x + a * 0.1, y0 + h, bz + b * 0.3]], 0.04, M.iron));
    for (let i = 0; i < 6; i++) { const t0 = i / 6, t1 = (i + 1) / 6, w0 = s + (0.1 - s) * t0, w1 = s + (0.1 - s) * t1; parts.push(tube([[x - w0, y0 + h * t0, bz], [x + w1, y0 + h * t1, bz]], 0.024, M.iron), tube([[x + w0, y0 + h * t0, bz], [x - w1, y0 + h * t1, bz]], 0.024, M.iron)); }
    for (const [dy, w] of [[-0.35, 0.75], [-1.0, 0.95]]) { parts.push(box(w * 2, 0.07, 0.07, M.iron, [x, y0 + h + dy, bz], 0.02)); for (const e of [-1, 1]) parts.push(rod(0.05, 0.22, M.ceramic, [x + e * w * 0.92, y0 + h + dy - 0.14, bz])); }
  }
  parts.push(tube([[5.3, 0.02, -0.8], [5.5, 0.8, -1.0], [6.0, 1.7, -2], [6.51, 1.86, bz]], 0.035, M.copper), tube([[6.51, 1.86, bz], [7.4, 1.5, bz], [8.31, 1.46, bz], [9.69, 1.46, bz]], 0.03, M.dark), tube([[6.33, 1.21, bz], [7.2, 0.88, bz], [8.13, 0.81, bz], [9.87, 0.81, bz]], 0.03, M.dark));
  for (const [x, zz, k] of [[8.1, -2.5, 0.85], [6.45, -2.55, 0.8], [9.35, -2.35, 0.7]]) parts.push(rod(0.07 * k, 0.5 * k, M.walnut, [x, -1.95, zz]), lathe([[0, 0], [0.42 * k, 0.02], [0.1 * k, 0.55 * k], [0.32 * k, 0.5 * k], [0.06 * k, 0.98 * k], [0.2 * k, 0.94 * k], [0, 1.45 * k]], M.leaf, [x, -1.78, zz]));
  const still = (id) => ({ nodes: named[id], still: true });
  return { root: group(parts), parts: { lake: { nodes: lakePart, spin: { count: heights, step: 10, whole: true, pose: fill } }, gateway: { nodes: named.gateway }, hoist: { nodes: named.hoist }, runner: { nodes: named.runner, spin: { object: runner, count: 4, step: 10 } }, coils: { nodes: coils, spin: { count: 5, step: 3, whole: true, pose: (k) => { coils.rotation.y = (k * Math.PI) / 60; } } }, wall: still("wall"), generator: still("generator"), pylons: still("pylons"), casing: still("casing"), panel: still("panel") }, width: 21.4, ratio: 1.6, centre: [0, -0.7, -1], tilt: [14, 17, 60], points: { runner: [tx, ty, -0.2], gateTop: [-3.82, -0.62, 0.1], gateBottom: [-3.82, -2.08, 0.1], intake: [-3.65, -2.15, 0], pen1: [-1.5, -2.32, 0], pen2: [0.25, -2.92, 0], pen3: [2.1, -3.38, 0] } };
}
