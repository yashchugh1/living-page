import type { Answer } from "../ai/pipeline.ts";
import { bounds, progress, type Point } from "../engine/geometry.ts";
import type { Pixels } from "../engine/ink.ts";
import { place, pose, show, Stage, type MakeSurface } from "../engine/render.ts";
import { Runtime } from "../engine/runtime.ts";
import type { Control, Part, Scene } from "../engine/scene.ts";
import { el } from "./dom.ts";

export const surface: MakeSurface = (width, height) => Object.assign(document.createElement("canvas"), { width, height });

export interface PlayerOptions {
  scene: Scene; photo: Pixels;
  /** Extra buttons for the row under the controls. */
  actions?: HTMLElement[];
}
/** Answers a typed question about what the page is showing. */
export type AskPlayer = (now: Record<string, string>, question: string) => Promise<Answer>;
export interface Player {
  element: HTMLElement; stop(): void;
  /** Adds the box for typed questions, without disturbing what the person is doing. */
  allowQuestions(ask: AskPlayer): void;
}

/** The working page: the photo that moves, with its controls beside it. */
export function createPlayer({ scene, photo, actions = [] }: PlayerOptions): Player {
  const run = new Runtime(scene), stage = new Stage(photo, scene, surface), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let playing = !calm, touched = false, chosen: string | undefined, hovered: string | undefined, dirty = true, visible = true, stopped = false;
  let glide: { from: Record<string, number>; to: Record<string, number>; start: number } | null = null;

  const canvas = el("canvas", { role: "img", "aria-label": `${scene.title}. ${scene.summary}` });
  const g = canvas.getContext("2d")!;
  const caption = el("p", { class: "caption", "aria-live": "polite" });
  const partButtons = new Map(scene.parts.filter((p, i) => scene.parts.findIndex((q) => q.name === p.name) === i).map((p) => [p.id, el("button", { type: "button", "aria-pressed": "false", onclick: () => { choose(chosen === p.id ? undefined : p.id); } }, p.name)]));

  function choose(id: string | undefined): void {
    chosen = id; dirty = true;
    const part = scene.parts.find((p) => p.id === id);
    caption.replaceChildren(...(part ? [el("strong", {}, part.name), ` ${part.explain}`] : [hint]));
    for (const [key, b] of partButtons) b.setAttribute("aria-pressed", String(key === id));
  }
  const canDrag = scene.parts.some((p) => p.drag), canTap = scene.parts.some((p) => p.tap);
  const hint = `${canDrag ? "Drag the blue handle on the picture" : canTap ? "Tap the blue ring on the picture" : "Move the controls"}, or tap any part to see what it does.`;

  // Controls. Each keeps itself in step with the runtime, whoever changed the value.
  const refresh: (() => void)[] = [];
  const change = (id: string, v: number) => { glide = null; touched = true; run.set(id, v); if (run.startsFrom(id)) run.restart(); sync(); };
  const sync = () => { dirty = true; for (const f of refresh) f(); };
  const control = (c: Control): HTMLElement => {
    const id = `control-${c.id}`;
    if (c.kind === "toggle") {
      const b = el("button", { type: "button", id, role: "switch", class: "switch", onclick: () => { change(c.id, 1 - run.scope[c.id]!); } }), word = el("span");
      refresh.push(() => { const on = run.scope[c.id] === 1; b.setAttribute("aria-checked", String(on)); word.textContent = on ? c.on ?? "On" : c.off ?? "Off"; });
      b.append(el("i"), word);
      return el("div", { class: "control" }, el("label", { for: id }, c.label), b);
    }
    const input = el("input", { type: "range", id, min: c.min, max: c.max, step: c.step, oninput: () => { change(c.id, Number(input.value)); } }), out = el("output", { for: id });
    refresh.push(() => {
      const v = run.scope[c.id]!, words = `${show(run, c.id)}${c.unit ? ` ${c.unit}` : ""}`;
      if (Number(input.value) !== v) input.value = String(v);
      out.textContent = words; input.setAttribute("aria-valuetext", words); input.style.setProperty("--at", `${((v - c.min) / (c.max - c.min)) * 100}%`);
    });
    return el("div", { class: "control" }, el("label", { for: id }, c.label), out, input);
  };

  const readouts = scene.values.filter((v) => v.label).slice(0, 6).map((v) => {
    const out = el("dd");
    return { node: el("div", {}, el("dt", {}, v.label), out), update: () => { const s = `${show(run, v.id)}${v.unit ? ` ${v.unit}` : ""}`; if (out.textContent !== s) out.textContent = s; } };
  });

  const play = el("button", { type: "button", class: "plain", onclick: () => { playing = !playing; label(); } });
  const label = () => { play.textContent = playing ? "Pause" : "Play"; };
  const again = el("button", { type: "button", class: "plain", onclick: () => { glide = null; for (const c of scene.controls) run.set(c.id, c.default); run.restart(); touched = false; choose(undefined); reply.replaceChildren(); sync(); } }, "Start again");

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
    const box = el("input", { id: "question", type: "text", maxlength: 300, placeholder: "What if…", autocomplete: "off", enterkeyhint: "send" }), send = el("button", { type: "submit", class: "solid" }, "Ask");
    reply.before(el("form", { class: "ask", onsubmit: async (e: Event) => {
      e.preventDefault();
      const q = box.value.trim();
      if (!q || send.disabled) return;
      send.disabled = true; reply.textContent = "Claude is thinking…";
      try { const a = await ask(Object.fromEntries([...scene.controls, ...scene.values.filter((v) => v.label)].map((x) => [x.label!, `${show(run, x.id)} ${x.unit ?? ""}`.trim()])), q); box.value = ""; answer(a.answer, a.set, a.look); }
      catch (err) { reply.textContent = (err as Error).message; }
      send.disabled = false;
    } }, el("label", { for: "question" }, "Ask your own question"), box, send));
  }

  const doubts = scene.unreadable.length || scene.confidence === "low"
    ? el("details", { class: "doubts", open: scene.confidence === "low" }, el("summary", {}, scene.confidence === "low" ? "Claude is unsure about this one. Check it before you trust it." : "What Claude was unsure about"), el("ul", {}, ...scene.unreadable.map((u) => el("li", {}, u))))
    : null;

  const sheet = el("figure", { class: "sheet", style: `--ratio:${1000 / scene.height}` }, canvas);
  const element = el("section", { class: "work", "aria-label": scene.title },
    el("div", { class: "picture" }, sheet, caption, el("div", { class: "chips parts", role: "group", "aria-label": "Parts" }, ...partButtons.values())),
    el("div", { class: "panel" },
      el("h2", {}, scene.title), el("p", {}, scene.summary),
      ...scene.controls.map(control),
      readouts.length ? el("dl", {}, ...readouts.map((r) => r.node)) : null,
      chips.length ? el("div", { class: "chips", role: "group", "aria-label": "What if" }, ...chips) : null,
      reply, doubts,
      el("div", { class: "row" }, play, again, ...actions)));

  // Touch: a finger on a handle moves the part; anywhere else it scrolls the page as usual.
  const where = (e: { clientX: number; clientY: number }): Point => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 1000, ((e.clientY - r.top) / r.width) * 1000]; };
  const track = (p: Part): { at: Point; c: Control; share: number } => {
    const d = p.drag!, c = scene.controls.find((c) => c.id === d.control)!, share = (run.scope[c.id]! - c.min) / (c.max - c.min);
    return { c, share, at: [d.from[0] + (d.to[0] - d.from[0]) * share, d.from[1] + (d.to[1] - d.from[1]) * share] };
  };
  const reach = () => 26 * (1000 / Math.max(1, canvas.clientWidth));
  const grab = (p: Point): Part | undefined => {
    const near = scene.parts.filter((q) => q.drag).map((q) => ({ q, d: Math.hypot(track(q).at[0] - p[0], track(q).at[1] - p[1]) })).sort((a, b) => a.d - b.d)[0];
    const under = stage.hit(run, ...p);
    return under?.drag ? under : near && near.d < reach() ? near.q : under;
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

  function handles(now: number): void {
    const k = canvas.width / 1000, beat = calm ? 0.5 : (Math.sin(now / 260) + 1) / 2, r = 13 * Math.max(1, 560 / Math.max(1, canvas.clientWidth));
    g.save(); g.scale(k, k);
    for (const p of scene.parts) {
      if (!p.drag && !(p.tap && !touched)) continue;
      const b = bounds(p.outline), [x, y] = p.drag ? track(p).at : place(pose(p, run), [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]);
      if (!touched) { g.beginPath(); g.arc(x, y, r * (1.35 + beat * 0.7), 0, 7); g.fillStyle = `rgba(18,56,224,${0.28 - beat * 0.16})`; g.fill(); }
      g.beginPath(); g.arc(x, y, r, 0, 7);
      // An open ring, so that print under the handle stays readable.
      g.strokeStyle = "#ffffff"; g.lineWidth = r * 0.62; g.stroke(); g.strokeStyle = "#1238e0"; g.lineWidth = r * 0.36; g.stroke();
    }
    g.restore();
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
    handles(now);
    for (const r of readouts) r.update();
  }

  const seen = new IntersectionObserver(([entry]) => { visible = entry!.isIntersecting; dirty = true; });
  seen.observe(canvas);
  const sized = new ResizeObserver(() => { dirty = true; });
  sized.observe(canvas);
  canvas.width = 1000; canvas.height = scene.height;
  choose(undefined); label(); sync();
  requestAnimationFrame(frame);
  return { element, allowQuestions, stop: () => { stopped = true; seen.disconnect(); sized.disconnect(); } };
}
