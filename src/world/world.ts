import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { between, type Live } from "../system/live.ts";
import type { Station, System } from "../system/system.ts";
import { layOut, type Layout } from "./layout.ts";
import { ball, box, buildModel, glass, looks, ring, rod, type Face, type Model, type Thing } from "./models.ts";

export interface Spot { id: string; x: number; y: number; shown: boolean; near: number }
export interface Room { left: number; top: number; right: number; bottom: number }
export interface World {
  canvas: HTMLCanvasElement; /** Called on every drawn frame with where each station's name belongs. */ onFrame: (spots: Spot[], traveller: { x: number; y: number } | null) => void;
  onChoose: (id: string | null) => void;
  /** `room` is what other things cover on each side. The world is framed in what is left, and still drawn everywhere. */ resize(width: number, height: number, room?: Room): void; stop(): void; pause(on: boolean): void;
  /** Reads the loads and flows again after the system changed. */ refresh(): void;
  show(station: string, face: Face): void; push(station: string, shares: number[]): void;
  look(at: string | null): void; /** Sends the traveller along the links to a station. */ travel(from: string | null, to: string, quick?: boolean): Promise<void>; endTrip(): void; trail(path: string[]): void;
  snapshot(width?: number): string; layout: Layout;
}

const LIME = "#c8f031", CALM = "#3f9be8", BUSY = "#ffa63c", FULL = "#ff4763", LEDS = 40;

/** Soft lights around the room. Metal and glass show little else than what they reflect. */
function room(renderer: Thing): Thing {
  const s = new THREE.Scene(), panel = (w: number, h: number, at: [number, number, number], color: string, power: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide })); m.position.set(...at); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ color: "#54697a", side: THREE.BackSide })));
  panel(13, 7, [0, 14, 2], "#ffffff", 8); panel(5, 14, [-14, 5, 5], "#eaf2ff", 5); panel(4, 14, [14, 4, 2], "#c4def0", 4); panel(14, 5, [0, 5, -15], "#d6e8f3", 3); panel(8, 3, [6, 3, 15], "#ffffff", 3.2); panel(30, 30, [0, -14, 0], "#2b4152", 0.7); panel(3, 9, [-9, 6, -11], "#bfe4f7", 4); panel(5, 3, [-13, 1.2, 9], "#ffd9ac", 3);
  const p = new THREE.PMREMGenerator(renderer), map = p.fromScene(s, 0.03).texture; p.dispose(); return map;
}
const sign = (words: string): { mesh: Thing; width: number } => {
  const c = Object.assign(document.createElement("canvas"), { width: 1024, height: 96 }), g = c.getContext("2d")!; g.font = "600 62px Geist, system-ui, sans-serif"; const width = Math.min(1024, Math.ceil(g.measureText(words).width) + 12); c.width = width; g.font = "600 62px Geist, system-ui, sans-serif"; g.fillStyle = "#f4fafc"; g.textBaseline = "middle"; g.fillText(words, 6, 50, width - 12);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.0064, 0.614), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })); m.renderOrder = 4; return { mesh: m, width: width * 0.0064 };
};

