import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Kind } from "../system/system.ts";

/* three has no types here, so its objects are plain `Thing`s inside this folder. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Thing = any;
type V = [number, number, number];
export type Look = "steel" | "dark" | "brass" | "copper" | "glass" | "deep" | "liquid" | "blue" | "amber" | "white" | "rubber";

/** Glass that turns clearer face-on and brighter at its edges, without the cost of real refraction. */
export function glass(color: string, opacity: number, edge: number, rough = 0.06): Thing {
  const m = new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity, roughness: rough, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.25, depthWrite: false });
  m.onBeforeCompile = (s: Thing) => { s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", `float rim = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 2.2); float shine = clamp(max(max(totalSpecular.r, totalSpecular.g), totalSpecular.b) + clearcoatSpecularIndirect.g, 0.0, 1.0); diffuseColor.a = clamp(diffuseColor.a + rim * ${edge.toFixed(2)} + shine * 0.35, 0.0, 1.0);\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => `glass${edge}`;
  return m;
}
const metal = (color: string, roughness: number, metalness = 1) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const light = (color: string, power: number) => new THREE.MeshStandardMaterial({ color: "#0c161d", emissive: color, emissiveIntensity: power, roughness: 0.4 });
export const looks = (): Record<Look, Thing> => ({
  steel: metal("#d3dade", 0.19), dark: metal("#3c4852", 0.3, 0.9), brass: metal("#e0b25a", 0.24), copper: metal("#dd8650", 0.26), rubber: metal("#181e23", 0.75, 0.1),
  white: new THREE.MeshPhysicalMaterial({ color: "#f5f8fa", roughness: 0.28, metalness: 0, clearcoat: 0.8 }),
  glass: glass("#b9d6e8", 0.13, 0.55), deep: glass("#2c6f9e", 0.42, 0.45), liquid: glass("#2183c9", 0.62, 0.25),
  blue: light("#4fa6ef", 2.4), amber: light("#ffa63c", 2.6),
});

/** Gathers simple shapes and joins those of one material, so a detailed object still draws in a few calls. */
class Kit {
  readonly group: Thing = new THREE.Group(); private readonly held = new Map<Look, Thing[]>(); readonly look: Record<Look, Thing>;
  constructor(look: Record<Look, Thing>) { this.look = look; }
  add(look: Look, g: Thing, at: V = [0, 0, 0], turn: V = [0, 0, 0], size: V | number = 1): this {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), typeof size === "number" ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size));
    const one = g.index ? g.toNonIndexed() : g.clone(); one.applyMatrix4(m); for (const k of Object.keys(one.attributes)) if (k !== "position" && k !== "normal" && k !== "uv") one.deleteAttribute(k);
    const list = this.held.get(look) ?? []; list.push(one); this.held.set(look, list); return this;
  }
  /** Seals what was gathered. `into` lets a moving piece hang from a larger object. */
  done(into?: Thing): Thing {
    for (const [look, list] of this.held) { const m = new THREE.Mesh(mergeGeometries(list), this.look[look]); const clear = this.look[look].transparent; m.castShadow = !clear; m.receiveShadow = !clear; m.renderOrder = clear ? 2 : 0; this.group.add(m); }
    this.held.clear(); into?.add(this.group); return this.group;
  }
}
const box = (w: number, h: number, d: number, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const rod = (r: number, h: number, r2 = r, sides = 40) => new THREE.CylinderGeometry(r2, r, h, sides);
const ring = (r: number, t: number, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 14, 72, arc);
const ball = (r: number) => new THREE.SphereGeometry(r, 28, 20);
const spun = (...points: [number, number][]) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 56);

export interface Face { title: string; rows: { name: string; value: string }[]; good?: boolean }
export interface Model {
  group: Thing; /** Where a visiting item stops. */ dock: V; height: number;
  /** `busy` runs from 0 (idle or off) to 1 (full). */
  tick(time: number, dt: number, busy: number): void;
  show?(face: Face): void; /** Lights the inputs of a model by how hard each one pushes. */ push?(shares: number[]): void;
}

