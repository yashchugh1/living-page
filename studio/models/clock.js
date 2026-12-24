// A skeleton pendulum clock from the front: escape wheel, anchor, pendulum and two wheels of the train.
import { M, THREE, box, circle, gear, glassPlate, group, lathe, paint, plate, ring, rod, tube } from "../kit.js";

export default function clock() {
  const parts = [], TAU = Math.PI * 2, E = [0, 1.2], n = 30, r = 1.7, A = [0, 1.2 + r * 1.5];
  const gold = paint("#e8b863", { metalness: 1, roughness: 0.2 }), rose = paint("#dd9a72", { metalness: 1, roughness: 0.24 });
  const spokes = (rim, hub, count, w) => Array.from({ length: count }, (_, i) => { const a = (i / count) * TAU, b = ((i + 1) / count) * TAU, g = w / rim, h = w / hub; return [...circle(rim, 14, 0, 0, a + g, b - g), ...circle(hub, 8, 0, 0, a + h, b - h).reverse()]; });
  const named = {}, as = (id, ...items) => { const g = group(...items); (named[id] ??= []).push(g); parts.push(g); return g; };
  // Case: a tall pane of smoked glass on a walnut foot, with the clockwork on a clear plate in front.
  const arch = [[-4.0, -6.2], [4.0, -6.2], [4.0, 3.2], ...circle(4.0, 40, 0, 0, 0, Math.PI).map(([x, y]) => [x, 3.2 + y * 0.56]), [-4.0, 3.2]];
  parts.push(glassPlate(arch, 0.34, [0, 0, -2.2], { material: M.smoke, bevel: 0.1 }), plate(arch, 0.12, gold, [0, 0, -1.95], { bevel: 0.03, holes: [arch.map(([x, y]) => [x * 0.972, (y + 0.2) * 0.978 - 0.2])] }));
  parts.push(box(9.2, 0.55, 3.2, M.walnut, [0, -6.45, -1.3], 0.1), box(8.5, 0.16, 2.8, gold, [0, -6.12, -1.3], 0.04));
  const frame = [[-2.9, -2.3], [2.9, -2.3], [3.3, 1.0], [2.6, 3.7], [0.95, 4.75], [-0.95, 4.75], [-2.6, 3.7], [-3.3, 1.0]];
  parts.push(glassPlate(frame, 0.24, [0, 0, -1.4], { r: 0.025 }));
  for (const [x, y] of [[-2.55, -1.95], [2.55, -1.95], [-2.95, 1.0], [2.95, 1.0], [-2.2, 3.45], [2.2, 3.45]]) parts.push(rod(0.2, 0.3, M.brass, [x, y, -1.15], "z"), rod(0.12, 0.42, M.polished, [x, y, -1.1], "z"), box(0.2, 0.035, 0.03, M.dark, [x, y, -0.88], 0.01, [0, 0, x + y]));
  // The two wheels that bring the push from the weight, behind and below.
  const W = [-1.05, 0.02 + 1.2 - 1.6], rw = 1.55, G = [1.42, -0.86];
  const third = group(plate(gear(65, rw, 0.12), 0.14, rose, [0, 0, 0], { bevel: 0.015, holes: spokes(1.3, 0.42, 5, 0.07) }), rod(0.3, 0.26, M.steel, [0, 0, 0], "z"), rod(0.11, 0.36, M.polished, [0, 0, 0], "z")); third.position.set(W[0], W[1], -0.92); as("third", third);
  const great = group(plate(gear(40, 0.98, 0.12), 0.14, gold, [0, 0, 0], { bevel: 0.015, holes: spokes(0.78, 0.3, 4, 0.06) }), rod(0.36, 0.5, M.brass, [0, 0, 0.2], "z"), ring(0.36, 0.05, M.steel, [0, 0, 0.45]), rod(0.12, 0.7, M.polished, [0, 0, 0.2], "z")); great.position.set(G[0], G[1], -0.92); as("great", great);
  // The weight on its cord.
  const wx = G[0] + 0.36, wz = -0.66; as("cord", rod(0.03, 1.0, M.ceramic, [wx, G[1] - 0.5, wz])); as("weight", rod(0.34, 1.15, gold, [wx, G[1] - 1.75, wz]), rod(0.36, 0.1, M.steel, [wx, G[1] - 1.18, wz]), rod(0.36, 0.1, M.steel, [wx, G[1] - 2.32, wz]), ring(0.1, 0.03, M.steel, [wx, G[1] - 1.04, wz]));
  // Escape wheel: thirty hooked teeth.
  const teeth = []; for (let i = 0; i < n; i++) { const a = -(i / n) * TAU + Math.PI / 2, p = (q, u) => [q * Math.cos(a - (u * TAU) / n), q * Math.sin(a - (u * TAU) / n)]; teeth.push(p(r, 0.0), p(r * 0.995, -0.06), p(r * 0.93, -0.2), p(r * 0.865, -0.5), p(r * 0.86, -0.7), p(r * 0.9, -0.88)); }
  const wheel = group(plate(teeth, 0.16, gold, [0, 0, 0], { bevel: 0.015, holes: spokes(1.22, 0.4, 6, 0.065) }), ring(1.33, 0.02, M.polished, [0, 0, 0.08]), rod(0.32, 0.3, M.steel, [0, 0, 0], "z"), rod(0.2, 0.4, M.indigo, [0, 0, 0], "z"), rod(0.08, 0.46, M.polished, [0, 0, 0], "z")); wheel.position.set(E[0], E[1], -0.35); as("wheel", wheel);
  // Anchor with two jewelled pallets.
  const reach = 7.5, span = (reach * TAU) / n / 2, px = r * Math.sin(span), py = r * Math.cos(span) + E[1] - A[1];
  const arm = new THREE.Shape(new THREE.SplineCurve([[0, 0.34], [0.75, 0.05], [px + 0.2, py + 0.42], [px + 0.16, py + 0.06], [px - 0.12, py + 0.02], [px - 0.16, py + 0.4], [0.62, -0.42], [0, -0.26], [-0.62, -0.42], [-px + 0.16, py + 0.4], [-px + 0.12, py + 0.02], [-px - 0.16, py + 0.06], [-px - 0.2, py + 0.42], [-0.75, 0.05], [0, 0.34]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(200));
  as("anchor", group(plate(arm, 0.2, paint("#62a3ce", { metalness: 0.7, roughness: 0.25 }), [0, 0, 0], { bevel: 0.03 }), box(0.16, 0.34, 0.24, M.red, [px + 0.02, py + 0.02, 0.02], 0.03, [0, 0, 0.5]), box(0.16, 0.34, 0.24, M.red, [-px - 0.02, py + 0.02, 0.02], 0.03, [0, 0, -0.5]), rod(0.24, 0.3, M.steel, [0, 0, 0], "z"), rod(0.1, 0.42, M.polished, [0, 0, 0], "z"))); named.anchor[0].position.set(A[0], A[1], -0.3);
  // Pendulum, in front: the bob slides along its rod.
  const L = 8.4, z = 0.25;
  as("rod", rod(0.06, L + 0.95, M.polished, [A[0], A[1] - (L + 0.95) / 2 + 0.05, z]), box(0.32, 0.36, 0.2, M.steel, [A[0], A[1] + 0.12, z], 0.05), rod(0.09, 0.3, M.brass, [A[0], A[1] + 0.12, z + 0.02], "z"));
  as("bob", lathe([[0, -0.2], [0.55, -0.17], [0.86, -0.07], [0.9, 0], [0.86, 0.07], [0.55, 0.17], [0, 0.2]], gold, [A[0], A[1] - L, z], [Math.PI / 2, 0, 0]), ring(0.62, 0.025, paint("#a87a34", { metalness: 1, roughness: 0.3 }), [A[0], A[1] - L, z + 0.17]), rod(0.17, 0.44, M.steel, [A[0], A[1] - L, z], "z"), rod(0.16, 0.14, M.steel, [A[0], A[1] - L - 0.98, z], "y", 0.16, 6));
  const spin = (object, count, step) => ({ object, count, step });
  return { root: group(parts), parts: { third: { nodes: named.third, spin: spin(third, 5, 14.4) }, great: { nodes: named.great, spin: spin(great, 4, 22.5) }, cord: { nodes: named.cord }, weight: { nodes: named.weight }, wheel: { nodes: named.wheel, spin: spin(wheel, 4, 15) }, anchor: { nodes: named.anchor }, rod: { nodes: named.rod }, bob: { nodes: named.bob } }, width: 17, ratio: 1.25, centre: [0, -0.68, -0.9], behind: -5.2, points: { pivot: [...A, 0], wheel: [...E, 0], bob: [0, A[1] - L, 0], third: [...W, 0], great: [...G, 0] } };
}