/** Where to stand so that the whole world just fits, seen from one direction. */
function frameAll(layout: Layout, camera: Thing, dir: Thing): { t: Thing; p: Thing; far: number } {
  const t = new THREE.Vector3(0, layout.terraces.at(-1)!.y / 2 + 0.35, (layout.near + layout.far) / 2), probe = camera.clone(), corners: Thing[] = []; probe.clearViewOffset();
  for (const l of layout.terraces) for (const x of [l.left, l.right]) corners.push(new THREE.Vector3(x, l.y - 0.45, l.near), new THREE.Vector3(x, l.y + 1.7, l.near - 2.1), new THREE.Vector3(x, l.y + 1.7, l.far + 1.24));
  let far = 40; const see = () => { probe.position.copy(t).addScaledVector(dir, far); probe.lookAt(t); probe.updateMatrixWorld(); return corners.map((c) => c.clone().project(probe)); };
  // The far side looks smaller than the near one, so distance and middle are found together.
  for (let i = 0; i < 9; i++) {
    const v = see(), side = (k: "x" | "y") => (Math.max(...v.map((c) => c[k])) + Math.min(...v.map((c) => c[k]))) / 2, tall = Math.tan((probe.fov * Math.PI) / 360) * far;
    t.add(new THREE.Vector3().setFromMatrixColumn(probe.matrixWorld, 1).multiplyScalar(side("y") * tall)).add(new THREE.Vector3().setFromMatrixColumn(probe.matrixWorld, 0).multiplyScalar(side("x") * tall * probe.aspect));
    far *= Math.max(...see().map((c) => Math.max(Math.abs(c.x) / 0.965, Math.abs(c.y) / 0.93)));
  }
  return { t, p: t.clone().addScaledVector(dir, far), far };
}
/** Tries longer and shorter rows and keeps the arrangement that looks largest in this shape of picture, seen from as high as costs nothing. */
function bestLayout(system: System, aspect: number): { layout: Layout; view: Thing } {
  const probe = new THREE.PerspectiveCamera(28, aspect, 0.5, 140), from = (rise: number) => new THREE.Vector3(-0.22, rise, 1.18).normalize(); let best: { layout: Layout; far: number } | null = null;
  for (const most of [3, 4, 5, 6, 7]) { const layout = layOut(system, most), { far } = frameAll(layout, probe, from(0.95)); if (!best || far < best.far - 0.3) best = { layout, far }; }
  const tries = [0.8, 0.95, 1.1, 1.25, 1.4].map((rise) => ({ rise, far: frameAll(best!.layout, probe, from(rise)).far })), least = Math.min(...tries.map((t) => t.far));
  return { layout: best!.layout, view: from(tries.filter((t) => t.far <= least * 1.03).at(-1)!.rise) };
}

