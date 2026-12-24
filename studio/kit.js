// Shared look for every picture: one set of materials, one light, one way of taking the shot.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { WebGLPathTracer, ProceduralEquirectTexture } from "three-gpu-pathtracer";

export { THREE, mergeGeometries };
export const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const mat = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, metalness: 0, ...o });
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
/** Coloured glass. `depth` is how far light goes before it takes on the colour, `body` how milky it is, `glow` how much light it holds inside. */
export const glass = (color, { depth = 0.9, body = 0.06, rough = 0.06, ior = 1.3, glow = 0.1, tint = 0.12 } = {}) => mat(mix("#ffffff", color, tint), { transmission: 1 - body, roughness: rough, ior, thickness: 1, attenuationColor: new THREE.Color(color), attenuationDistance: depth, emissive: new THREE.Color(color), emissiveIntensity: glow });

// Working parts are metal; housings, walls and tanks are real, thick glass.
export const M = {
  steel: mat("#cbd2d7", { metalness: 1, roughness: 0.28 }),
  polished: mat("#e4e9ed", { metalness: 1, roughness: 0.14 }),
  dark: mat("#42525d", { metalness: 1, roughness: 0.38 }),
  iron: mat("#909da5", { metalness: 0.9, roughness: 0.45 }),
  brass: mat("#e2b566", { metalness: 1, roughness: 0.25 }),
  copper: mat("#e08a5f", { metalness: 1, roughness: 0.26 }),
  ceramic: mat("#f6f4ee", { roughness: 0.22 }),
  white: mat("#f4f7f9", { roughness: 0.55 }),
  cream: mat("#efe3d2", { roughness: 0.8 }),
  wood: mat("#d9b48a", { roughness: 0.65 }),
  walnut: mat("#a9774f", { roughness: 0.6 }),
  indigo: mat("#5699c5", { roughness: 0.38 }),
  blue: mat("#9dc9e7", { roughness: 0.45 }),
  sky: mat("#d5e8f5", { roughness: 0.5 }),
  green: mat("#6fa75a", { roughness: 0.8 }),
  leaf: mat("#4f8d49", { roughness: 0.75 }),
  concrete: mat("#d0d8dc", { roughness: 0.9 }),
  rubber: mat("#364046", { roughness: 0.7 }),
  red: mat("#e0584f", { roughness: 0.4 }),
  smoke: glass("#789db5", { depth: 1.7, body: 0, rough: 0.03, ior: 1.3, glow: 0, tint: 0.1 }),
  glass: glass("#b5daf3", { depth: 3, body: 0, rough: 0, ior: 1.2, glow: 0.04, tint: 0.04 }),
  clear: glass("#eaf4fb", { depth: 8, body: 0, rough: 0.02, ior: 1.28, glow: 0, tint: 0 }),
  water: glass("#3299de", { depth: 0.8, body: 0.04, rough: 0.04, ior: 1.3, glow: 0.16 }),
  oil: glass("#ffa21a", { depth: 0.7, body: 0.6, rough: 0.05, ior: 1.3, glow: 0.18, tint: 0.7 }),
  // For surfaces with no thickness of their own.
  film: mat("#ebf5fc", { transmission: 0.96, roughness: 0.12, ior: 1.3, thickness: 0, side: THREE.DoubleSide }),
};
export const paint = mat;

