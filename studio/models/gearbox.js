// A planetary gear set seen from the front: sun, three planets on a carrier, and an outer ring with inner teeth.
import { M, box, circle, gear, glassPlate, group, lathe, paint, plate, ring, rod } from "../kit.js";

export default function gearbox() {
  const T = { sun: 18, planet: 18, ring: 54 }, m = 0.15, rs = (T.sun * m) / 2, rp = (T.planet * m) / 2, rr = (T.ring * m) / 2, h = 0.3, parts = [], named = {}, TAU = Math.PI * 2;
  const satin = paint("#d7dfe4", { metalness: 1, roughness: 0.24 }), blue = paint("#4a9dd5", { metalness: 0.7, roughness: 0.26 });
  const as = (id, ...items) => { const g = group(...items); (named[id] ??= []).push(g); parts.push(g); return g; };
  // Housing: a glass flange with bolts, and the toothed ring inside it.
  const flange = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, w = 0.115; flange.push(...circle(5.02, 8, 0, 0, a + w, a + TAU / 12 - w), ...circle(5.36, 6, 0, 0, a + TAU / 12 - w * 0.75, a + TAU / 12 + w * 0.75)); }
  parts.push(glassPlate(flange, 0.7, [0, 0, -0.25], { material: M.smoke, holes: [circle(4.62, 160)] }));
  const outer = as("ring", plate(circle(4.63, 200), 0.8, paint("#91a0aa", { metalness: 1, roughness: 0.28 }), [0, 0, -0.1], { bevel: 0.05, holes: [gear(T.ring, rr, h, { inner: true })] }), ring(4.5, 0.035, M.polished, [0, 0, 0.3]), Array.from({ length: 18 }, (_, i) => rod(0.055, 0.06, M.brass, [4.42 * Math.cos((i / 18) * TAU), 4.42 * Math.sin((i / 18) * TAU), 0.31], "z")));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, x = 5.05 * Math.cos(a), y = 5.05 * Math.sin(a); parts.push(rod(0.2, 0.06, M.dark, [x, y, 0.13], "z"), rod(0.135, 0.16, M.polished, [x, y, 0.22], "z", 0.135, 6)); }
  // Carrier behind the planets.
  const arm = []; for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + (i / 3) * TAU; arm.push(...circle(1.02, 18, 2 * rs * Math.cos(a), 2 * rs * Math.sin(a), a - 1.25, a + 1.25), ...circle(1.75, 6, 0, 0, a + TAU / 6 - 0.3, a + TAU / 6 + 0.3)); }
  const carrier = as("carrier", plate(arm, 0.24, blue, [0, 0, -0.6], { bevel: 0.05, holes: Array.from({ length: 3 }, (_, i) => { const a = Math.PI / 2 + ((i + 0.5) / 3) * TAU; return [1.42 * Math.cos(a), 1.42 * Math.sin(a), 0.2]; }) }));
  const wheels = [];
  // Planets with lightening holes, bearings and pins.
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i / 3) * TAU, x = (rs + rp) * Math.cos(a), y = (rs + rp) * Math.sin(a), g = group(
      plate(gear(T.planet, rp, h, { phase: 0 }), 0.62, satin, [0, 0, 0], { bevel: 0.035, holes: Array.from({ length: 6 }, (_, k) => [0.8 * Math.cos((k * TAU) / 6 + 0.5), 0.8 * Math.sin((k * TAU) / 6 + 0.5), 0.17]) }),
      ring(1.08, 0.045, M.polished, [0, 0, 0.3]), ring(0.56, 0.05, M.polished, [0, 0, 0.3]), rod(0.5, 0.72, M.brass, [0, 0, 0], "z"), rod(0.36, 0.76, M.dark, [0, 0, 0.01], "z"), rod(0.3, 0.84, M.polished, [0, 0, 0.02], "z"), rod(0.1, 0.87, M.dark, [0, 0, 0.02], "z", 0.1, 6),
      Array.from({ length: 10 }, (_, k) => rod(0.045, 0.75, M.polished, [0.43 * Math.cos((k * TAU) / 10), 0.43 * Math.sin((k * TAU) / 10), 0.02], "z")));
    // Turn each planet so that its teeth sit in the gaps of the sun: contact at angle a on the sun, a + pi on the planet.
    const s = (a * T.sun) / TAU, gap = 0.5 - (s - Math.floor(s)); g.rotation.z = a + Math.PI - ((gap % 1) * TAU) / T.planet; g.position.set(x, y, 0); as(`planet${i + 1}`, g); wheels.push(g);
  }
  // Sun on its splined shaft.
  const sun = as("sun", plate(gear(T.sun, rs, h), 0.7, paint("#e9b765", { metalness: 1, roughness: 0.2 }), [0, 0, 0.02], { bevel: 0.035 }), ring(0.98, 0.045, M.brass, [0, 0, 0.36]),
    plate(gear(12, 0.52, 0.12), 0.95, M.dark, [0, 0, 0.1], { bevel: 0.02 }), rod(0.38, 1.1, M.polished, [0, 0, 0.12], "z"), rod(0.12, 1.12, M.dark, [0, 0, 0.13], "z"), rod(0.1, 0.75, M.red, [0, 0.78, 0.02], "z"));
  const spin = (object, count, step) => ({ object, count, step });
  return { root: group(parts), parts: { ring: { nodes: named.ring, spin: spin(outer, 3, 20 / 3) }, carrier: { nodes: named.carrier, spin: spin(carrier, 10, 12) }, ...Object.fromEntries(wheels.map((g, i) => [`planet${i + 1}`, { nodes: named[`planet${i + 1}`], spin: spin(g, 6, 10) }])), sun: { nodes: named.sun, spin: spin(sun, 24, 15) } }, width: 14.4, ratio: 1.25, points: { sun: [0, 0, 0], p1: [0, 2 * rs, 0], p2: [2 * rs * Math.cos(Math.PI * 7 / 6), 2 * rs * Math.sin(Math.PI * 7 / 6), 0], p3: [2 * rs * Math.cos(Math.PI * 11 / 6), 2 * rs * Math.sin(Math.PI * 11 / 6), 0] } };
}