/** Builds the 3D world of a system. Throws when the browser cannot draw in 3D. */
export function createWorld(system: System, live: Live, { calm = false, aspect = 1.6 } = {}): World {
  const canvas = document.createElement("canvas"), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  const scene = new THREE.Scene(); scene.environment = room(renderer); scene.environmentIntensity = 0.9;
  const camera = new THREE.PerspectiveCamera(28, 1.6, 0.5, 140), { layout, view } = bestLayout(system, aspect), deep = (layout.near - layout.far) / 2, middle = new THREE.Vector3(0, layout.terraces.at(-1)!.y / 2 + 0.35, (layout.near + layout.far) / 2);

  const sun = new THREE.DirectionalLight("#fff6ea", 2.1), reach = Math.max(layout.width, deep * 2) * 0.75 + 2; sun.position.set(-6, 14, layout.near + 6); sun.target.position.copy(middle); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 60 }); scene.add(sun, sun.target);

  // The glass steps, each with its name on the front.
  const base = looks(), smoked = glass("#08395c", 0.44, 0.42, 0.04), edge = new THREE.MeshBasicMaterial({ color: "#e9f6fc", transparent: true, opacity: 0.75, toneMapped: false }); smoked.envMapIntensity = 1.5;
  // Daylight lies across each step from the back left, as it does on a sheet of dark glass.
  const sheen = (() => { const c = Object.assign(document.createElement("canvas"), { width: 512, height: 256 }), g = c.getContext("2d")!, s = g.createLinearGradient(0, 0, 512, 256); s.addColorStop(0, "rgba(226,243,251,.62)"); s.addColorStop(0.34, "rgba(158,208,234,.24)"); s.addColorStop(0.62, "rgba(70,146,190,.12)"); s.addColorStop(1, "rgba(170,216,238,.26)"); g.fillStyle = s; g.fillRect(0, 0, 512, 256); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }); })();
  layout.terraces.forEach((t, step) => {
    const d = t.near - t.far - 0.08, z = (t.near + t.far) / 2, h = 0.5, w = t.right - t.left - 0.08, x = (t.left + t.right) / 2;
    const slab = new THREE.Mesh(box(w, h, d, 0.1), smoked); slab.position.set(x, t.y - h / 2, z); slab.renderOrder = 0; slab.material.depthWrite = true; scene.add(slab);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.16, d - 0.16), sheen); top.rotation.x = -Math.PI / 2; top.position.set(x, t.y + 0.008, z); top.renderOrder = 1; scene.add(top);
    // Marks where this step is seen, so that reflections show in it and nowhere else.
    const pane = new THREE.Mesh(top.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: step + 1, stencilZPass: THREE.ReplaceStencilOp })); pane.rotation.copy(top.rotation); pane.position.copy(top.position); pane.renderOrder = -3; scene.add(pane);
    const rim = new THREE.Mesh(box(w - 0.02, 0.014, 0.022, 0.006), edge); rim.position.set(x, t.y - 0.022, t.near - 0.052); rim.renderOrder = 2; scene.add(rim);
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.2, d - 0.2), new THREE.ShadowMaterial({ color: "#12303f", opacity: 0.5 })); shade.rotation.x = -Math.PI / 2; shade.position.set(x, t.y + 0.014, z); shade.receiveShadow = true; shade.renderOrder = 1; scene.add(shade);
    for (const sx of [-1, 1]) { const pin = new THREE.Mesh(rod(0.06, 0.03), base.steel); pin.position.set(x + sx * (w / 2 - 0.2), t.y + 0.02, t.near - 0.22); scene.add(pin); }
    // The name lies on the glass along the front edge, clear of the stations.
    const name = sign(t.name), fit = Math.min(1, (t.right - t.left - 0.8) / name.width); name.mesh.scale.setScalar(fit); name.mesh.rotation.x = -Math.PI / 2; name.mesh.position.set(t.left + 0.45 + (name.width * fit) / 2, t.y + 0.03, t.near - 0.36); scene.add(name.mesh);
  });

  // One soft shadow on the ground, so that the steps stand somewhere instead of floating.
  {
    const c = Object.assign(document.createElement("canvas"), { width: 256, height: 256 }), g = c.getContext("2d")!; g.filter = "blur(22px)"; g.fillStyle = "#0f2a3a"; g.fillRect(52, 52, 152, 152);
    const left = Math.min(...layout.terraces.map((t) => t.left)), right = Math.max(...layout.terraces.map((t) => t.right)), wide = (right - left) * 1.68, long = (layout.near - layout.far) * 1.68, shade = new THREE.Mesh(new THREE.PlaneGeometry(wide, long), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false }));
    shade.rotation.x = -Math.PI / 2; shade.position.set((left + right) / 2 + 0.3, -0.72, (layout.near + layout.far) / 2 + 0.25); shade.renderOrder = -1; scene.add(shade);
  }

  // Stations: an object on a metal foot, with a ring of lamps that shows how full it is.
  interface Held { s: Station; model: Model; holder: Thing; /** Each solid piece with its reflection. */ twins: [Thing, Thing][]; look: ReturnType<typeof looks>; busy: number; dark: boolean; first: number; index: number }
  const held = new Map<string, Held>(), lamps = new THREE.InstancedMesh(box(0.075, 0.03, 0.035, 0.01), new THREE.MeshBasicMaterial({ toneMapped: false }), system.stations.length * LEDS), m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  const hits: Thing[] = [];
  system.stations.forEach((s, index) => {
    const p = layout.places.get(s.id)!, look = looks(), model = buildModel(s.kind, look), holder = new THREE.Group(); holder.position.set(p.x, p.y, p.z);
    const foot = new THREE.Mesh(new THREE.LatheGeometry([[0.82, 0.02], [0.97, 0.02], [0.98, 0.05], [0.95, 0.11], [0.84, 0.11], [0.82, 0.09]].map(([r, y]) => new THREE.Vector2(r, y)), 80), look.steel); foot.receiveShadow = foot.castShadow = true; const plate = new THREE.Mesh(rod(0.83, 0.06, 0.83, 64), look.deep); plate.position.y = 0.07; plate.receiveShadow = true; plate.renderOrder = 1;
    model.group.scale.setScalar(0.92); model.group.position.y = 0.1; holder.add(foot, plate, model.group); scene.add(holder);
    const hit = new THREE.Mesh(rod(0.95, model.height + 0.1, 0.95, 12), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = model.height / 2; hit.userData.id = s.id; holder.add(hit); hits.push(hit);
    for (let i = 0; i < LEDS; i++) { const a = Math.PI / 2 + 0.35 + (i / (LEDS - 1)) * (Math.PI * 2 - 0.7); m.compose(new THREE.Vector3(p.x + 0.89 * Math.cos(a), p.y + 0.125, p.z + 0.89 * Math.sin(a)), q.setFromAxisAngle(up, -a + Math.PI / 2), one); lamps.setMatrixAt(index * LEDS + i, m); lamps.setColorAt(index * LEDS + i, new THREE.Color("#93a5b1")); }
    const mirror = holder.clone(), step = layout.terraces.findIndex((t) => t.y === p.y && p.x > t.left && p.x < t.right && p.z < t.near && p.z > t.far) + 1, twins: [Thing, Thing][] = [], seen = new Map<Thing, Thing>(), real: Thing[] = [], other: Thing[] = []; holder.traverse((o: Thing) => real.push(o)); mirror.traverse((o: Thing) => other.push(o)); mirror.scale.y = -1; scene.add(mirror);
    real.forEach((o, i) => { const r = other[i]; twins.push([o, r]); if (!o.isMesh) return; if (o.material.transparent || !o.material.visible) { r.visible = false; return; } if (!seen.has(o.material)) seen.set(o.material, Object.assign(o.material.clone(), { stencilWrite: true, stencilRef: step, stencilFunc: THREE.EqualStencilFunc })); r.material = seen.get(o.material); r.castShadow = r.receiveShadow = false; r.renderOrder = -2; });
    held.set(s.id, { s, model, holder, twins, look, busy: 0.4, dark: false, first: index * LEDS, index });
  });
  scene.add(lamps);

  // Links: glass pipes that arch from one foot to another, with items moving through them.
  const flat = (id: string) => { const p = layout.places.get(id)!; return new THREE.Vector3(p.x, p.y + 0.1, p.z); };
  const curveOf = (from: string, to: string, side: number) => {
    const a = flat(from), b = flat(to), dir = b.clone().sub(a).setY(0), long = dir.length(); dir.normalize(); const across = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(side * 0.16);
    a.addScaledVector(dir, 0.92).add(across); b.addScaledVector(dir, -0.92).add(across); const rise = 0.22 + Math.max(0, long - 2) * 0.24, bow = across.clone().multiplyScalar(Math.min(3, long * 0.5));
    return new THREE.CubicBezierCurve3(a, a.clone().lerp(b, 0.22).add(bow).setY(Math.max(a.y, b.y) + rise), a.clone().lerp(b, 0.78).add(bow).setY(Math.max(a.y, b.y) + rise), b);
  };
  const pairs = new Set(system.links.map((l) => `${l.from}>${l.to}`)), pipeLook = glass("#e3f0f7", 0.2, 0.7);
  const pipes = system.links.map((l) => {
    const curve = curveOf(l.from, l.to, pairs.has(`${l.to}>${l.from}`) ? 1 : 0), length = curve.getLength(), pipe = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.052, 12), pipeLook); pipe.renderOrder = 3; scene.add(pipe);
    for (const t of [0, 1]) { const end = new THREE.Mesh(ring(0.062, 0.02), l.background ? base.copper : base.steel); end.position.copy(curve.getPoint(t)); end.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), curve.getTangent(t)); scene.add(end); }
    return { l, curve, length, points: curve.getSpacedPoints(60) as Thing[], first: 0, most: Math.max(2, Math.ceil(length / 0.3)), count: 0, offset: Math.random() };
  });
  let total = 0; for (const p of pipes) { p.first = total; total += p.most; }
  const beads = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.03, 0.05, 4, 10), new THREE.MeshBasicMaterial({ toneMapped: false }), Math.max(1, total)); beads.frustumCulled = false; beads.renderOrder = 2; scene.add(beads);
  for (const p of pipes) for (let i = 0; i < p.most; i++) beads.setColorAt(p.first + i, new THREE.Color(p.l.background ? "#e27a1f" : "#1768ad"));

  // Items waiting at a full station pile up around it.
  const PILE = 54, piles = new THREE.InstancedMesh(ball(0.055), new THREE.MeshStandardMaterial({ color: "#ffb45c", emissive: "#ff7a2e", emissiveIntensity: 0.7, roughness: 0.3, metalness: 0.4 }), system.stations.length * PILE); piles.frustumCulled = false; scene.add(piles);
  const nothing = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < piles.count; i++) piles.setMatrixAt(i, nothing); const piled = new Map<string, number>();

  // The one item being followed, and the way it has come.
  const traveller = new THREE.Group(), core = new THREE.Mesh(ball(0.13), new THREE.MeshBasicMaterial({ color: LIME, toneMapped: false })), shell = new THREE.Mesh(ball(0.155), new THREE.MeshBasicMaterial({ color: "#14212b", side: THREE.BackSide }));
  const haloMap = (() => { const c = Object.assign(document.createElement("canvas"), { width: 128, height: 128 }), g = c.getContext("2d")!, r = g.createRadialGradient(64, 64, 6, 64, 64, 64); r.addColorStop(0, "rgba(200,240,49,.75)"); r.addColorStop(1, "rgba(200,240,49,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })(), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloMap, depthWrite: false, toneMapped: false })); halo.scale.setScalar(0.95); halo.renderOrder = 5;
  traveller.add(core, shell, halo); traveller.visible = false; scene.add(traveller); let trailed: Thing[] = []; const trailLook = new THREE.MeshBasicMaterial({ color: LIME, toneMapped: false }), trailEdge = new THREE.MeshBasicMaterial({ color: "#14212b", side: THREE.BackSide });
  const chosenRing = new THREE.Mesh(ring(1.06, 0.032), trailLook), chosenEdge = new THREE.Mesh(ring(1.06, 0.05), trailEdge); chosenRing.rotation.x = chosenEdge.rotation.x = Math.PI / 2; const marker = new THREE.Group(); marker.add(chosenRing, chosenEdge); marker.visible = false; scene.add(marker);

  // Camera
  // The page must still scroll over the scene: a plain wheel or an upright swipe is the page's, a pinch or Ctrl and the wheel is ours.
  canvas.addEventListener("wheel", (e) => { if (!e.ctrlKey && !e.metaKey) e.stopImmediatePropagation(); });
  const controls = new OrbitControls(camera, canvas); Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, minDistance: 4, maxPolarAngle: 1.42, minPolarAngle: 0.25, enablePan: true, screenSpacePanning: false, zoomSpeed: 0.7 }); canvas.style.touchAction = "pan-y";
  let width = 1, height = 1, free: Room = { left: 0, top: 0, right: 0, bottom: 0 }, flight: { fromT: Thing; toT: Thing; fromP: Thing; toP: Thing; t: number; long: number } | null = null, home = true;
  const wide = () => frameAll(layout, camera, view);
  /** Up close. With a note open, the station moves out from under it. */
  const close = (id: string, note = false) => {
    const p = layout.places.get(id)!, t = new THREE.Vector3(p.x, p.y + 0.75, p.z), far = 9.4 * Math.max(1, 1.12 / camera.aspect), dir = new THREE.Vector3(-0.22 - p.x * 0.02, 0.6, 1).normalize(), tall = Math.tan((camera.fov * Math.PI) / 360) * far;
    if (note && !free.right) { if (width > 640) t.addScaledVector(new THREE.Vector3(dir.z, 0, -dir.x).normalize(), -Math.min(0.42, 190 / width) * tall * camera.aspect); else t.y -= tall * 0.62; }
    return { t, p: t.clone().addScaledVector(dir, far) };
  };
  const fly = (to: { t: Thing; p: Thing }, long = 1.1) => { if (calm) { controls.target.copy(to.t); camera.position.copy(to.p); flight = null; return; } flight = { fromT: controls.target.clone(), toT: to.t, fromP: camera.position.clone(), toP: to.p, t: 0, long }; };
  controls.addEventListener("start", () => { flight = null; home = false; });

  // Choosing by touch or click. A drag turns the view instead.
  const ray = new THREE.Raycaster(); let down: { x: number; y: number } | null = null, choose: World["onChoose"] = () => undefined;
  const under = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), camera); return ray.intersectObjects(hits)[0]?.object.userData.id as string | undefined; };
  canvas.addEventListener("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener("pointerup", (e) => { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) choose(under(e) ?? null); down = null; });
  canvas.addEventListener("pointermove", (e) => { if (!e.buttons && e.pointerType === "mouse") canvas.style.cursor = under(e) ? "pointer" : "grab"; });

  let trip: { curves: Thing[]; lengths: number[]; sum: number; at: number; speed: number; done: () => void } | null = null;
  const world: World = {
    canvas, layout, onFrame: () => undefined, get onChoose() { return choose; }, set onChoose(f) { choose = f; },
    resize(w, h, covered = { left: 0, top: 0, right: 0, bottom: 0 }) {
      width = w; height = h; free = covered; const fw = Math.max(80, w - free.left - free.right), fh = Math.max(80, h - free.top - free.bottom);
      // Large pictures are drawn a little coarser, so that they stay smooth to turn.
      renderer.setPixelRatio(Math.min(devicePixelRatio, w < 700 ? 2 : Math.max(1, Math.min(1.75, Math.sqrt(4.2e6 / (w * h)))))); renderer.setSize(w, h, false); camera.aspect = fw / fh; camera.setViewOffset(fw, fh, -free.left, -free.top, w, h); controls.maxDistance = wide().p.distanceTo(middle) * 1.25; if (home) { const v = wide(); controls.target.copy(v.t); camera.position.copy(v.p); }
    },
    pause(on) { paused = on; if (!on && !frame && !stopped) { last = performance.now(); frame = requestAnimationFrame(draw); } },
    stop() { stopped = true; cancelAnimationFrame(frame); controls.dispose(); scene.traverse((o: Thing) => { o.geometry?.dispose(); for (const x of [o.material].flat()) if (x) { x.map?.dispose(); x.dispose(); } }); renderer.dispose(); renderer.forceContextLoss(); },
    refresh() {
      const c = new THREE.Color();
      for (const h of held.values()) {
        const l = live.loads.get(h.s.id)!, measured = Number.isFinite(l.capacity), lit = !l.up ? 0 : measured ? Math.min(LEDS, Math.max(l.arriving > 0 ? 1 : 0, Math.round(l.share * LEDS))) : 0, color = l.share > 1 ? FULL : l.share > 0.85 ? BUSY : CALM;
        for (let i = 0; i < LEDS; i++) lamps.setColorAt(h.first + i, c.set(i < lit ? color : l.up ? "#93a5b1" : "#38454f"));
        const works = l.up && l.reached && l.arriving + (l.capacity === Infinity ? 1 : 0) > 0; h.busy = works ? Math.min(1, measured ? 0.15 + l.share * 0.85 : 0.4) : 0;
        if (h.dark === l.up) { h.dark = !l.up; for (const [name, x] of Object.entries(looks())) { const mine = (h.look as Record<string, Thing>)[name]; mine.color.copy(x.color); if (x.emissive) mine.emissiveIntensity = x.emissiveIntensity; if (h.dark) { mine.color.multiplyScalar(0.3); mine.emissiveIntensity = 0; } x.dispose(); } for (const [o, r] of h.twins) if (o.isMesh && r.visible && o.material.color) { r.material.color.copy(o.material.color); if (o.material.emissive) r.material.emissiveIntensity = o.material.emissiveIntensity; } }
      }
      lamps.instanceColor.needsUpdate = true;
      for (const p of pipes) { const r = live.rates.get(p.l.id)!; p.count = r <= 0 ? 0 : Math.max(1, Math.min(p.most, Math.round((p.length / 0.3) * Math.min(1, 0.16 + 0.2 * Math.log10(1 + r))))); }
    },
    show(id, f) { held.get(id)?.model.show?.(f); }, push(id, shares) { held.get(id)?.model.push?.(shares); },
    look(id) { marker.visible = !!id; if (id) { const p = layout.places.get(id)!; marker.position.set(p.x, p.y + 0.05, p.z); home = false; fly(close(id, true)); } else { home = true; fly(wide()); } },
    travel(from, to, quick = false) {
      trip?.done(); const dock = (id: string) => { const p = layout.places.get(id)!, d = held.get(id)!.model.dock; return new THREE.Vector3(p.x + d[0] * 0.92, p.y + 0.1 + d[1] * 0.92, p.z + d[2] * 0.92); };
      traveller.visible = true; const p = layout.places.get(to)!; marker.visible = true; marker.position.set(p.x, p.y + 0.05, p.z); home = false; fly(close(to), quick ? 0.7 : 1.7);
      const path = from && from !== to ? between(system, from, to) : [to]; if (!from || from === to || calm || path.length > 5) { traveller.position.copy(dock(to)); return Promise.resolve(); }
      const curves: Thing[] = []; let at = traveller.position.clone(); if (at.lengthSq() === 0) at = dock(from);
      path.forEach((id, i) => {
        const next = path[i + 1]; if (!next) { const e = dock(id); curves.push(new THREE.QuadraticBezierCurve3(at, at.clone().lerp(e, 0.3).setY(Math.max(at.y, e.y)), e)); return; }
        const link = pipes.find((x) => x.l.from === id && x.l.to === next), back = link ?? pipes.find((x) => x.l.from === next && x.l.to === id)!, pts = link ? back.points : [...back.points].reverse(), first = pts[0]!;
        curves.push(new THREE.QuadraticBezierCurve3(at, at.clone().lerp(first, 0.5).setY(at.y), first), new THREE.CatmullRomCurve3(pts.filter((_, k) => k % 6 === 0))); at = pts.at(-1)!;
      });
      const lengths = curves.map((c) => c.getLength() as number), sum = lengths.reduce((a, b) => a + b, 0);
      return new Promise((done) => { trip = { curves, lengths, sum, at: 0, speed: sum / (quick ? 0.7 : Math.min(2.4, 1.1 + sum * 0.12)), done: () => { trip = null; traveller.position.copy(dock(to)); done(); } }; });
    },
    trail(path) {
      for (const t of trailed) { scene.remove(t); t.geometry.dispose(); } trailed = [];
      const used = new Set<string>(); path.forEach((id, i) => { const n = path[i + 1]; if (!n || n === id) return; const hop = between(system, id, n); if (hop.length < 6) hop.forEach((a, k) => { const b = hop[k + 1], p = b && pipes.find((x) => x.l.from === a && x.l.to === b || x.l.from === b && x.l.to === a); if (p) used.add(p.l.id); }); });
      for (const p of pipes) if (used.has(p.l.id)) for (const [r, look] of [[0.04, trailLook], [0.054, trailEdge]] as const) { const t = new THREE.Mesh(new THREE.TubeGeometry(p.curve, 40, r, 12), look); t.renderOrder = 1; scene.add(t); trailed.push(t); }
    },
    endTrip() { trip?.done(); traveller.visible = false; traveller.position.set(0, 0, 0); world.trail([]); },
    snapshot(w = 480) {
      const h = w * 0.75, keep = { p: camera.position.clone(), a: camera.aspect, v: marker.visible, ratio: renderer.getPixelRatio() }, c = Object.assign(document.createElement("canvas"), { width: w, height: h }), g = c.getContext("2d")!;
      camera.clearViewOffset(); camera.aspect = 4 / 3; camera.updateProjectionMatrix(); const v = wide(); marker.visible = false; camera.position.copy(v.p); camera.lookAt(v.t); renderer.setPixelRatio(2); renderer.setSize(w, h, false); renderer.render(scene, camera);
      const b = g.createLinearGradient(0, 0, w * 0.8, h); b.addColorStop(0, "#f6f9fa"); b.addColorStop(1, "#b9d0de"); g.fillStyle = b; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = "high"; g.drawImage(canvas, 0, 0, w, h);
      marker.visible = keep.v; camera.position.copy(keep.p); camera.lookAt(controls.target); renderer.setPixelRatio(keep.ratio); renderer.setSize(width, height, false); camera.aspect = keep.a; camera.setViewOffset(width - free.left - free.right, height - free.top - free.bottom, -free.left, -free.top, width, height); renderer.render(scene, camera);
      return c.toDataURL("image/jpeg", 0.84);
    },
  };

  let frame = 0, last = performance.now(), time = 0, stopped = false, paused = false; const v = new THREE.Vector3(), ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2), z = new THREE.Vector3(0, 1, 0), mid = new THREE.Vector3();
  function draw(now: number): void {
    frame = 0; if (stopped || paused) return; frame = requestAnimationFrame(draw);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; time += dt;
    if (flight) { flight.t = Math.min(1, flight.t + dt / flight.long); const e = ease(flight.t); controls.target.lerpVectors(flight.fromT, flight.toT, e); camera.position.lerpVectors(flight.fromP, flight.toP, e); if (flight.t === 1) flight = null; }
    controls.update();
    for (const h of held.values()) { h.model.tick(calm ? 0.8 : time, calm ? 0 : dt, h.busy); h.twins.forEach(([o, r], i) => { if (i) { r.position.copy(o.position); r.quaternion.copy(o.quaternion); r.scale.copy(o.scale); } }); }
    for (const p of pipes) for (let i = 0; i < p.most; i++) {
      if (i >= p.count) { beads.setMatrixAt(p.first + i, nothing); continue; }
      const at = ((calm ? 0 : (time * 1.15) / p.length) + i / p.count + p.offset) % 1, k = at * 60, a = Math.floor(k), A = p.points[a]!, B = p.points[Math.min(60, a + 1)]!; mid.lerpVectors(A, B, k - a); v.subVectors(B, A).normalize(); if (v.lengthSq()) q.setFromUnitVectors(z, v); m.compose(mid, q, one); beads.setMatrixAt(p.first + i, m);
    }
    beads.instanceMatrix.needsUpdate = true;
    let grew = false;
    for (const h of held.values()) {
      const l = live.loads.get(h.s.id)!, want = l.waiting < 1 ? 0 : Math.min(PILE, Math.round(6 * Math.log2(1 + l.waiting))), have = piled.get(h.s.id) ?? 0; if (want === have) continue;
      grew = true; piled.set(h.s.id, want); const p = layout.places.get(h.s.id)!; for (let i = 0; i < PILE; i++) { const layer = Math.floor(i / 18), a = ((i % 18) / 18) * Math.PI * 2 + layer * 0.17; if (i < want) m.makeTranslation(p.x + (1.12 - layer * 0.03) * Math.cos(a + 1.57), p.y + 0.06 + layer * 0.1, p.z + (1.12 - layer * 0.03) * Math.sin(a + 1.57)); piles.setMatrixAt(h.index * PILE + i, i < want ? m : nothing); }
    }
    if (grew) piles.instanceMatrix.needsUpdate = true;
    if (trip) { trip.at = Math.min(trip.sum, trip.at + trip.speed * dt); let rest = trip.at, i = 0; while (i < trip.lengths.length - 1 && rest > trip.lengths[i]!) rest -= trip.lengths[i++]!; traveller.position.copy(trip.curves[i].getPointAt(Math.min(1, trip.lengths[i]! ? rest / trip.lengths[i]! : 1))); if (trip.at >= trip.sum) trip.done(); }
    renderer.render(scene, camera);
    const place = (x: Thing) => { x.project(camera); return { x: ((x.x + 1) / 2) * width, y: ((1 - x.y) / 2) * height, z: x.z as number }; };
    world.onFrame(system.stations.map((s) => { const p = layout.places.get(s.id)!, o = place(v.set(p.x, p.y + 0.1, p.z + 0.72)); return { id: s.id, x: o.x, y: o.y, shown: o.z < 1 && o.x > -40 && o.x < width + 40 && o.y > -20 && o.y < height + 30, near: o.z }; }), traveller.visible ? place(v.copy(traveller.position)) : null);
  }
  world.refresh(); frame = requestAnimationFrame(draw);
  return world;
}
