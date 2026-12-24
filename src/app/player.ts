import type { Answer } from "../ai/pipeline.ts";
import { bounds, contains, progress, toEdge, type Point } from "../engine/geometry.ts";
import type { Pixels } from "../engine/ink.ts";
import { place, pose, show, Stage, type Layers, type MakeSurface } from "../engine/render.ts";
import { Runtime } from "../engine/runtime.ts";
import type { Control, Part, Scene } from "../engine/scene.ts";
import { dial, spans } from "./dial.ts";
import { el } from "./dom.ts";
import { icon, type Icon } from "./icons.ts";

export const surface: MakeSurface = (width, height) => Object.assign(document.createElement("canvas"), { width, height });

export interface PlayerOptions {
  scene: Scene; photo: Pixels;
  /** Separately pictured parts, when the picture came with them. Otherwise they are lifted out of the photo. */
  layers?: Layers;
  /** Extra buttons for the top right corner. */
  actions?: HTMLElement[];
}
/** Answers a typed question about what the page is showing. */
export type AskPlayer = (now: Record<string, string>, question: string) => Promise<Answer>;
export interface Player {
  element: HTMLElement; stop(): void;
  /** Adds the box for typed questions, without disturbing what the person is doing. */
  allowQuestions(ask: AskPlayer): void;
}

const hearts = new WeakMap<Part, Point>();
/** A point that clearly belongs to this part: its middle, or the widest spot that nothing drawn later covers. */
export function heart(scene: Scene, p: Part): Point {
  const known = hearts.get(p); if (known) return known;
  const b = bounds(p.outline), middle: Point = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2], above = scene.parts.slice(scene.parts.indexOf(p) + 1).filter((q) => q.name !== p.name);
  const free = (at: Point) => contains(p.outline, ...at) && !above.some((q) => contains(q.outline, ...at));
  let best = middle, room = 0;
  if (!free(middle)) for (let i = 1; i < 28; i++) for (let j = 1; j < 28; j++) {
    const at: Point = [b.x0 + ((b.x1 - b.x0) * i) / 28, b.y0 + ((b.y1 - b.y0) * j) / 28]; if (!free(at)) continue;
    const r = Math.min(...[p, ...above].map((q) => toEdge(at, q.outline))); if (r > room + 0.5) { room = r; best = at; }
  }
  hearts.set(p, best); return best;
}

