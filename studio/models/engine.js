// A four-stroke engine, cut open and seen from the front, with overhead cams, springs, water jacket and flywheel.
import { M, V, THREE, ball, box, circle, gear, glassPlate, group, lathe, mesh, paint, plate, ring, rod, tube } from "../kit.js";

export default function engine({ posed = false } = {}) {
  const angle = (55 * Math.PI) / 180, R = 1.05, L = 3.35, cy = -3.1;             // crank angle past top, throw, rod length, shaft height
  const pin = [R * Math.sin(angle), cy + R * Math.cos(angle)], wrist = [0, pin[1] + Math.sqrt(L * L - pin[0] * pin[0])];
  const bore = 1.5, deck = 2.55;
  const block = paint("#bccad3", { metalness: 0.85, roughness: 0.34 }), water = M.water;
  const inside = M.film;
  const parts = [], named = {};
  // Parts that the page moves or talks about, by name.
  const as = (id, ...items) => { const g = group(...items); (named[id] ??= []).push(g); parts.push(g); return g; };

  // Block: back wall, two cut walls with a water jacket inside each, crankcase.
  const liner = mesh(new THREE.CylinderGeometry(bore, bore, 4.45, 96, 1, true, Math.PI / 2, Math.PI), paint("#ccdce7", { metalness: 0.9, roughness: 0.3, side: THREE.DoubleSide }), [0, 0.22, -0.1]); liner.scale.z = 0.7; as("cylinder", liner);
  for (const s of [-1, 1]) {
    parts.push(glassPlate([[bore, -2.0], [bore + 1.15, -2.0], [bore + 1.15, 2.45], [bore, 2.45]].map(([x, y]) => [x * s, y]), 1.5, [0, 0, -0.35], { material: M.smoke, holes: [[[bore + 0.34, -1.15], [bore + 0.86, -1.15], [bore + 0.86, 2.05], [bore + 0.34, 2.05]].map(([x, y]) => [x * s, y])] }));
    as("jacket", box(0.52, 3.2, 0.9, water, [(bore + 0.6) * s, 0.45, -0.55], 0.02));
    parts.push(box(0.07, 4.45, 0.12, M.polished, [(bore + 0.02) * s, 0.22, 0.38], 0.02));
    for (let i = 0; i < 8; i++) parts.push(box(0.62, 0.1, 1.4, block, [(bore + 1.48) * s, -1.6 + i * 0.52, -0.35], 0.05));
  }
  const caseOut = [[-2.65, -2.0], [2.65, -2.0], [3.05, -2.7], [3.05, -4.6], [2.3, -5.25], [-2.3, -5.25], [-3.05, -4.6], [-3.05, -2.7]];
  const caseIn = [[-1.55, -2.3], [1.55, -2.3], [2.66, -2.86], [2.66, -4.45], [2.12, -4.9], [-2.12, -4.9], [-2.66, -4.45], [-2.66, -2.86]];
  parts.push(glassPlate(caseOut, 1.5, [0, 0, -0.35], { material: M.smoke, holes: [caseIn] }), plate(caseIn, 0.06, inside, [0, 0, -1.05], { bevel: 0.01 }));
  as("oil", box(4.2, 0.34, 0.85, M.oil, [0, -4.78, -0.6], 0.02)); parts.push(rod(0.17, 0.2, M.dark, [0, -5.32, -0.3]));

  // Head, with ports, valves, springs, cams and plug.
  const head = [[-2.7, 2.55], [2.7, 2.55], [2.7, 4.35], [-2.7, 4.35]];
  const port = (s) => [[0.34, 2.5], [1.3, 2.5], [1.22, 2.9], [1.55, 3.22], [2.9, 3.3], [2.9, 4.0], [1.35, 3.95], [0.72, 3.6], [0.44, 2.95]].map(([x, y]) => [x * s, y]);
  parts.push(glassPlate(head, 1.5, [0, 0, -0.35], { material: M.smoke, holes: [port(-1).map(([x, y]) => [Math.max(-2.66, x), Math.max(2.59, y)]), port(1).map(([x, y]) => [Math.min(2.66, x), Math.max(2.59, y)])] }));
  for (const s of [-1, 1]) {
    const x = 0.82 * s, end = s < 0 ? "In" : "Ex";
    const coil = Array.from({ length: 90 }, (_, i) => { const a = (i / 89) * Math.PI * 2 * 5.5; return [x + 0.27 * Math.cos(a), 4.44 + (i / 89) * 0.84, 0.05 + 0.27 * Math.sin(a)]; });
    parts.push(rod(0.36, 0.07, M.dark, [x, 4.39, 0.05]), rod(0.15, 0.62, M.brass, [x, 4.02, 0.05]));
    as(`valve${end}`, rod(0.055, 3.0, M.polished, [x, 4.0, 0.05]), lathe([[0, 0], [0.52, 0], [0.54, 0.07], [0.2, 0.2], [0.07, 0.42], [0.055, 0.5]], M.polished, [x, 2.52, 0.05]), rod(0.36, 0.09, M.dark, [x, 5.33, 0.05]), rod(0.3, 0.16, M.polished, [x, 5.46, 0.05]));
    as(`spring${end}`, tube(coil, 0.043, M.steel));
    // The nose of the cam points up in the model; the page turns it.
    const lobe = new THREE.Shape(); lobe.absarc(0, 0, 0.4, Math.PI * 0.82, Math.PI * 2.18, false); lobe.absarc(0, 0.5, 0.17, Math.PI * 0.12, Math.PI * 0.88, false);
    const cam = as(`cam${end}`, plate(lobe, 0.5, M.steel, [0, 0, 0], { bevel: 0.035 }), rod(0.19, 0.8, M.polished, [0, 0, 0.05], "z"), rod(0.05, 0.56, M.dark, [0, 0.48, 0.0], "z"));
    cam.position.set(x, 5.96, 0.05);
  }
  as("plug", rod(0.16, 0.95, M.steel, [0, 2.95, 0.05]), rod(0.24, 0.34, M.brass, [0, 3.52, 0.05], "y", 0.24, 6), lathe([[0.17, 0], [0.17, 0.2], [0.13, 0.26], [0.16, 0.32], [0.12, 0.4], [0.15, 0.46], [0.11, 0.54], [0.12, 0.9], [0.06, 0.94]], M.ceramic, [0, 3.7, 0.05]), rod(0.07, 0.2, M.steel, [0, 4.7, 0.05]), rod(0.035, 0.16, M.dark, [0, 2.42, 0.05]), tube([[0.12, 2.5, 0.05], [0.14, 2.36, 0.05], [0.0, 2.3, 0.05]], 0.03, M.dark));

  // Cam cover, manifolds and the bolts that hold the head down.
  parts.push(glassPlate([[-1.75, 4.4], [1.75, 4.4], [1.75, 6.42], [1.35, 6.86], [-1.35, 6.86], [-1.75, 6.42]], 1.5, [0, 0, -0.35], { holes: [[[-1.6, 4.52], [1.6, 4.52], [1.6, 6.34], [1.28, 6.72], [-1.28, 6.72], [-1.6, 6.34]]] }));
  parts.push(tube([[-2.7, 3.66, -0.35], [-3.3, 3.66, -0.35], [-3.9, 3.95, -0.35], [-4.15, 4.7, -0.35]], 0.36, M.steel), rod(0.46, 0.14, M.steel, [-2.8, 3.66, -0.35], "x"), rod(0.44, 0.12, M.dark, [-4.17, 4.75, -0.35]));
  parts.push(tube([[2.7, 3.66, -0.35], [3.3, 3.66, -0.35], [3.9, 3.4, -0.35], [4.15, 2.6, -0.35]], 0.36, M.copper), rod(0.46, 0.14, M.steel, [2.8, 3.66, -0.35], "x"), rod(0.44, 0.12, M.dark, [4.17, 2.55, -0.35]));
  for (const x of [-2.35, 2.35]) parts.push(rod(0.13, 0.2, M.steel, [x, 4.45, 0.0], "y", 0.13, 6), rod(0.2, 0.05, M.dark, [x, 4.37, 0.0]));

  // Piston, rod and crank, front to back so that nothing hides a joint.
  const p = wrist, alloy = paint("#dbe2e7", { metalness: 1, roughness: 0.24 });
  as("piston", group(
    lathe([[0, 0.98], [1.2, 0.98], [1.4, 0.93], [1.46, 0.86], [1.46, 0.8], [1.38, 0.8], [1.38, 0.68], [1.46, 0.68], [1.46, 0.58], [1.38, 0.58], [1.38, 0.46], [1.46, 0.46], [1.46, 0.36], [1.38, 0.36], [1.38, 0.22], [1.46, 0.22], [1.46, -0.62], [1.42, -0.7], [1.2, -0.7]], alloy),
    ring(1.4, 0.062, M.dark, [0, 0.74, 0], [Math.PI / 2, 0, 0]), ring(1.4, 0.062, M.dark, [0, 0.52, 0], [Math.PI / 2, 0, 0]), ring(1.4, 0.07, M.brass, [0, 0.29, 0], [Math.PI / 2, 0, 0]),
    rod(0.5, 0.2, M.iron, [0, 0, 1.36], "z"), rod(0.36, 0.24, M.dark, [0, 0, 1.38], "z")));
  named.piston[0].position.set(0, p[1], -0.35); named.piston[0].scale.z = 0.62;
  const a = Math.atan2(pin[0] - p[0], p[1] - pin[1]), beam = new THREE.Shape([[-0.2, -0.3], [0.2, -0.3], [0.3, -L + 0.5], [-0.3, -L + 0.5]].map(([x, y]) => new THREE.Vector2(x, y)));
  const arm = group(plate(beam, 0.26, M.steel, [0, 0, 0], { bevel: 0.05, holes: [[[-0.075, -0.62], [0.075, -0.62], [0.13, -L + 0.95], [-0.13, -L + 0.95]]] }), plate([[-0.12, -0.5], [0.12, -0.5], [0.17, -L + 0.7], [-0.17, -L + 0.7]], 0.12, M.iron, [0, 0, -0.03], { bevel: 0.01 }),
    plate(circle(0.42), 0.34, M.steel, [0, 0, 0], { bevel: 0.05 }), rod(0.24, 0.42, M.brass, [0, 0, 0], "z"), rod(0.17, 0.5, M.polished, [0, 0, 0], "z"),
    plate(circle(0.58), 0.34, M.steel, [0, -L, 0], { bevel: 0.05 }), rod(0.39, 0.42, M.copper, [0, -L, 0], "z"), rod(0.31, 0.5, M.polished, [0, -L, 0], "z"), box(0.2, 0.34, 0.3, M.dark, [-0.62, -L, 0], 0.05), box(0.2, 0.34, 0.3, M.dark, [0.62, -L, 0], 0.05));
  arm.position.set(p[0], p[1], 0.78); arm.rotation.z = a; as("rod", arm);
  const web = new THREE.Shape(); web.absarc(0, R, 0.52, 0.1, Math.PI - 0.1, false); web.lineTo(-0.6, 0.1); web.absarc(0, 0, 1.42, Math.PI * 1.06, Math.PI * 1.94, false); web.lineTo(0.6, 0.1);
  const crank = group(plate(web, 0.4, M.iron, [0, 0, 0], { bevel: 0.06 }), rod(0.46, 0.5, M.dark, [0, 0, 0.02], "z"), rod(0.36, 0.62, M.polished, [0, 0, 0.02], "z"), rod(0.09, 0.66, M.dark, [0, 0, 0.02], "z"));
  crank.position.set(0, cy, 0.18); crank.rotation.z = posed ? -angle : 0; as("crank", crank);

  if (!posed) for (const end of ["In", "Ex"]) named[`cam${end}`][0].rotation.z = 0;
  const all = group(parts), turns = (object) => ({ object, count: 24, step: 15 }), still = (id) => ({ nodes: named[id], still: true });
  return { root: all, parts: {
    valveIn: { nodes: named.valveIn }, valveEx: { nodes: named.valveEx }, springIn: { nodes: named.springIn }, springEx: { nodes: named.springEx },
    camIn: { nodes: named.camIn, spin: turns(named.camIn[0]) }, camEx: { nodes: named.camEx, spin: turns(named.camEx[0]) }, piston: { nodes: named.piston }, crank: { nodes: named.crank, spin: turns(crank) }, rod: { nodes: named.rod },
    cylinder: still("cylinder"), jacket: still("jacket"), oil: still("oil"), plug: still("plug") }, width: 16.4, ratio: 1.25, centre: [0, 0.74, 0], points: { shaft: [0, cy, 0], pin: [...pin, 0], wrist: [...wrist, 0], inlet: [-0.82, 2.52, 0], exhaust: [0.82, 2.52, 0], camIn: [-0.82, 5.96, 0], camEx: [0.82, 5.96, 0], plugTip: [0, 2.3, 0], deck: [0, deck, 0] } };
}