export const mesh = (geometry, material, at = [0, 0, 0], turn = [0, 0, 0]) => { const m = new THREE.Mesh(geometry, material); m.position.set(...at); m.rotation.set(...turn); return m; };
export const group = (...items) => { const g = new THREE.Group(); g.add(...items.flat().filter(Boolean)); return g; };
export const box = (w, h, d, material, at, r = 0.04, turn) => mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), material, at, turn);
/** A cylinder along x, y or z. */
export const rod = (r, length, material, at, axis = "y", r2 = r, sides = 96) => mesh(new THREE.CylinderGeometry(r2, r, length, sides), material, at, axis === "x" ? [0, 0, Math.PI / 2] : axis === "z" ? [Math.PI / 2, 0, 0] : [0, 0, 0]);
export const ball = (r, material, at) => mesh(new THREE.SphereGeometry(r, 64, 48), material, at);
export const ring = (r, thick, material, at, turn) => mesh(new THREE.TorusGeometry(r, thick, 32, 128), material, at, turn);
export const tube = (points, r, material, closed = false, tension = 0.5) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p)), closed, "catmullrom", tension), 240, r, 24, closed), material);
/** A flat shape given depth, with softened edges. `holes` are lists of points or [x, y, r] circles. */
export const plate = (points, depth, material, at = [0, 0, 0], { bevel: edge = 0.03, holes = [], turn } = {}) => {
  const bevel = Math.min(edge * 1.9, depth * 0.45);
  const shape = points instanceof THREE.Shape ? points : new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) { const p = new THREE.Path(); if (typeof h[0] === "number") p.absarc(h[0], h[1], h[2], 0, Math.PI * 2, true); else p.setFromPoints(h.map(([x, y]) => new THREE.Vector2(x, y))); shape.holes.push(p); }
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 6, curveSegments: 64 });
  g.translate(0, 0, -(depth - 2 * bevel) / 2);
  return mesh(g, material, at, turn);
};
/** A thick pane of clear glass with rounded edges. */
export const glassPlate = (points, depth, at = [0, 0, 0], { holes = [], turn, material = M.glass, bevel = 0.07 } = {}) => plate(points, depth, material, at, { bevel, holes, turn });
/** A pane standing on y = at[1], for walls and tanks. */
export const glassBox = (w, h, d, at, material = M.glass) => { const b = box(w, h, d, material, [at[0], at[1] + h / 2, at[2]], Math.min(0.05, d * 0.45)); return b; };
/** A turned shape: the outline as [radius, height] pairs. */
export const lathe = (points, material, at, turn, sides = 128) => mesh(new THREE.LatheGeometry((points[0][1] > points.at(-1)[1] ? [...points].reverse() : points).map(([x, y]) => new THREE.Vector2(x, y)), sides), material, at, turn);
export const circle = (r, n = 96, cx = 0, cy = 0, from = 0, to = Math.PI * 2) => Array.from({ length: n }, (_, i) => { const a = from + ((to - from) * i) / (to - from >= 6.28 ? n : n - 1); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
/** Gear teeth with sloped sides. `inner` cuts them into a ring. */
export const gear = (teeth, r, height, { phase = 0, inner = false } = {}) => {
  const pts = [], pitch = (Math.PI * 2) / teeth, lo = r - height * 0.55, hi = r + height * 0.45;
  for (let i = 0; i < teeth; i++) {
    const a = phase + i * pitch, [b, t] = inner ? [hi, lo] : [lo, hi];
    for (const [u, q] of [[-0.31, b], [-0.25, b * 0.8 + t * 0.2], [-0.135, t], [0, t], [0.135, t], [0.25, b * 0.8 + t * 0.2], [0.31, b], [0.5, b]]) pts.push([q * Math.cos(a + u * pitch), q * Math.sin(a + u * pitch)]);
  }
  return pts;
};
/** Repeatable random numbers, so that a picture comes out the same every time. */
export const random = (seed = 7) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// A connection that sat idle through a long trace may have been closed, so try again.
const post = async (path, body) => { for (let i = 0; ; i++) try { return await fetch(path, { method: "POST", body }); } catch (e) { if (i === 5) throw e; await new Promise((ok) => setTimeout(ok, 200)); } };

/** Soft clouds of colour, for the glass to bend and blur. */
function wash(w = 512, h = 512) {
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h }), g = c.getContext("2d"), base = g.createLinearGradient(0, 0, w, h);
  base.addColorStop(0, "#e9f2f6"); base.addColorStop(0.5, "#b9d3e1"); base.addColorStop(1, "#7fa9c2"); g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (const [x, y, r, color] of [[0.14, 0.1, 0.5, "#ffffff"], [0.92, 0.12, 0.5, "#a6dcf3"], [0.88, 0.95, 0.5, "#3f7c9f"], [0.06, 0.96, 0.46, "#f7d9b8"], [0.5, 0.46, 0.42, "#e4eff5"]]) { const q = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * w); q.addColorStop(0, color + "e6"); q.addColorStop(1, color + "00"); g.fillStyle = q; g.fillRect(0, 0, w, h); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Takes the grain out: each pixel is averaged with the pixels near it whose surroundings look the same. */
function clean(raw, w, h, strength) {
  const n = w * h, p = new Float32Array(n * 3), out = new Float32Array(raw.length), near = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  // Work on square roots, where the grain is even, and pull down lone bright specks first.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) {
    let q = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) near[q++] = raw[(Math.min(h - 1, Math.max(0, y + j)) * w + Math.min(w - 1, Math.max(0, x + i))) * 4 + k];
    const v = near[4]; near.sort((a, b) => a - b); p[(y * w + x) * 3 + k] = Math.sqrt(Math.max(0, Math.min(v, near[6] * 1.08 + 0.01)));
  }
  const R = 3, sum = new Float32Array(n * 3), weight = new Float32Array(n), d = new Float32Array(n), t = new Float32Array(n), cut = 1 / (strength * strength);
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    d.fill(9); for (let y = Math.max(0, -dy); y < Math.min(h, h - dy); y++) for (let x = Math.max(0, -dx); x < Math.min(w, w - dx); x++) { const a = (y * w + x) * 3, b = ((y + dy) * w + x + dx) * 3, r = p[a] - p[b], g = p[a + 1] - p[b + 1], l = p[a + 2] - p[b + 2]; d[a / 3] = r * r + g * g + l * l; }
    // Compare 5 by 5 patches, as two passes.
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let i = -2; i <= 2; i++) v += d[y * w + Math.min(w - 1, Math.max(0, x + i))]; t[y * w + x] = v; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * w + x; if (d[o] === 9) continue; let v = 0; for (let j = -2; j <= 2; j++) v += t[Math.min(h - 1, Math.max(0, y + j)) * w + x]; const e = Math.exp(-(v / 75) * cut); if (e < 0.002) continue; const b = ((y + dy) * w + x + dx) * 3; sum[o * 3] += e * p[b]; sum[o * 3 + 1] += e * p[b + 1]; sum[o * 3 + 2] += e * p[b + 2]; weight[o] += e; }
  }
  for (let o = 0; o < n; o++) { for (let k = 0; k < 3; k++) out[o * 4 + k] = (sum[o * 3 + k] / weight[o]) ** 2; out[o * 4 + 3] = 1; }
  return out;
}