/** A lit screen whose words can change. */
function screen(w: number, h: number, kind: "phone" | "wide"): { mesh: Thing; show(f: Face): void } {
  const W = kind === "phone" ? 360 : 720, H = Math.round((W * h) / w), c = Object.assign(document.createElement("canvas"), { width: W, height: H }), g = c.getContext("2d")!, map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, toneMapped: false })), k = W / 360, font = (size: number, weight: number) => `${weight} ${size * (kind === "phone" ? 1 : 0.62) * k}px Geist, system-ui, sans-serif`;
  const fit = (s: string, x: number, y: number, most: number) => { let t = s; while (g.measureText(t).width > most && t.length > 3) t = `${t.slice(0, -2).trimEnd()}…`; g.fillText(t, x, y); };
  return { mesh, show(f) {
    const back = g.createLinearGradient(0, 0, W * 0.4, H); back.addColorStop(0, "#fafcfd"); back.addColorStop(1, "#dbe7ee"); g.fillStyle = back; g.fillRect(0, 0, W, H);
    const u = kind === "phone" ? k : k * 0.62, left = 26 * u;
    g.fillStyle = "#14212b"; g.beginPath(); g.roundRect(0, 0, W, 74 * u, 0); g.fill(); g.fillStyle = "#ffffff"; g.font = font(25, 600); fit(f.title, left, 47 * u, W - left * 2);
    f.rows.slice(0, 3).forEach((r, i) => {
      const y = (kind === "phone" ? 100 + i * 118 : 92 + i * 96) * u; if (y + 60 * u > H) return;
      g.fillStyle = "#ffffff"; g.beginPath(); g.roundRect(18 * u, y, W - 36 * u, (kind === "phone" ? 104 : 84) * u, 18 * u); g.fill();
      g.fillStyle = "#465560"; g.font = font(kind === "phone" ? 22 : 24, 500); fit(r.name, left + 8 * u, y + 34 * u, W - left * 2 - 16 * u);
      g.fillStyle = "#14212b"; g.font = font(kind === "phone" ? 32 : 30, 650); fit(r.value, left + 8 * u, y + (kind === "phone" ? 80 : 68) * u, W - left * 2 - 16 * u);
    });
    if (kind === "phone") { const y = H - 118 * u; g.fillStyle = f.good === undefined ? "#14212b" : f.good ? "#178a55" : "#c93650"; g.beginPath(); g.roundRect(18 * u, y, W - 36 * u, 88 * u, 44 * u); g.fill(); g.strokeStyle = "#ffffff"; g.lineWidth = 9 * u; g.lineCap = g.lineJoin = "round"; const x = W / 2, m = y + 44 * u; g.beginPath(); if (f.good === false) { g.moveTo(x - 14 * u, m - 14 * u); g.lineTo(x + 14 * u, m + 14 * u); g.moveTo(x + 14 * u, m - 14 * u); g.lineTo(x - 14 * u, m + 14 * u); } else if (f.good) { g.moveTo(x - 18 * u, m); g.lineTo(x - 5 * u, m + 14 * u); g.lineTo(x + 20 * u, m - 15 * u); } else { g.moveTo(x - 16 * u, m); g.lineTo(x + 16 * u, m); g.moveTo(x + 3 * u, m - 13 * u); g.lineTo(x + 16 * u, m); g.lineTo(x + 3 * u, m + 13 * u); } g.stroke(); }
    map.needsUpdate = true;
  } };
}

type Make = (k: Kit, look: Record<Look, Thing>) => Omit<Model, "group">;
const piece = (look: Record<Look, Thing>, fill: (k: Kit) => void, into: Thing, at: V = [0, 0, 0]): Thing => { const k = new Kit(look); fill(k); const g = k.done(into); g.position.set(...at); return g; };
const still = () => undefined;