/** The working page: the photo that moves, with its controls beside it. */
export function createPlayer({ scene, photo, layers, actions = [] }: PlayerOptions): Player {
  const run = new Runtime(scene), stage = new Stage(photo, scene, surface, { float: true, layers }), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let playing = !calm, touched = false, chosen: string | undefined, noted: string | undefined, hovered: string | undefined, dirty = true, visible = true, stopped = false;
  let glide: { from: Record<string, number>; to: Record<string, number>; start: number } | null = null;

  const canvas = el("canvas", { role: "img", "aria-label": `${scene.title}. ${scene.summary}` });
  const g = canvas.getContext("2d")!;
  const sheet = el("figure", { class: stage.floats ? "sheet floats" : "sheet", style: `--ratio:${1000 / scene.height}` }, canvas);

  // Parts: a list beside the picture, pins on it, and a note about the chosen one.
  const named = scene.parts.filter((p, i) => scene.parts.findIndex((q) => q.name === p.name) === i);
  const kind = (p: Part): [Icon, string] => p.drag ? ["drag", "Drag it"] : p.tap ? ["tap", "Tap it"] : scene.parts.some((q) => q.name === p.name && q.move && (["dx", "dy", "rotate", "scaleX", "scaleY"] as const).some((k) => q.move![k] != null)) ? ["info", "Moves"] : ["info", "Stays still"];
  const source = surface(photo.width, photo.height) as HTMLCanvasElement, copy = source.getContext("2d")!.createImageData(photo.width, photo.height);
  copy.data.set(photo.data); source.getContext("2d")!.putImageData(copy, 0, 0);
  const thumb = (p: Part) => {
    const c = el("canvas", { width: 104, height: 104, "aria-hidden": "true" }), b = bounds(p.outline), k = photo.width / 1000, side = Math.min(1000, scene.height, Math.max(60, b.x1 - b.x0, b.y1 - b.y0) * 1.16), start = layers ? pose(p, run) : { dx: 0, dy: 0 };
    const within = (v: number, most: number) => Math.min(most - side, Math.max(0, v - side / 2));
    const t = c.getContext("2d")!; t.fillStyle = "#ffffff"; t.fillRect(0, 0, 104, 104); t.imageSmoothingQuality = "high";
    t.drawImage(source, within((b.x0 + b.x1) / 2 + start.dx, 1000) * k, within((b.y0 + b.y1) / 2 + start.dy, scene.height) * k, side * k, side * k, 0, 0, 104, 104);
    return c;
  };
  const partButtons = new Map(named.map((p) => [p.id, el("button", { type: "button", "aria-pressed": "false", onclick: () => { choose(chosen === p.id ? undefined : p.id); } }, thumb(p), el("span", {}, el("b", {}, p.name), el("small", {}, kind(p)[1])))]));
  const pin = (p: Part) => { const e = el("span", { class: `pin ${kind(p)[0]}`, "aria-hidden": "true" }, icon(kind(p)[0])); return { p, e, x: 0, y: 0, shown: false }; };
  // A thing drawn as several parts, such as a fan in its box, gets one pin.
  const active = scene.parts.filter((p) => p.drag || p.tap).filter((p, i, all) => all.findIndex((q) => q.name === p.name) === i);
  const pins = [...active, ...named.filter((p) => !active.some((q) => q.name === p.name))].map(pin);
  sheet.append(...pins.map((q) => q.e));
  const noteText = el("p", { "aria-live": "polite" }), note = el("div", { class: "note", hidden: true }, noteText, el("button", { type: "button", class: "round small", "aria-label": "Close", onclick: () => { choose(undefined); } }, icon("close")));

  function choose(id: string | undefined): void {
    const part = scene.parts.find((p) => p.id === id);
    chosen = id; noted = undefined; dirty = true; note.hidden = !part;
    noteText.replaceChildren(...(part ? [el("strong", {}, part.name), part.explain] : []));
    const listed = part && named.find((p) => p.name === part.name)?.id;
    for (const [key, b] of partButtons) b.setAttribute("aria-pressed", String(key === listed));
  }
  const canDrag = scene.parts.some((p) => p.drag), canTap = scene.parts.some((p) => p.tap);
  const hint = el("p", { class: "hint" }, `${canDrag ? "Drag a green pin" : canTap ? "Tap a green pin" : "Move the controls"}, or tap any part to see what it does.`);

  // Controls. Each keeps itself in step with the runtime, whoever changed the value.
  const refresh: (() => void)[] = [];
  const change = (id: string, v: number) => { glide = null; touched = true; run.set(id, v); if (run.startsFrom(id)) run.restart(); sync(); };
  const sync = () => { dirty = true; for (const f of refresh) f(); };
  const control = (c: Control): HTMLElement => {
    const id = `control-${c.id}`;
    if (c.kind === "toggle") {
      const b = el("button", { type: "button", id, role: "switch", class: "switch", "aria-label": c.label, onclick: () => { change(c.id, 1 - run.scope[c.id]!); } }), word = el("span");
      refresh.push(() => { const on = run.scope[c.id] === 1; b.setAttribute("aria-checked", String(on)); word.textContent = on ? c.on ?? "On" : c.off ?? "Off"; });
      b.append(el("i"));
      return el("div", { class: "card control toggle" }, el("label", { for: id }, c.label), word, b);
    }
    const input = el("input", { type: "range", id, min: c.min, max: c.max, step: c.step, oninput: () => { change(c.id, Number(input.value)); } }), out = el("output", { for: id });
    refresh.push(() => {
      const v = run.scope[c.id]!, words = `${show(run, c.id)}${c.unit ? ` ${c.unit}` : ""}`;
      if (Number(input.value) !== v) input.value = String(v);
      out.textContent = words; input.setAttribute("aria-valuetext", words); input.style.setProperty("--at", String((v - c.min) / (c.max - c.min)));
    });
    return el("div", { class: "card control" }, el("label", { for: id }, c.label), out, input);
  };

  // Readouts: the first as a dial, the others as levels.
  const range = spans(scene), short = (v: number) => String(Number(v.toPrecision(3)));
  const readouts = scene.values.filter((v) => v.label).slice(0, 5).map((v, i) => {
    const out = el("dd"), span = range[v.id], varies = !!span && span[1] > span[0], share = () => (span ? (run.scope[v.id]! - span[0]) / (span[1] - span[0]) : 0);
    const figure = el("span"), words = () => { const s = show(run, v.id); if (figure.textContent !== s) figure.textContent = s; }; out.append(figure, ...(!v.unit ? [] : v.unit.length < 2 ? [v.unit === "°" ? "°" : ` ${v.unit}`] : [" ", el("small", {}, v.unit)]));
    if (i === 0 && varies) { const d = dial(short(span[0]), short(span[1])); return { node: el("div", { class: "card gauge" }, el("dt", {}, v.label), d.svg, out), update: () => { words(); d.set(share()); } }; }
    const level = el("i"); return { node: el("div", { class: "card reading" }, el("dt", {}, v.label), out, varies && el("span", { class: "level" }, level)), update: () => { words(); level.style.transform = `scaleX(${Math.min(1, Math.max(0, share() || 0))})`; } };
  });

  const play = el("button", { type: "button", class: "round", onclick: () => { playing = !playing; label(); } });
  const label = () => { play.replaceChildren(icon(playing ? "pause" : "play")); play.setAttribute("aria-label", playing ? "Pause" : "Play"); play.title = playing ? "Pause" : "Play"; };
  const again = el("button", { type: "button", class: "round", title: "Start again", "aria-label": "Start again", onclick: () => { glide = null; for (const c of scene.controls) run.set(c.id, c.default); run.restart(); touched = false; choose(undefined); reply.replaceChildren(); sync(); } }, icon("again"));

  // Questions: ready-made ones work offline; typed ones go to Claude.
  const reply = el("p", { class: "reply", "aria-live": "polite" });
  const answer = (words: string, set: Record<string, number>, look?: string) => {
    reply.textContent = words; touched = true;
    const restarts = Object.keys(set).some((k) => run.startsFrom(k));
    if (calm) { for (const [k, v] of Object.entries(set)) run.set(k, v); if (restarts) run.restart(); sync(); }
    else if (Object.keys(set).length) glide = { from: Object.fromEntries(Object.keys(set).map((k) => [k, run.scope[k]!])), to: set, start: performance.now() };
    if (look) choose(look);
  };
  const chips = scene.whatIf.map((w) => el("button", { type: "button", onclick: () => { answer(w.answer, w.set); } }, w.question));
  function allowQuestions(ask: AskPlayer): void {
    if (element.querySelector(".ask")) return;
    const box = el("input", { id: "question", type: "text", maxlength: 300, placeholder: "Ask your own what-if question", autocomplete: "off", enterkeyhint: "send" }), send = el("button", { type: "submit", class: "round solid", "aria-label": "Ask" }, icon("send"));
    talk.append(el("form", { class: "ask", onsubmit: async (e: Event) => {
      e.preventDefault();
      const q = box.value.trim();
      if (!q || send.disabled) return;
      send.disabled = true; reply.textContent = "Claude is thinking…";
      try { const a = await ask(Object.fromEntries([...scene.controls, ...scene.values.filter((v) => v.label)].map((x) => [x.label!, `${show(run, x.id)} ${x.unit ?? ""}`.trim()])), q); box.value = ""; answer(a.answer, a.set, a.look); }
      catch (err) { reply.textContent = (err as Error).message; }
      send.disabled = false;
    } }, el("label", { for: "question", class: "unseen" }, "Ask your own question"), box, send));
  }

  const doubts = scene.unreadable.length || scene.confidence === "low"
    ? el("details", { class: "card doubts", open: scene.confidence === "low" }, el("summary", {}, scene.confidence === "low" ? "Claude is unsure about this one. Check it before you trust it." : "What to keep in mind"), el("ul", {}, ...scene.unreadable.map((u) => el("li", {}, u))))
    : null;

  // The moving picture and the photo it came from.
  const still = el("img", { class: "still", alt: "The original picture", hidden: true });
  const tabs = ([["Moving", false, "live"], ["Original", true, "photo"]] as const).map(([word, original, sign]) => el("button", { type: "button", "aria-pressed": String(!original), onclick: () => {
    if (original && !still.src) still.src = source.toDataURL("image/jpeg", 0.9);
    still.hidden = !original; sheet.classList.toggle("off", original);
    tabs.forEach((t, i) => { t.setAttribute("aria-pressed", String((i === 1) === original)); });
  } }, icon(sign), word));
  sheet.append(still, note);

  // On small screens the picture comes first and the summary follows it.
  const talk = el("div", { class: "talk" }, el("p", { class: "after" }, scene.summary), reply, chips.length ? el("div", { class: "chips", role: "group", "aria-label": "What if" }, ...chips) : null);
  const element = el("section", { class: "work", "aria-label": scene.title },
    el("header", { class: "top" }, el("div", {}, el("h1", {}, scene.title), el("p", {}, scene.summary)), el("div", { class: "acts" }, ...actions)),
    el("div", { class: "bar" }, el("div", { class: "seg", role: "group", "aria-label": "Show" }, ...tabs), hint, el("div", { class: "acts" }, play, again)),
    el("div", { class: "card parts" }, el("h2", {}, "Parts"), el("p", {}, `${named.length} found in the picture`), el("div", { class: "rows" }, ...partButtons.values())),
    el("div", { class: "picture" }, sheet, talk),
    el("div", { class: "side" }, ...scene.controls.map(control), readouts.length ? el("dl", {}, ...readouts.map((r) => r.node)) : null, doubts));

  // Touch: a finger on a handle moves the part; anywhere else it scrolls the page as usual.
  const where = (e: { clientX: number; clientY: number }): Point => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 1000, ((e.clientY - r.top) / r.width) * 1000]; };
  const track = (p: Part): { at: Point; c: Control; share: number } => {
    const d = p.drag!, c = scene.controls.find((c) => c.id === d.control)!, share = (run.scope[c.id]! - c.min) / (c.max - c.min);
    return { c, share, at: [d.from[0] + (d.to[0] - d.from[0]) * share, d.from[1] + (d.to[1] - d.from[1]) * share] };
  };
  const reach = () => 26 * (1000 / Math.max(1, canvas.clientWidth));
  const grab = (p: Point): Part | undefined => {
    // A pin counts from its tip to its head, which sits a little above the tip.
    const near = pins.filter((q) => q.shown).map((q) => ({ q: q.p, d: Math.min(Math.hypot(q.x - p[0], q.y - p[1]), Math.hypot(q.x - p[0], q.y - reach() - p[1])) })).sort((a, b) => a.d - b.d || Number(!!b.q.drag) - Number(!!a.q.drag))[0];
    const under = stage.hit(run, ...p);
    return near && near.d < reach() * 0.95 ? near.q : under;
  };
  let drag: { part: Part; offset: Point } | null = null, press: { x: number; y: number; moved: boolean } | null = null;
  canvas.addEventListener("touchstart", (e) => { const t = e.touches[0]; if (t && e.touches.length === 1 && grab(where(t))?.drag) e.preventDefault(); }, { passive: false });
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    const p = where(e), part = grab(p);
    press = { x: e.clientX, y: e.clientY, moved: false };
    if (part?.drag) { const { at } = track(part); drag = { part, offset: [at[0] - p[0], at[1] - p[1]] }; canvas.setPointerCapture(e.pointerId); }
  });
  canvas.addEventListener("pointermove", (e) => {
    const p = where(e);
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5) press.moved = true;
    if (drag) {
      if (!press?.moved) return;
      const d = drag.part.drag!, { c } = track(drag.part);
      change(c.id, c.min + progress([p[0] + drag.offset[0], p[1] + drag.offset[1]], d.from, d.to) * (c.max - c.min));
      if (d.restart) run.restart();
      canvas.style.cursor = "grabbing";
    } else if (e.pointerType === "mouse") {
      const part = grab(p);
      if (part?.id !== hovered) { hovered = part?.id; dirty = true; canvas.title = part?.name ?? ""; }
      canvas.style.cursor = part?.drag ? "grab" : part ? "pointer" : "";
    }
  });
  const release = () => { drag = press = null; canvas.style.cursor = ""; };
  // A press that did not move is a tap. This also covers touch, where a draggable part gets no click event.
  canvas.addEventListener("pointerup", (e) => {
    const tapped = press && !press.moved, part = tapped ? grab(where(e)) : undefined;
    release();
    if (!tapped) return;
    if (part?.tap) change(part.tap, 1 - run.scope[part.tap]!);
    choose(part?.id);
  });
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("pointerleave", () => { hovered = undefined; dirty = true; });

  const spot = (p: Part): Point => {
    const middle = place(pose(p, run), heart(scene, p)); if (!p.drag) return middle;
    // A handle stays on the thing itself, unless the thing sits well away from the line it is dragged along.
    const { at } = track(p); return Math.hypot(at[0] - middle[0], at[1] - middle[1]) < 90 ? middle : at;
  };
  /** Chooses which pins to show: everything that can be moved, then others as long as they keep clear of each other. */
  function arrange(): void {
    const wide = canvas.clientWidth / 1000, taken: Point[] = [];
    for (const q of pins) {
      const at = spot(q.p), clear = taken.every((t) => Math.hypot(t[0] - at[0], t[1] - at[1]) * wide > 74);
      q.shown = !!q.p.drag || !!q.p.tap || (clear && taken.length < 6);
      if (q.shown) taken.push(at);
      q.e.hidden = !q.shown;
    }
  }
  function pointers(now: number): void {
    const wide = canvas.clientWidth / 1000, k = canvas.width / 1000, beat = calm ? 0.5 : (Math.sin(now / 300) + 1) / 2;
    for (const q of pins) {
      if (!q.shown && q.p.id !== chosen) { q.e.hidden = true; continue; }
      [q.x, q.y] = spot(q.p); q.e.hidden = false;
      q.e.classList.toggle("on", q.p.id === chosen);
      q.e.style.transform = `translate(${(canvas.offsetLeft + q.x * wide).toFixed(1)}px,${(canvas.offsetTop + q.y * wide).toFixed(1)}px)`;
      if (!touched && (q.p.drag || q.p.tap)) { g.save(); g.scale(k, k); g.beginPath(); g.arc(q.x, q.y, (9 + beat * 13) / wide, 0, 7); g.fillStyle = `rgba(79,70,229,${0.34 - beat * 0.22})`; g.fill(); g.restore(); }
    }
    if (chosen) {
      // The note goes where it hides the least of the part, and of the other end of its drag, and stays as near as it can.
      if (noted !== chosen) {
        const p = scene.parts.find((q) => q.id === chosen)!, b = bounds(p.outline), [cx, cy] = spot(p), W = sheet.clientWidth, H = sheet.clientHeight, w = note.offsetWidth, h = note.offsetHeight, gap = 14;
        const half = [((b.x1 - b.x0) / 2) * wide, ((b.y1 - b.y0) / 2) * wide] as const, x = cx * wide, y = canvas.offsetTop + cy * wide;
        const shared = (left: number, at: number, x0: number, y0: number, x1: number, y1: number) => Math.max(0, Math.min(left + w, x1) - Math.max(left, x0)) * Math.max(0, Math.min(at + h, y1) - Math.max(at, y0));
        // The pin itself must stay clear: it stands about 52 above its point, and swings a little with its part.
        const tries = [0, W - w, x + half[0] + gap, x - half[0] - gap - w, x + 40 + gap, x - 40 - gap - w, x - w / 2].map((v) => Math.min(W - w, Math.max(0, v))).flatMap((left) => [Math.min(y - 52, y - half[1]) - gap - h, y - 52 - gap - h, y - h / 2, y + 8 + gap, y + half[1] + gap].map((t) => { const at = Math.min(H - h, Math.max(0, t)); return { left, at, cost: shared(left, at, x - half[0], y - half[1], x + half[0], y + half[1]) / 40 + (shared(left, at, x - 40, y - 56, x + 40, y + 12) ? 5000 : 0) + Math.min(left, W - w - left) * 1.5 + Math.hypot(left + w / 2 - x, at + h / 2 - y) }; }));
        const best = tries.reduce((a, c) => (c.cost < a.cost ? c : a));
        note.style.setProperty("--x", `${best.left.toFixed(0)}px`); note.style.setProperty("--y", `${(best.at + h / 2).toFixed(0)}px`); noted = chosen;
      }
    }
  }

  let last = 0;
  function frame(now: number): void {
    if (stopped) return;
    requestAnimationFrame(frame);
    const gap = last ? (now - last) / 1000 : 0; last = now;
    if (!visible) return;
    if (glide) {
      const u = Math.min(1, (now - glide.start) / 700), ease = u * u * (3 - 2 * u);
      for (const k of Object.keys(glide.to)) run.set(k, glide.from[k]! + (glide.to[k]! - glide.from[k]!) * ease);
      if (Object.keys(glide.to).some((k) => run.startsFrom(k))) run.restart();
      if (u === 1) glide = null;
      sync();
    }
    if (playing && !drag?.part.drag!.restart) run.advance(gap);
    if (!playing && !dirty && (touched || calm)) return;
    dirty = false;
    const width = Math.round(Math.min(canvas.clientWidth * Math.min(devicePixelRatio || 1, 2), 1800)), height = Math.round((width * scene.height) / 1000);
    if (!width) return;
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    stage.draw(g, run, width, chosen ?? hovered);
    pointers(now);
    for (const r of readouts) r.update();
  }

  const seen = new IntersectionObserver(([entry]) => { visible = entry!.isIntersecting; dirty = true; });
  seen.observe(canvas);
  const sized = new ResizeObserver(() => { arrange(); dirty = true; });
  sized.observe(canvas);
  canvas.width = 1000; canvas.height = scene.height;
  choose(undefined); label(); sync();
  requestAnimationFrame(frame);
  return { element, allowQuestions, stop: () => { stopped = true; seen.disconnect(); sized.disconnect(); } };
}