/** Builds the scene, traces it and sends the picture back. */
export async function shoot(make, samples, scale, layers = false, looksOnly = false) {
  try {
    const made = make(), { root, view = "front", width = 12, ratio = 4 / 3, centre = [0, 0, 0], pixels = 1280, exposure = 0.95, light = 1, points = {}, tilt = [15, 13, 60], slab = true, behind = -3.2 } = made;
    const w = Math.round(pixels * scale), h = Math.round(w / ratio), scene = new THREE.Scene(), high = width / ratio;
    scene.add(root);
    const sky = new ProceduralEquirectTexture(512, 256), soft = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    // A photographer's studio: bright ceiling, a tall window at each side to draw bright rims on the glass, a violet floor.
    sky.generationCallback = (polar, uv, xy, color) => {
      const d = V(0, 0, 0).setFromSpherical(polar), up = d.y, side = Math.atan2(d.x, d.z);
      const top = 0.22 + 1.1 * soft(up, -0.2, 0.95) + 0.55 * (1 - soft(Math.abs(side), 0.35, 0.8)) * soft(up, -0.5, 0.15) * (1 - soft(up, 0.35, 0.8)), a = 6 * soft(up, -0.6, -0.2) * (1 - soft(up, 0.6, 0.9)) * soft(side, -1.35, -1.2) * (1 - soft(side, -0.95, -0.8)), b = 5 * soft(up, -0.55, -0.2) * (1 - soft(up, 0.5, 0.85)) * soft(side, 1.0, 1.08) * (1 - soft(side, 1.24, 1.32)), low = 1 - soft(up, -0.7, 0);
      color.setRGB(top * (0.93 - 0.1 * low) + a + b * 0.85, top * (0.96 - 0.16 * low) + a + b * 0.95, top * 1.12 + a + b * 1.15);
    };
    sky.update();
    // The renderer measures the turn from +x, so turn the front of the studio round to face the camera.
    scene.environment = sky; scene.background = new THREE.Color("#fcfdfe"); scene.environmentIntensity = 0.85 * light; scene.environmentRotation.set(0, -Math.PI / 2, 0);
    const lamps = [], lamp = (color, power, wide, tall, at) => { const l = new THREE.RectAreaLight(color, power, wide, tall); l.position.set(...at); l.lookAt(...centre); scene.add(l); lamps.push(l); };
    if (view === "front") { lamp("#fffaf4", 5 * light, 8, 8, [centre[0] - 11, centre[1] + 13, 15]); lamp("#d6eaf8", 4 * light, 2, 14, [centre[0] + 15, centre[1] + 1, 9]); }
    else { lamp("#fffaf2", 5 * light, 11, 11, [centre[0] - 12, 24, centre[2] + 7]); lamp("#d6eaf8", 2 * light, 5, 14, [centre[0] + 18, 9, centre[2] + 4]); }

    const camera = new THREE.OrthographicCamera(-width / 2, width / 2, high / 2, -high / 2, 0.1, 400), from = view === "front" ? tilt : view === "iso" ? [60, 56, 60] : view;
    camera.position.set(centre[0] + from[0], centre[1] + from[1], centre[2] + from[2]); camera.lookAt(...centre); camera.updateMatrixWorld();
    const facing = (item, away) => { item.quaternion.copy(camera.quaternion); item.position.copy(V(0, 0, away).applyQuaternion(camera.quaternion)).add(V(...centre)); scene.add(item); return item; };
    const wall = facing(mesh(new THREE.PlaneGeometry(width * 1.3, high * 1.3), mat("#000000", { emissive: new THREE.Color("#ffffff"), emissiveMap: wash(), emissiveIntensity: 1.12, specularIntensity: 0, side: THREE.DoubleSide })), view === "front" ? behind - 4 : -30);
    // A sheet of frosted glass behind everything.
    const sheet = slab && facing(box(width * 0.93, high * 0.91, 0.5, glass("#ffffff", { depth: 9, body: 0.06, rough: 0.42, ior: 1.22, tint: 0, glow: 0.09 }), [0, 0, 0], 0.24), view === "front" ? behind : -24);

    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1); renderer.toneMapping = THREE.NoToneMapping; document.body.append(renderer.domElement);
    renderer.domElement.addEventListener("webglcontextlost", () => { void post("/failed", "the graphics chip dropped the job; run one at a time"); });
    const tracer = new WebGLPathTracer(renderer);
    tracer.bounces = 14; tracer.transmissiveBounces = 40; tracer.filterGlossyFactor = 0.5; tracer.renderToCanvas = false; tracer.rasterizeScene = false; tracer.minSamples = 0; tracer.renderDelay = 0; tracer.fadeDuration = 0;
    { const m = tracer._pathTracer.material;
      // Thick glass: the renderer squares a negative number with pow(), which is invalid on Apple graphics and loses the light.
      m.fragmentShader = m.fragmentShader.replace("return pow( ( 1.0 - eta ) / ( 1.0 + eta ), 2.0 );", "float r0 = ( 1.0 - eta ) / ( 1.0 + eta ); return r0 * r0;")
      // Where two solids overlap the renderer loses track of how far light went, so cap it.
        .replace("transmissionAttenuation( surfaceHit.dist, surf", "transmissionAttenuation( min( surfaceHit.dist, 1.1 ), surf"); m.needsUpdate = true; }

    /** Traces the picture, or one box of it, and returns linear light with the first row at the top. */
    const trace = async (box, n, what) => {
      camera.setViewOffset(w, h, box.x, box.y, box.w, box.h); camera.updateProjectionMatrix(); renderer.setSize(box.w, box.h);
      const tiles = Math.max(1, Math.ceil(Math.sqrt(box.w * box.h) / 200)); tracer.tiles.set(tiles, tiles);
      scene.updateMatrixWorld(true); tracer.setScene(scene, camera); tracer.reset();
      const begun = performance.now(); let told = begun;
      // Small pieces, each finished before the next, so that the graphics chip stays free for the rest of the computer.
      while (tracer.samples < n) { if (performance.now() - told > 30_000) { told = performance.now(); await post("/log", `${what}: ${Math.floor(tracer.samples)} of ${n}`); } tracer.renderSample(); if (tracer.isCompiling) await new Promise((ok) => setTimeout(ok, 30)); else { renderer.getContext().finish(); await new Promise((ok) => setTimeout(ok, 1)); } }
      const grain = new Float32Array(box.w * box.h * 4), up = new Float32Array(grain.length), row = box.w * 4; renderer.readRenderTargetPixels(tracer.target, 0, 0, box.w, box.h, grain);
      for (let y = 0; y < box.h; y++) up.set(grain.subarray((box.h - 1 - y) * row, (box.h - y) * row), y * row);
      const out = clean(up, box.w, box.h, Math.min(0.09, 0.4 / Math.sqrt(n)));
      await post("/log", `${what}: ${Math.round((performance.now() - begun) / 100) / 10} s`);
      return out;
    };
    // A gentle shoulder keeps bright rims from burning out.
    const curve = (v) => { v *= exposure; const s = v < 0.72 ? v : 0.72 + 0.28 * (1 - Math.exp(-(v - 0.72) / 0.42)), q = Math.min(1, Math.max(0, s)); return q <= 0.0031308 ? 12.92 * q : 1.055 * q ** (1 / 2.4) - 0.055; };
    const send = async (path, wide, tall, pixel) => {
      const c = Object.assign(document.createElement("canvas"), { width: wide, height: tall }), g = c.getContext("2d"), image = g.createImageData(wide, tall);
      for (let i = 0; i < wide * tall; i++) image.data.set(pixel(i), i * 4);
      g.putImageData(image, 0, 0); await post(path, await new Promise((ok) => c.toBlob(ok, "image/png")));
    };
    const all = { x: 0, y: 0, w, h }, shown = (light) => (i) => [curve(light[i * 4]) * 255, curve(light[i * 4 + 1]) * 255, curve(light[i * 4 + 2]) * 255, 255];

    // Where named points of the model fall in the picture, in the app's units (width 1000), and how far a step along x, y or z goes.
    const seen = (p) => { const v = V(...p).project(camera); return [(v.x + 1) * 500, ((1 - v.y) * 500) / ratio]; }, zero = seen([0, 0, 0]);
    const step = (p) => { const [x, y] = seen(p); return [x - zero[0], y - zero[1]]; };
    await post("/points", JSON.stringify({ height: Math.round(1000 / ratio), zero, x: step([1, 0, 0]), y: step([0, 1, 0]), z: step([0, 0, 1]), ...Object.fromEntries(Object.entries(points).map(([k, p]) => [k, seen(p)])) }, null, 1));

    if (!layers) { await send("/full", w, h, shown(await trace(all, samples, "whole picture"))); await post("/finished", ""); return; }

    // Layers: the picture without its moving parts, then each moving part alone, from every angle it is seen at.
    const parts = Object.entries(made.parts ?? {}).map(([id, p]) => ({ id, nodes: [p.nodes].flat(), ...p })), moving = parts.filter((p) => !p.still), homes = new Map(moving.flatMap((p) => [p.nodes].flat().map((n) => [n, n.parent])));
    const only = (p) => { for (const [n, parent] of homes) { if (p && [p.nodes].flat().includes(n)) parent.add(n); else parent.remove(n); } };
    const white = new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide }), black = new THREE.MeshBasicMaterial({ color: "#000000", side: THREE.DoubleSide });
    /** How much of each pixel the part covers, with solid things in front of it taken into account. */
    const cover = (p, box, fine = 4) => {
      const mine = new Set(); for (const n of [p.nodes].flat()) n.traverse((o) => { if (o.isMesh) mine.add(o); });
      const kept = []; scene.traverse((o) => { if (!o.isMesh) return; const solid = !(o.material.transmission > 0) && !o.material.emissiveMap; kept.push([o, o.material, o.visible]); if (mine.has(o)) o.material = white; else if (solid && !p.still) o.material = black; else o.visible = false; });
      const back = scene.background, sky = scene.environment; scene.background = new THREE.Color("#000000"); scene.environment = null;
      const target = new THREE.WebGLRenderTarget(box.w * fine, box.h * fine), bytes = new Uint8Array(box.w * box.h * fine * fine * 4);
      camera.setViewOffset(w, h, box.x, box.y, box.w, box.h); camera.updateProjectionMatrix(); scene.updateMatrixWorld(true);
      renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.readRenderTargetPixels(target, 0, 0, box.w * fine, box.h * fine, bytes); renderer.setRenderTarget(null); target.dispose();
      for (const [o, m, v] of kept) { o.material = m; o.visible = v; } scene.background = back; scene.environment = sky;
      const a = new Float32Array(box.w * box.h);
      for (let y = 0; y < box.h * fine; y++) for (let x = 0; x < box.w * fine; x++) if (bytes[(y * box.w * fine + x) * 4] > 127) a[(box.h - 1 - Math.floor(y / fine)) * box.w + Math.floor(x / fine)] += 1 / (fine * fine);
      return a;
    };
    const extent = (nodes, grow = 5) => {
      camera.clearViewOffset(); camera.updateProjectionMatrix(); scene.updateMatrixWorld(true); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const v = V(0, 0, 0);
      for (const n of nodes) n.traverse((o) => { const q = o.geometry?.attributes.position; if (q) for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i).applyMatrix4(o.matrixWorld).project(camera); const x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } });
      return { x0: Math.floor(x0) - grow, y0: Math.floor(y0) - grow, x1: Math.ceil(x1) + grow, y1: Math.ceil(y1) + grow };
    };
    /** Puts a part in its k-th state: turned by k steps, or whatever the model's own `pose` does. */
    const place = (p, k) => { if (p.spin?.pose) p.spin.pose(k); else if (p.spin) p.spin.object.rotation.z = p.at - (k * p.spin.step * Math.PI) / 180; };
    const info = { width: w, height: h, parts: {} };
    for (const p of parts.filter((p) => p.still)) { const a = cover(p, all, 1); info.parts[p.id] = { still: true }; await send(`/cover/${p.id}`, w, h, (i) => [a[i] * 255, a[i] * 255, a[i] * 255, 255]); }
    // Boxes are measured before anything is taken away.
    for (const p of moving) {
      const { count = 1, step: by = 0 } = p.spin ?? {}, angles = Array.from({ length: count }, (_, i) => i * by), at = p.spin?.object?.rotation.z ?? 0, boxes = []; p.at = at;
      for (let i = 0; i < count; i++) { place(p, i); boxes.push(extent([p.nodes].flat())); }
      place(p, 0);
      const x = Math.max(0, Math.min(...boxes.map((b) => b.x0))), y = Math.max(0, Math.min(...boxes.map((b) => b.y0)));
      Object.assign(p, { at, angles, box: { x, y, w: Math.min(w, Math.max(...boxes.map((b) => b.x1))) - x, h: Math.min(h, Math.max(...boxes.map((b) => b.y1))) - y } });
    }
    only(null); const back = looksOnly ? null : await trace(all, samples, "background"); if (back) await send("/back", w, h, shown(back));
    for (const p of moving) {
      only(p); const { box } = p; info.parts[p.id] = { ...box, count: p.angles.length, step: p.spin?.step ?? 0, whole: p.spin?.whole ?? false };
      if (looksOnly) continue;
      for (const k of p.angles.keys()) {
        place(p, k);
        const share = cover(p, box), lit = await trace(box, Math.round(samples * (p.angles.length > 1 ? 0.6 : 1)), `${p.id} ${k + 1} of ${p.angles.length}`);
        // Take the background's share out of the edge pixels, so that the part can sit anywhere.
        await send(`/part/${p.id}/${k}`, box.w, box.h, (i) => { const s = share[i]; if (s < 0.02) return [0, 0, 0, 0]; const o = ((Math.floor(i / box.w) + box.y) * w + (i % box.w) + box.x) * 4; return [0, 1, 2].map((c) => curve(Math.max(0, (lit[i * 4 + c] - (1 - s) * back[o + c]) / s)) * 255).concat(s * 255); });
      }
      place(p, 0);
    }
    // The same place under other light, as a full picture that can be faded in.
    only(null);
    for (const [id, look] of Object.entries(made.looks ?? {})) {
      look.on(); scene.environmentIntensity *= look.light; for (const l of lamps) l.intensity *= look.light; wall.material.emissiveIntensity *= look.wall; wall.material.emissive.set(look.tint ?? "#ffffff"); if (sheet) sheet.material.emissiveIntensity *= look.wall;
      for (const [x, y, z, power = 60, size = 0.5] of look.lamps ?? []) { const l = new THREE.RectAreaLight("#ffbe73", power, size, size); l.position.set(x, y, z); l.lookAt(x, y - 1, z + 0.001); scene.add(l); }
      info.parts[id] = { ...all, count: 1, step: 0, whole: true }; await send(`/part/${id}/0`, w, h, shown(await trace(all, samples * 2, id)));
    }
    await post("/info", JSON.stringify(info)); await post("/finished", "");
  } catch (e) { await post("/failed", String(e?.stack ?? e)); }
}
addEventListener("error", (e) => post("/failed", String(e.error?.stack ?? e.message)));