const MAKE: Record<Kind, Make> = {
  phone(k) {
    const lean = -0.2, on = new THREE.Group(); k.group.add(on); on.position.set(0, 0.98, 0.02); on.rotation.x = lean;
    const body = new Kit(k.look);
    body.add("steel", box(0.86, 1.68, 0.1, 0.1)).add("rubber", box(0.81, 1.63, 0.104, 0.09)).add("steel", box(0.025, 0.2, 0.05, 0.01), [0.44, 0.35, 0]).add("steel", box(0.025, 0.12, 0.05, 0.01), [-0.44, 0.45, 0]).add("dark", box(0.3, 0.3, 0.05, 0.08), [-0.2, 0.6, -0.065]);
    for (const [x, y] of [[-0.27, 0.67], [-0.13, 0.67], [-0.2, 0.54]] as const) body.add("steel", ring(0.045, 0.012), [x, y, -0.09]).add("glass", ball(0.04), [x, y, -0.085]);
    body.done(on);
    const s = screen(0.76, 1.56, "phone"); s.mesh.position.z = 0.0535; on.add(s.mesh); const cover = new THREE.Mesh(box(0.79, 1.6, 0.012, 0.006), glass("#e2eef5", 0.02, 0.2)); cover.position.z = 0.062; cover.renderOrder = 3; on.add(cover);
    k.add("steel", box(0.62, 0.07, 0.42, 0.035), [0, 0.1, 0]).add("dark", box(0.5, 0.12, 0.07, 0.03), [0, 0.17, 0.13]).add("steel", box(0.12, 0.8, 0.05, 0.02), [0, 0.5, -0.2], [-0.32, 0, 0]);
    return { dock: [0, 1.0, 0.32], height: 1.9, tick: still, show: s.show };
  },
  web(k) {
    k.add("steel", box(1.36, 0.06, 0.9, 0.03), [0, 0.1, 0.12]).add("dark", box(1.16, 0.012, 0.44, 0.005), [0, 0.135, 0.02]).add("steel", box(0.4, 0.008, 0.24, 0.004), [0, 0.135, 0.42]);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 12; c++) k.add("rubber", box(0.075, 0.018, 0.075, 0.008), [-0.515 + c * 0.0937, 0.148, -0.14 + r * 0.1]);
    const lid = new THREE.Group(); k.group.add(lid); lid.position.set(0, 0.13, -0.33); lid.rotation.x = -0.24;
    piece(k.look, (q) => q.add("steel", box(1.36, 0.92, 0.045, 0.03), [0, 0.47, 0]).add("rubber", box(1.31, 0.87, 0.01, 0.005), [0, 0.47, 0.022]), lid);
    const s = screen(1.24, 0.79, "wide"); s.mesh.position.set(0, 0.47, 0.029); lid.add(s.mesh);
    return { dock: [0, 0.75, 0.2], height: 1.15, tick: still, show: s.show };
  },
  desk(k) {
    k.add("steel", box(1.5, 0.05, 0.86, 0.025), [0, 0.42, 0.05]); for (const x of [-0.66, 0.66]) k.add("dark", box(0.05, 0.4, 0.66, 0.02), [x, 0.22, 0.05]);
    k.add("steel", rod(0.17, 0.02), [0.1, 0.455, -0.16]).add("steel", rod(0.03, 0.34), [0.1, 0.62, -0.18]).add("dark", box(1.1, 0.7, 0.05, 0.03), [0.1, 1.06, -0.15]).add("dark", box(0.56, 0.02, 0.17, 0.01), [0.08, 0.455, 0.26]).add("rubber", box(0.52, 0.012, 0.13, 0.005), [0.08, 0.468, 0.26]).add("white", box(0.09, 0.035, 0.13, 0.02), [0.5, 0.462, 0.27]);
    k.add("white", spun([0, 0], [0.06, 0], [0.07, 0.13], [0.062, 0.13], [0.054, 0.02], [0, 0.02]), [-0.58, 0.445, 0.24]).add("white", ring(0.035, 0.009), [-0.655, 0.51, 0.24], [0, 0, 0]);
    k.add("brass", rod(0.09, 0.02), [-0.6, 0.455, -0.2]).add("brass", rod(0.012, 0.5), [-0.6, 0.7, -0.2], [0, 0, -0.16]).add("brass", rod(0.012, 0.32), [-0.46, 1.02, -0.13], [0.5, 0, -1.1]).add("brass", rod(0.1, 0.13, 0.035), [-0.34, 1.06, -0.04], [0.45, 0, -0.35]).add("amber", ball(0.045), [-0.35, 1.01, -0.01]);
    const s = screen(1.02, 0.62, "wide"); s.mesh.position.set(0.1, 1.06, -0.122); k.group.add(s.mesh);
    return { dock: [0.1, 1.0, 0.2], height: 1.42, tick: still, show: s.show };
  },
  person(k) {
    k.add("steel", spun([0, 0], [0.42, 0], [0.47, 0.08], [0.46, 0.3], [0.38, 0.52], [0.2, 0.64], [0.11, 0.7], [0.1, 0.8], [0, 0.8]), [0, 0.06, 0], [0, 0, 0], [1, 1, 0.66]).add("steel", ball(0.25), [0, 1.08, 0], [0, 0, 0], [0.9, 1.12, 0.95]).add("brass", ring(0.13, 0.025), [0, 0.79, 0], [Math.PI / 2, 0, 0], [1, 0.8, 1]);
    for (const [x, s] of [[-0.52, 0.72], [0.52, 0.72]] as const) k.add("glass", spun([0, 0], [0.42, 0], [0.47, 0.08], [0.46, 0.3], [0.38, 0.52], [0.2, 0.64], [0.11, 0.7], [0.1, 0.8], [0, 0.8]), [x, 0.06, -0.26], [0, 0, 0], [s, s, s * 0.66]).add("glass", ball(0.25), [x, 0.06 + 1.02 * s, -0.26], [0, 0, 0], s);
    return { dock: [0, 0.75, 0.42], height: 1.4, tick: still };
  },
  gateway(k, look) {
    for (const x of [-0.6, 0.6]) { k.add("steel", box(0.26, 1.5, 0.42, 0.05), [x, 0.78, 0]).add("dark", box(0.2, 1.3, 0.43, 0.02), [x, 0.78, 0]).add("steel", box(0.34, 0.08, 0.5, 0.03), [x, 0.06, 0]); for (let i = 0; i < 6; i++) k.add("blue", rod(0.018, 0.02), [x - Math.sign(x) * 0.135, 0.32 + i * 0.19, 0], [0, 0, Math.PI / 2]); }
    k.add("steel", box(1.5, 0.2, 0.46, 0.06), [0, 1.6, 0]).add("dark", box(1.1, 0.09, 0.47, 0.02), [0, 1.6, 0]);
    // A lock above the arch.
    k.add("brass", box(0.3, 0.24, 0.12, 0.04), [0, 1.62, 0.23]).add("steel", ring(0.09, 0.022, Math.PI), [0, 1.74, 0.23]).add("dark", rod(0.03, 0.02), [0, 1.635, 0.295], [Math.PI / 2, 0, 0]).add("dark", box(0.02, 0.07, 0.02, 0.005), [0, 1.595, 0.295]);
    const curtain = new THREE.Group(); k.group.add(curtain);
    const beams = Array.from({ length: 6 }, (_, i) => { const m = new THREE.Mesh(rod(0.006, 0.94, 0.006, 8), new THREE.MeshBasicMaterial({ color: "#93c4ea", transparent: true, opacity: 0.7 })); m.rotation.z = Math.PI / 2; m.position.y = 0.32 + i * 0.19; curtain.add(m); return m; });
    const arms = piece(look, (q) => { for (let i = 0; i < 3; i++) q.add("steel", rod(0.022, 0.44), [0, 0.2 * Math.cos((i * Math.PI * 2) / 3), 0.2 * Math.sin((i * Math.PI * 2) / 3)], [(i * Math.PI * 2) / 3, 0, 0]); q.add("brass", ball(0.06)); }, k.group, [-0.42, 0.62, 0.0]);
    return { dock: [0, 0.7, 0.05], height: 1.85, tick(t, dt, busy) { arms.rotation.x += dt * busy * 2.4; beams.forEach((b, i) => { b.material.opacity = busy ? 0.35 + 0.35 * Math.sin(t * 3 + i * 1.1) ** 2 : 0.08; }); } };
  },
  service(k, look) {
    k.add("dark", box(1.04, 0.09, 0.86, 0.03), [0, 0.06, 0]).add("dark", box(1.04, 0.09, 0.86, 0.03), [0, 1.62, 0]); for (const x of [-0.48, 0.48]) for (const z of [-0.39, 0.39]) k.add("steel", box(0.06, 1.5, 0.06, 0.015), [x, 0.84, z]);
    for (let i = 0; i < 5; i++) {
      const y = 0.24 + i * 0.29; k.add("steel", box(0.88, 0.22, 0.74, 0.02), [0, y, 0]).add("dark", box(0.84, 0.18, 0.02, 0.01), [0, y, 0.37]);
      for (let v = 0; v < 9; v++) k.add("rubber", box(0.018, 0.12, 0.012, 0.004), [-0.36 + v * 0.036, y, 0.383]); k.add("steel", rod(0.012, 0.16), [0.38, y, 0.4], [0, 0, 0]); for (let v = 0; v < 3; v++) k.add(v === 2 && i % 2 ? "amber" : "blue", box(0.028, 0.028, 0.012, 0.005), [0.06 + v * 0.05, y + 0.045, 0.383]); k.add("copper", box(0.17, 0.022, 0.012, 0.004), [0.11, y - 0.04, 0.383]);
    }
    k.add("glass", box(1.0, 1.44, 0.03, 0.01), [0, 0.84, 0.45]).add("glass", box(0.02, 1.44, 0.78, 0.01), [-0.52, 0.84, 0]).add("glass", box(0.02, 1.44, 0.78, 0.01), [0.52, 0.84, 0]).add("steel", rod(0.016, 0.3), [-0.42, 0.84, 0.5]);
    const fans = [-0.24, 0.24].map((x) => { k.add("steel", ring(0.17, 0.022), [x, 1.68, 0], [Math.PI / 2, 0, 0]); return piece(look, (q) => { q.add("steel", rod(0.045, 0.04)); for (let i = 0; i < 7; i++) q.add("steel", box(0.13, 0.008, 0.055, 0.003), [0.09 * Math.cos((i * Math.PI * 2) / 7), 0, 0.09 * Math.sin((i * Math.PI * 2) / 7)], [0.5, (-i * Math.PI * 2) / 7, 0]); }, k.group, [x, 1.69, 0]); });
    return { dock: [0, 0.84, 0.62], height: 1.78, tick(_t, dt, busy) { for (const f of fans) f.rotation.y += dt * (busy ? 3 + busy * 14 : 0); } };
  },
  decision(k, look) {
    k.add("steel", spun([0, 0], [0.42, 0], [0.42, 0.05], [0.2, 0.11], [0.09, 0.2], [0.05, 0.32], [0.045, 1.42], [0.075, 1.46], [0.03, 1.54], [0, 1.56])).add("brass", ring(0.09, 0.016), [0, 0.42, 0], [Math.PI / 2, 0, 0]).add("brass", ball(0.06), [0, 1.6, 0]);
    const beam = piece(look, (q) => { q.add("brass", rod(0.028, 1.24, 0.028), [0, 0, 0], [0, 0, Math.PI / 2]).add("brass", rod(0.07, 0.1), [0, 0, 0], [Math.PI / 2, 0, 0]).add("dark", rod(0.03, 0.11), [0, 0, 0], [Math.PI / 2, 0, 0]); for (const x of [-0.62, 0.62]) q.add("brass", ball(0.045), [x, 0, 0]); }, k.group, [0, 1.36, 0.02]);
    const pans = [-0.62, 0.62].map((x) => piece(look, (q) => { q.add(x < 0 ? "steel" : "copper", spun([0, -0.79], [0.16, -0.77], [0.27, -0.7], [0.3, -0.65], [0.285, -0.65], [0.15, -0.745], [0, -0.765])); for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3; q.add("steel", rod(0.006, 0.71, 0.006, 8), [0.145 * Math.cos(a), -0.33, 0.145 * Math.sin(a)], [0.43 * Math.sin(a), 0, -0.43 * Math.cos(a)]); } q.add(x < 0 ? "blue" : "amber", ball(0.08), [0, -0.69, 0]); }, k.group));
    return { dock: [0, 0.95, 0.4], height: 1.68, tick(t, _dt, busy) { const a = Math.sin(t * 1.3) * 0.11 * (busy ? 1 : 0); beam.rotation.z = a; pans.forEach((p, i) => { const s = i ? 1 : -1; p.position.set(s * 0.62 * Math.cos(a), 1.36 + s * 0.62 * Math.sin(a), 0.02); }); } };
  },
  filter(k, look) {
    k.add("steel", spun([0.1, 0.42], [0.12, 0.42], [0.14, 0.62], [0.6, 1.28], [0.62, 1.5], [0.645, 1.5], [0.645, 1.26], [0.17, 0.6], [0.15, 0.36], [0.1, 0.36], [0.1, 0.42])).add("brass", ring(0.632, 0.024), [0, 1.5, 0], [Math.PI / 2, 0, 0]).add("brass", ring(0.155, 0.02), [0, 0.5, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3 + 0.5; k.add("dark", rod(0.03, 1.22), [0.56 * Math.cos(a), 0.64, 0.56 * Math.sin(a)], [0.1 * Math.sin(a), 0, -0.1 * Math.cos(a)]); }
    for (let i = -5; i <= 5; i++) { const w = 2 * Math.sqrt(Math.max(0, 0.58 ** 2 - (i * 0.105) ** 2)); k.add("steel", rod(0.008, w, 0.008, 8), [i * 0.105, 1.36, 0], [Math.PI / 2, 0, 0]).add("steel", rod(0.008, w, 0.008, 8), [0, 1.36, i * 0.105], [0, 0, Math.PI / 2]); }
    k.add("glass", spun([0, 0.05], [0.27, 0.05], [0.29, 0.3], [0.27, 0.3], [0.25, 0.08], [0, 0.08]));
    const grains = new THREE.InstancedMesh(ball(0.036), look.blue, 14); k.group.add(grains); const m = new THREE.Matrix4();
    return { dock: [0, 1.62, 0.1], height: 1.62, tick(t, _dt, busy) { for (let i = 0; i < 14; i++) { const p = (t * (0.25 + busy * 0.4) + i / 14) % 1, top = p < 0.45, a = i * 2.4, r = top ? 0.44 * (1 - p / 0.45) : 0; m.makeTranslation(r * Math.cos(a), top ? 1.52 - p * 0.9 : 1.05 - (p - 0.45) * 1.75, r * Math.sin(a)); if (!busy) m.makeScale(0, 0, 0); grains.setMatrixAt(i, m); } grains.instanceMatrix.needsUpdate = true; } };
  },
  queue(k, look) {
    for (const x of [-0.5, 0.5]) k.add("dark", box(0.1, 0.5, 0.34, 0.03), [x, 0.3, 0]).add("steel", box(0.2, 0.05, 0.5, 0.02), [x, 0.06, 0]);
    k.add("glass", rod(0.32, 1.62), [0, 0.82, 0], [0, 0, Math.PI / 2]); for (const x of [-0.84, -0.42, 0, 0.42, 0.84]) k.add(Math.abs(x) > 0.8 ? "steel" : "brass", ring(0.33, Math.abs(x) > 0.8 ? 0.05 : 0.016), [x, 0.82, 0], [0, Math.PI / 2, 0]); for (let i = 0; i < 8; i++) for (const x of [-0.89, 0.89]) k.add("dark", rod(0.018, 0.02), [x, 0.82 + 0.33 * Math.sin((i * Math.PI) / 4), 0.33 * Math.cos((i * Math.PI) / 4)], [0, 0, Math.PI / 2]);
    k.add("steel", box(1.66, 0.02, 0.05, 0.008), [0, 0.6, -0.08]).add("steel", box(1.66, 0.02, 0.05, 0.008), [0, 0.6, 0.08]);
    const cars = Array.from({ length: 6 }, (_, i) => piece(look, (q) => q.add(i % 3 ? "steel" : "copper", new THREE.CapsuleGeometry(0.1, 0.12, 8, 20), [0, 0, 0], [0, 0, Math.PI / 2]).add(i % 3 ? "blue" : "amber", ring(0.101, 0.012), [0, 0, 0], [0, Math.PI / 2, 0]), k.group));
    return { dock: [0, 1.3, 0.05], height: 1.2, tick(t, _dt, busy) { cars.forEach((c, i) => { const p = ((busy ? t * (0.1 + busy * 0.16) : 0) + i / 6) % 1; c.position.set(-0.78 + p * 1.56, 0.73, 0); }); } };
  },
  memory(k) {
    k.add("dark", box(1.36, 0.12, 0.98, 0.04), [0, 0.08, 0]); for (let i = 0; i < 4; i++) { const z = -0.36 + i * 0.24; k.add("rubber", box(1.2, 0.09, 0.09, 0.02), [0, 0.17, z]).add("deep", box(1.12, 0.62, 0.035, 0.012), [0, 0.54, z]).add("steel", box(0.05, 0.36, 0.1, 0.015), [-0.6, 0.3, z]).add("steel", box(0.05, 0.36, 0.1, 0.015), [0.6, 0.3, z]); for (let c = 0; c < 5; c++) k.add("dark", box(0.16, 0.24, 0.05, 0.012), [-0.42 + c * 0.21, 0.6, z]).add("steel", box(0.1, 0.012, 0.054, 0.004), [-0.42 + c * 0.21, 0.66, z]); for (let c = 0; c < 22; c++) k.add("brass", box(0.03, 0.09, 0.042, 0.006), [-0.5 + c * 0.0476, 0.27, z]); for (let c = 0; c < 3; c++) k.add("blue", box(0.06, 0.025, 0.045, 0.006), [-0.3 + c * 0.3, 0.8, z]); }
    k.add("copper", rod(0.03, 1.0), [-0.63, 0.92, 0], [Math.PI / 2, 0, 0]).add("copper", rod(0.03, 1.0), [0.63, 0.92, 0], [Math.PI / 2, 0, 0]); for (const x of [-0.63, 0.63]) for (const z of [-0.47, 0.47]) k.add("steel", rod(0.022, 0.86), [x, 0.5, z]);
    return { dock: [0, 1.05, 0.2], height: 1.1, tick: still };
  },
  database(k, look) {
    k.add("dark", rod(0.66, 0.12), [0, 0.07, 0]).add("steel", rod(0.05, 1.5), [0, 0.8, 0]).add("steel", rod(0.6, 0.09, 0.56), [0, 1.52, 0]).add("dark", rod(0.2, 0.05), [0, 1.58, 0]).add("brass", ring(0.6, 0.018), [0, 1.485, 0], [Math.PI / 2, 0, 0]);
    k.add("glass", new THREE.CylinderGeometry(0.62, 0.62, 1.38, 56, 1, true), [0, 0.8, 0]); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + 0.78; k.add("steel", rod(0.022, 1.38), [0.6 * Math.cos(a), 0.8, 0.6 * Math.sin(a)]); }
    const disks = Array.from({ length: 5 }, (_, i) => piece(look, (q) => q.add(i === 2 ? "copper" : "steel", spun([0.1, -0.025], [0.5, -0.025], [0.52, 0], [0.5, 0.025], [0.1, 0.025])).add("dark", ring(0.33, 0.006), [0, 0.026, 0], [Math.PI / 2, 0, 0]).add("dark", ring(0.42, 0.006), [0, 0.026, 0], [Math.PI / 2, 0, 0]).add("blue", box(0.1, 0.012, 0.03, 0.004), [0.4, 0.027, 0]), k.group, [0, 0.3 + i * 0.25, 0]));
    const arm = piece(look, (q) => { for (let i = 0; i < 5; i++) q.add("dark", box(0.36, 0.02, 0.045, 0.008), [-0.2, 0.36 + i * 0.25, 0]); q.add("dark", rod(0.03, 1.2), [0, 0.86, 0]); }, k.group, [0.36, 0, 0.36]);
    return { dock: [0, 0.8, 0.78], height: 1.65, tick(t, dt, busy) { disks.forEach((d, i) => { d.rotation.y += dt * (busy ? 1.2 + busy * 4 : 0) * (i % 2 ? 0.8 : 1); }); arm.rotation.y = 0.75 + (busy ? 0.16 * Math.sin(t * 2.2) * Math.sin(t * 0.9) : 0); } };
  },
  storage(k, look) {
    k.add("steel", box(1.56, 0.1, 1.06, 0.04), [0, 0.07, 0]).add("glass", box(1.46, 0.9, 0.96, 0.05), [0, 0.57, 0]); for (const x of [-0.72, 0.72]) for (const z of [-0.47, 0.47]) k.add("steel", box(0.05, 0.94, 0.05, 0.015), [x, 0.57, z]); for (const z of [-0.47, 0.47]) k.add("steel", box(1.46, 0.05, 0.05, 0.015), [0, 1.03, z]); for (const x of [-0.72, 0.72]) k.add("steel", box(0.05, 0.05, 0.96, 0.015), [x, 1.03, 0]);
    k.add("copper", rod(0.05, 0.5), [-0.45, 1.1, 0]).add("copper", ring(0.12, 0.05, Math.PI / 2), [-0.57, 1.35, 0]).add("copper", rod(0.05, 0.12), [-0.63, 1.47, 0], [0, 0, Math.PI / 2]).add("brass", ring(0.06, 0.02), [-0.45, 1.06, 0], [Math.PI / 2, 0, 0]);
    // A sight glass with marks shows how full it is.
    k.add("brass", box(0.03, 0.72, 0.02, 0.006), [0.6, 0.57, 0.5]); for (let i = 0; i < 7; i++) k.add("dark", box(0.07, 0.01, 0.012, 0.003), [0.6, 0.27 + i * 0.1, 0.512]);
    const wave = new THREE.PlaneGeometry(1.4, 0.9, 28, 18); wave.rotateX(-Math.PI / 2); const top = new THREE.Mesh(wave, look.liquid); top.position.y = 0.72; top.renderOrder = 1; k.group.add(top); const body = new THREE.Mesh(box(1.4, 0.58, 0.9, 0.03), look.liquid); body.position.y = 0.42; body.renderOrder = 1; k.group.add(body);
    const rest = wave.attributes.position.array.slice() as Float32Array, sunk = Array.from({ length: 7 }, (_, i) => piece(look, (q) => q.add(i % 2 ? "steel" : "copper", box(0.15, 0.15, 0.15, 0.025)), k.group, [-0.5 + (i % 4) * 0.34, 0.24 + (i % 3) * 0.13, -0.26 + (i % 2) * 0.46]));
    return { dock: [0, 1.0, 0.1], height: 1.5, tick(t, _dt, busy) { const p = wave.attributes.position, a = busy ? 0.018 : 0.003; for (let i = 0; i < p.count; i++) p.array[i * 3 + 1] = a * (Math.sin(t * 1.7 + rest[i * 3]! * 5) + Math.sin(t * 1.2 + rest[i * 3 + 2]! * 6)); p.needsUpdate = true; sunk.forEach((s, i) => { s.rotation.set(Math.sin(t * 0.3 + i) * 0.3, t * 0.12 + i, 0.2); s.position.y = 0.26 + (i % 3) * 0.13 + 0.02 * Math.sin(t * 0.8 + i * 2); }); } };
  },
  model(k) {
    k.add("dark", box(1.6, 0.12, 1.1, 0.05), [0, 0.08, 0]).add("glass", box(1.54, 1.5, 1.02, 0.07), [0, 0.9, 0]); for (const z of [-0.5, 0.5]) k.add("steel", box(1.58, 0.05, 0.05, 0.02), [0, 1.66, z]); for (const x of [-0.76, 0.76]) k.add("steel", box(0.05, 0.05, 1.05, 0.02), [x, 1.66, 0]); for (const x of [-0.75, 0.75]) for (const z of [-0.49, 0.49]) k.add("steel", rod(0.026, 1.52), [x, 0.9, z]);
    const layers = [4, 5, 5, 1], at = (l: number, i: number): V => [-0.54 + l * 0.36, 0.9 + (i - (layers[l]! - 1) / 2) * 0.27, 0.2 * Math.sin(i * 2.1 + l * 1.3) * (l === 3 ? 0 : 1)], up = new THREE.Vector3(0, 1, 0);
    for (let l = 0; l < 3; l++) for (let i = 0; i < layers[l]!; i++) for (let j = 0; j < layers[l + 1]!; j++) { const a = new THREE.Vector3(...at(l, i)), b = new THREE.Vector3(...at(l + 1, j)), d = b.clone().sub(a), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize())); k.add("steel", rod(0.0055, d.length(), 0.0055, 6), a.add(b).multiplyScalar(0.5).toArray(), [e.x, e.y, e.z]); }
    const cells = layers.flatMap((n, l) => Array.from({ length: n }, (_, i) => { const m = new THREE.Mesh(ball(l === 3 ? 0.13 : 0.082), new THREE.MeshPhysicalMaterial({ color: l === 3 ? "#e0b25a" : "#dfe6ea", metalness: 1, roughness: 0.16, emissive: l === 0 ? "#ff9b30" : "#3f93d6", emissiveIntensity: 0 })); m.position.set(...at(l, i)); m.castShadow = true; k.group.add(m); return { m, l, i }; }));
    let pushes: number[] = [];
    return { dock: [0, 0.95, 0.85], height: 1.75, push(p) { pushes = p; }, tick(t, _dt, busy) { for (const { m, l, i } of cells) { const wave = busy ? Math.max(0, Math.sin(t * 3.2 - l * 1.25 + i * 0.35)) ** 3 : 0; m.material.emissiveIntensity = l === 0 && pushes.length && busy ? 0.15 + 1.5 * (pushes[3 - i] ?? 0) + wave * 0.15 : wave * (l === 3 ? 0.9 : 0.8); } } };
  },
  training(k, look) {
    k.add("steel", rod(0.5, 0.08, 0.44), [0, 0.06, 0]).add("dark", rod(0.07, 0.26), [0, 0.2, 0]); const nest = new THREE.Group(); nest.position.y = 0.98; k.group.add(nest);
    k.add("steel", ring(0.72, 0.035), [0, 0.98, 0]).add("brass", rod(0.03, 0.1), [0, 1.72, 0]); for (let i = 0; i < 24; i++) k.add("dark", box(0.012, 0.05, 0.075, 0.003), [0.72 * Math.cos((i * Math.PI) / 12), 0.98 + 0.72 * Math.sin((i * Math.PI) / 12), 0], [0, 0, (i * Math.PI) / 12 + Math.PI / 2]);
    const a = piece(look, (q) => { q.add("brass", ring(0.6, 0.03)).add("brass", rod(0.022, 0.12), [0, 0.65, 0]).add("brass", rod(0.022, 0.12), [0, -0.65, 0]); for (let i = 0; i < 6; i++) q.add("steel", rod(0.035, 0.05), [0.6 * Math.cos((i * Math.PI) / 3), 0.6 * Math.sin((i * Math.PI) / 3), 0], [Math.PI / 2, 0, 0]); }, nest), b = piece(look, (q) => q.add("copper", ring(0.48, 0.028)).add("steel", rod(0.02, 0.12), [0.53, 0, 0], [0, 0, Math.PI / 2]).add("steel", rod(0.02, 0.12), [-0.53, 0, 0], [0, 0, Math.PI / 2]), a), c = piece(look, (q) => q.add("steel", ring(0.36, 0.024)).add("steel", rod(0.016, 0.72), [0, 0, 0]).add("deep", ball(0.24)).add("steel", spun([0, -0.05], [0.29, -0.03], [0.31, 0], [0.29, 0.03], [0, 0.05])).add("amber", ball(0.07), [0, 0.13, 0]), b);
    return { dock: [0, 0.98, 0.85], height: 1.8, tick(t, dt, busy) { const s = busy ? 1 : 0; a.rotation.y += dt * 0.7 * s; b.rotation.x += dt * 1.1 * s; c.rotation.y += dt * 2.6 * s; c.rotation.z = 0.2 * Math.sin(t) * s; } };
  },
  monitor(k, look) {
    k.add("steel", box(0.84, 0.08, 0.56, 0.035), [0, 0.06, 0]).add("dark", rod(0.06, 0.4, 0.045), [0, 0.28, 0]); const head = new THREE.Group(); head.position.set(0, 1.02, 0); head.rotation.x = -0.12; k.group.add(head);
    const c = Object.assign(document.createElement("canvas"), { width: 512, height: 512 }), g = c.getContext("2d")!; g.fillStyle = "#f8fafb"; g.fillRect(0, 0, 512, 512); g.translate(256, 256); g.lineCap = "round";
    const from = Math.PI * 0.75, arc = Math.PI * 1.5; for (const [a, b, col] of [[0, 0.7, "#3f93d6"], [0.7, 0.9, "#f0a02c"], [0.9, 1, "#d43f58"]] as const) { g.strokeStyle = col; g.lineWidth = 20; g.lineCap = "butt"; g.beginPath(); g.arc(0, 0, 192, from + arc * a, from + arc * b); g.stroke(); } g.strokeStyle = "#14212b"; for (let i = 0; i <= 20; i++) { const a = from + (arc * i) / 20, r = i % 5 ? 160 : 146; g.lineWidth = i % 5 ? 4 : 8; g.beginPath(); g.moveTo(r * Math.cos(a), r * Math.sin(a)); g.lineTo(174 * Math.cos(a), 174 * Math.sin(a)); g.stroke(); }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; const face = new THREE.Mesh(new THREE.CircleGeometry(0.56, 56), new THREE.MeshStandardMaterial({ map, roughness: 0.5 })); face.position.z = 0.085; head.add(face);
    piece(look, (q) => { q.add("steel", rod(0.64, 0.16), [0, 0, 0], [Math.PI / 2, 0, 0]).add("brass", ring(0.6, 0.045), [0, 0, 0.09]); for (let i = 0; i < 8; i++) q.add("dark", rod(0.02, 0.02), [0.6 * Math.cos((i * Math.PI) / 4 + 0.39), 0.6 * Math.sin((i * Math.PI) / 4 + 0.39), 0.135], [Math.PI / 2, 0, 0]); q.add("glass", spun([0, 0.07], [0.3, 0.055], [0.5, 0.02], [0.56, 0]), [0, 0, 0.13], [Math.PI / 2, 0, 0]); }, head);
    const needle = piece(look, (q) => q.add("dark", new THREE.ConeGeometry(0.028, 0.46, 12), [0, 0.18, 0]).add("brass", rod(0.05, 0.04), [0, 0, 0], [Math.PI / 2, 0, 0]), head, [0, 0, 0.115]); needle.rotation.z = 2.36; let at = 0;
    return { dock: [0, 0.95, 0.5], height: 1.7, tick(t, dt, busy) { at += ((busy ? 0.32 + busy * 0.4 + 0.03 * Math.sin(t * 2.1) : 0) - at) * Math.min(1, dt * 3); needle.rotation.z = 2.36 - at * 4.71; } };
  },
  message(k, look) {
    k.add("steel", rod(0.44, 0.07, 0.4), [0, 0.06, 0]).add("dark", rod(0.035, 1.6), [-0.42, 0.86, 0]).add("dark", rod(0.035, 0.5), [-0.2, 1.63, 0], [0, 0, Math.PI / 2]).add("dark", ball(0.05), [-0.42, 1.63, 0]).add("dark", box(0.28, 0.06, 0.16, 0.02), [-0.36, 0.11, 0]);
    const bell = piece(look, (q) => q.add("brass", spun([0, 0], [0.07, -0.01], [0.15, -0.08], [0.2, -0.3], [0.25, -0.62], [0.36, -0.8], [0.4, -0.88], [0.36, -0.88], [0.31, -0.8], [0.21, -0.62], [0.16, -0.3], [0.1, -0.1], [0, -0.05])).add("brass", ring(0.06, 0.018), [0, 0.05, 0]).add("copper", ring(0.385, 0.016), [0, -0.86, 0], [Math.PI / 2, 0, 0]).add("copper", ring(0.215, 0.01), [0, -0.38, 0], [Math.PI / 2, 0, 0]).add("dark", rod(0.012, 0.7), [0, -0.5, 0]).add("steel", ball(0.085), [0, -0.9, 0]), k.group, [0.04, 1.54, 0]);
    return { dock: [0.04, 0.95, 0.55], height: 1.72, tick(t, _dt, busy) { bell.rotation.z = busy ? 0.13 * Math.sin(t * 4.2) * (0.55 + 0.45 * Math.sin(t * 0.7)) : 0; } };
  },
  outside(k) {
    for (let i = 0; i < 3; i++) k.add("white", box(1.62 - i * 0.12, 0.08, 1.14 - i * 0.12, 0.015), [0, 0.06 + i * 0.08, 0]); k.add("deep", box(1.06, 0.86, 0.6, 0.02), [0, 0.7, -0.1]).add("dark", box(0.24, 0.5, 0.02, 0.01), [0, 0.51, 0.21]).add("brass", ball(0.018), [0.07, 0.5, 0.23]);
    for (let i = 0; i < 5; i++) { const x = -0.54 + i * 0.27; k.add("steel", rod(0.062, 0.78, 0.052, 20), [x, 0.68, 0.34]).add("white", box(0.16, 0.05, 0.16, 0.012), [x, 0.29, 0.34]).add("white", box(0.16, 0.05, 0.16, 0.012), [x, 1.08, 0.34]); }
    const roof = new THREE.Shape(); roof.moveTo(-0.74, 0); roof.lineTo(0.74, 0); roof.lineTo(0, 0.36); const g = new THREE.ExtrudeGeometry(roof, { depth: 0.98, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }); k.add("white", box(1.44, 0.1, 0.98, 0.015), [0, 1.15, 0.0]).add("steel", g, [0, 1.21, -0.49]).add("brass", rod(0.1, 0.03), [0, 1.34, 0.52], [Math.PI / 2, 0, 0]);
    return { dock: [0, 0.8, 0.72], height: 1.6, tick: still };
  },
};

/** Builds one station's object. Its materials are its own, so it can go dark without the others. */
export function buildModel(kind: Kind, look: Record<Look, Thing>): Model { const k = new Kit(look), m = MAKE[kind](k, look); k.done(); return { group: k.group, ...m }; }
export { ball, box, piece, ring, rod, type V };
