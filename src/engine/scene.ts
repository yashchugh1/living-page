import { compile, RESERVED, type Formula } from "./expr.ts";
import { area, type Point } from "./geometry.ts";

/** A formula in the scene language, or a plain number. */
export type Expr = string | number;
export type ExprPoint = [Expr, Expr];

export interface Control {
  id: string; label: string; kind: "slider" | "toggle";
  min: number; max: number; step: number; default: number; unit?: string; on?: string; off?: string;
}
export interface State { id: string; init: Expr; rate: Expr }
export interface Value { id: string; expr: Expr; label?: string; unit?: string; digits?: number }
export interface Move { dx?: Expr; dy?: Expr; rotate?: Expr; scaleX?: Expr; scaleY?: Expr; opacity?: Expr; pivot?: Point }
export interface Part {
  id: string; name: string; explain: string; outline: Point[];
  move?: Move; solid?: boolean; tint?: { color: string; amount: Expr };
  /** With `restart`, dragging sets how the motion begins: time waits at zero until the part is let go. */
  drag?: { control: string; from: Point; to: Point; restart?: boolean }; tap?: string;
}
interface DrawBase { id: string; show?: Expr; under?: boolean }
export type Draw = DrawBase & (
  | { type: "line"; points: ExprPoint[]; color: string; width: Expr; dash?: boolean; curve?: boolean; arrow?: boolean; alpha?: Expr }
  | { type: "flow"; path: Point[]; color: string; speed: Expr; size?: number; spacing?: number; curve?: boolean; closed?: boolean }
  | { type: "glow"; x: Expr; y: Expr; radius: Expr; color: string; strength: Expr }
  | { type: "dot"; x: Expr; y: Expr; radius: Expr; color: string }
  | { type: "text"; x: Expr; y: Expr; text: string; size: number; color: string });
export interface Erase { id: string; outline: Point[] }
export interface WhatIf { question: string; set: Record<string, number>; answer: string }
export interface Check { claim: string; set: Record<string, number>; after?: number; expect: Expr }

export interface Scene {
  title: string; subject: string; summary: string;
  confidence: "high" | "medium" | "low"; unreadable: string[];
  height: number;
  controls: Control[]; state: State[]; values: Value[]; parts: Part[]; draw: Draw[]; erase: Erase[];
  whatIf: WhatIf[]; checks: Check[];
}

/** Something wrong with a scene, worded so that whoever wrote the scene can fix it. */
export interface Problem { where: string; what: string }

export const LIMITS = { controls: 5, state: 12, values: 40, parts: 24, draw: 40, erase: 12, whatIf: 5, checks: 12, points: 120 };

const ID = /^[A-Za-z][A-Za-z0-9_]{0,39}$/;
const COLOR = /^#[0-9a-f]{6}$/i;
type Json = Record<string, unknown>;
const isObject = (x: unknown): x is Json => typeof x === "object" && x !== null && !Array.isArray(x);
const isNumber = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

/**
 * Reads untrusted JSON into a scene. Everything that is wrong is reported at once, because each
 * round trip to Claude costs the person time. `scene` is null when anything is wrong.
 */
export function parseScene(input: unknown, height: number): { scene: Scene | null; problems: Problem[] } {
  const problems: Problem[] = [];
  const bad = (where: string, what: string) => { problems.push({ where, what }); };
  if (!isObject(input)) return { scene: null, problems: [{ where: "scene", what: "must be one JSON object" }] };

  const text = (o: Json, key: string, where: string, max: number, required = true): string => {
    const v = o[key];
    if (typeof v === "string" && v.trim()) return v.trim().slice(0, max);
    if (required) bad(`${where}.${key}`, "needs some text");
    return "";
  };
  const called = (o: Json, i: number) => (typeof o.id === "string" ? o.id.slice(0, 40) : i);
  const optional = (o: Json, key: string, where: string, max: number) => (o[key] == null || o[key] === "" ? undefined : text(o, key, where, max));
  const list = (key: keyof typeof LIMITS): Json[] => {
    const v = input[key];
    if (v === undefined) return [];
    if (!Array.isArray(v)) { bad(key, "must be a list"); return []; }
    if (v.length > LIMITS[key]) bad(key, `has ${v.length} items; the most is ${LIMITS[key]}`);
    return v.slice(0, LIMITS[key]).filter((item, i) => isObject(item) || (bad(`${key}[${i}]`, "must be an object"), false)) as Json[];
  };
  const number = (o: Json, key: string, where: string, fallback?: number): number => {
    const v = o[key];
    if (isNumber(v)) return v;
    if (v === undefined && fallback !== undefined) return fallback;
    bad(`${where}.${key}`, "must be a number");
    return fallback ?? 0;
  };
  const point = (v: unknown, where: string): Point => {
    if (Array.isArray(v) && v.length === 2 && isNumber(v[0]) && isNumber(v[1])) {
      if (v[0] < -60 || v[0] > 1060 || v[1] < -60 || v[1] > height + 60) bad(where, `[${v[0]}, ${v[1]}] is off the photo (0..1000 across, 0..${height} down)`);
      return [v[0], v[1]];
    }
    bad(where, "must be [x, y] with two plain numbers");
    return [0, 0];
  };
  const points = (v: unknown, where: string, least: number): Point[] => {
    if (!Array.isArray(v) || v.length < least) { bad(where, `needs at least ${least} [x, y] points`); return []; }
    if (v.length > LIMITS.points) bad(where, `has ${v.length} points; the most is ${LIMITS.points}`);
    return v.slice(0, LIMITS.points).map((p, i) => point(p, `${where}[${i}]`));
  };
  const color = (o: Json, where: string): string => {
    if (typeof o.color === "string" && COLOR.test(o.color)) return o.color;
    bad(`${where}.color`, 'must be a hex colour such as "#c0392b"');
    return "#000000";
  };

  // Names are collected first: a formula may use any control, state or t, and any value listed before it.
  const names = new Set<string>();
  const seen = new Set<string>();
  const id = (o: Json, where: string, isName = false): string => {
    const v = o.id;
    if (typeof v !== "string" || !ID.test(v)) { bad(`${where}.id`, "must be a short name made of letters, digits and _"); return ""; }
    if (seen.has(v)) bad(`${where}.id`, `"${v}" is used twice; every id must be different`);
    if (isName && RESERVED.has(v)) bad(`${where}.id`, `"${v}" is a built-in name; choose another`);
    seen.add(v);
    return v;
  };
  const expr = (v: unknown, where: string): Expr => {
    if (typeof v === "boolean") return +v;
    try { compile(v as Expr, names); return v as Expr; }
    catch (e) { bad(where, `${(e as Error).message} in ${JSON.stringify(v)?.slice(0, 120) ?? "a missing formula"}`); return 0; }
  };
  const maybe = (o: Json, key: string, where: string): Expr | undefined => (o[key] == null ? undefined : expr(o[key], `${where}.${key}`));

  const controls = list("controls").map((o, i): Control => {
    const where = `controls[${called(o, i)}]`;
    const kind = o.kind === "toggle" ? "toggle" : "slider";
    if (o.kind !== "toggle" && o.kind !== "slider") bad(`${where}.kind`, 'must be "slider" or "toggle"');
    const raw = typeof o.default === "boolean" ? +o.default : o.default;
    const c: Control = {
      id: id(o, where, true), label: text(o, "label", where, 60), kind,
      min: kind === "toggle" ? 0 : number(o, "min", where), max: kind === "toggle" ? 1 : number(o, "max", where),
      step: kind === "toggle" ? 1 : number(o, "step", where, 0), default: number({ default: raw }, "default", where),
      unit: optional(o, "unit", where, 16), on: optional(o, "on", where, 24), off: optional(o, "off", where, 24),
    };
    if (c.min >= c.max) bad(where, "min must be smaller than max");
    if (c.default < c.min || c.default > c.max) bad(`${where}.default`, `must be between ${c.min} and ${c.max}`);
    if (c.step <= 0) c.step = (c.max - c.min) / 100;
    names.add(c.id);
    return c;
  });
  const states = list("state");
  states.forEach((o, i) => { names.add(id(o, `state[${called(o, i)}]`, true)); });
  const controlIds = new Set(controls.map((c) => c.id));
  const values = list("values").map((o, i): Value => {
    const where = `values[${called(o, i)}]`;
    const e = expr(o.expr, `${where}.expr`);
    const v: Value = { id: id(o, where, true), expr: e, label: optional(o, "label", where, 60), unit: optional(o, "unit", where, 16), digits: Math.min(4, Math.max(0, Math.round(number(o, "digits", where, 1)))) };
    names.add(v.id);
    return v;
  });
  const state = states.map((o, i): State => {
    const where = `state[${called(o, i)}]`;
    return { id: o.id as string, init: expr(o.init ?? 0, `${where}.init`), rate: expr(o.rate, `${where}.rate`) };
  });

  const settings = (v: unknown, where: string): Record<string, number> => {
    const out: Record<string, number> = {};
    if (v === undefined) return out;
    if (!isObject(v)) { bad(where, "must be an object such as {\"weight\": 5}"); return out; }
    for (const [key, raw] of Object.entries(v)) {
      const c = controls.find((c) => c.id === key), n = typeof raw === "boolean" ? +raw : raw;
      if (!c) bad(where, `"${key}" is not one of the controls`);
      else if (!isNumber(n) || n < c.min || n > c.max) bad(where, `"${key}" must be a number between ${c.min} and ${c.max}`);
      else out[key] = n;
    }
    return out;
  };

  const parts = list("parts").map((o, i): Part => {
    const where = `parts[${called(o, i)}]`;
    const outline = points(o.outline, `${where}.outline`, 3);
    if (outline.length >= 3 && area(outline) < 30) bad(`${where}.outline`, "is too small to see");
    const part: Part = { id: id(o, where), name: text(o, "name", where, 60), explain: text(o, "explain", where, 400), outline };
    if (o.solid === true) part.solid = true;
    if (isObject(o.move)) {
      const m = o.move, w = `${where}.move`;
      part.move = { dx: maybe(m, "dx", w), dy: maybe(m, "dy", w), rotate: maybe(m, "rotate", w), scaleX: maybe(m, "scaleX", w), scaleY: maybe(m, "scaleY", w), opacity: maybe(m, "opacity", w) };
      if (m.pivot != null) part.move.pivot = point(m.pivot, `${w}.pivot`);
    }
    if (isObject(o.tint)) part.tint = { color: color(o.tint, `${where}.tint`), amount: expr(o.tint.amount, `${where}.tint.amount`) };
    if (isObject(o.drag)) {
      const d = o.drag, w = `${where}.drag`;
      if (typeof d.control !== "string" || !controlIds.has(d.control)) bad(`${w}.control`, `${JSON.stringify(d.control)} is not one of the controls`);
      part.drag = { control: d.control as string, from: point(d.from, `${w}.from`), to: point(d.to, `${w}.to`), restart: d.restart === true || undefined };
      if (Math.hypot(part.drag.from[0] - part.drag.to[0], part.drag.from[1] - part.drag.to[1]) < 10) bad(w, "from and to are too close together to drag between");
    }
    if (o.tap != null) {
      if (!controls.some((c) => c.id === o.tap && c.kind === "toggle")) bad(`${where}.tap`, `${JSON.stringify(o.tap)} is not a toggle control`);
      part.tap = o.tap as string;
    }
    return part;
  });

  const draw = list("draw").flatMap((o, i): Draw[] => {
    const where = `draw[${called(o, i)}]`;
    const base: DrawBase = { id: id(o, where), show: maybe(o, "show", where), under: o.under === true || undefined };
    const e = (key: string) => expr(o[key], `${where}.${key}`);
    switch (o.type) {
      case "line": {
        const raw = Array.isArray(o.points) ? o.points : [];
        if (raw.length < 2 || raw.length > LIMITS.points) bad(`${where}.points`, `needs 2 to ${LIMITS.points} points`);
        const pts = raw.slice(0, LIMITS.points).map((p, k): ExprPoint => Array.isArray(p) && p.length === 2
          ? [expr(p[0], `${where}.points[${k}]`), expr(p[1], `${where}.points[${k}]`)]
          : (bad(`${where}.points[${k}]`, "must be [x, y]"), [0, 0]));
        return [{ ...base, type: "line", points: pts, color: color(o, where), width: o.width == null ? 3 : e("width"), dash: o.dash === true, curve: o.curve === true, arrow: o.arrow === true, alpha: maybe(o, "alpha", where) }];
      }
      case "flow": return [{ ...base, type: "flow", path: points(o.path, `${where}.path`, 2), color: color(o, where), speed: e("speed"), size: Math.min(40, Math.max(1, number(o, "size", where, 6))), spacing: Math.max(8, number(o, "spacing", where, 34)), curve: o.curve === true, closed: o.closed === true }];
      case "glow": return [{ ...base, type: "glow", x: e("x"), y: e("y"), radius: e("radius"), color: color(o, where), strength: e("strength") }];
      case "dot": return [{ ...base, type: "dot", x: e("x"), y: e("y"), radius: e("radius"), color: color(o, where) }];
      case "text": {
        const t = text(o, "text", where, 80);
        for (const [, name] of t.matchAll(/\{(\w+)\}/g)) if (!names.has(name!)) bad(`${where}.text`, `{${name}} is not a control, state or value`);
        return [{ ...base, type: "text", x: e("x"), y: e("y"), text: t, size: number(o, "size", where, 26), color: color(o, where) }];
      }
      default: bad(`${where}.type`, 'must be "line", "flow", "glow", "dot" or "text"'); return [];
    }
  });

  const erase = list("erase").map((o, i): Erase => ({ id: id(o, `erase[${called(o, i)}]`), outline: points(o.outline, `erase[${called(o, i)}].outline`, 3) }));
  const whatIf = list("whatIf").map((o, i): WhatIf => ({ question: text(o, "question", `whatIf[${i}]`, 140), set: settings(o.set, `whatIf[${i}].set`), answer: text(o, "answer", `whatIf[${i}]`, 500) }));
  const checks = list("checks").map((o, i): Check => ({
    claim: text(o, "claim", `checks[${i}]`, 200), set: settings(o.set, `checks[${i}].set`),
    after: Math.min(20, Math.max(0, number(o, "after", `checks[${i}]`, 0))), expect: expr(o.expect, `checks[${i}].expect`),
  }));

  if (!controls.length) bad("controls", "needs at least one control for the person to change");
  if (!parts.length) bad("parts", "needs at least one part");
  if (!checks.length) bad("checks", "needs at least one check that proves the behaviour is right");
  if (!parts.some((p) => p.move || p.tint) && !draw.length) bad("parts", "nothing moves: add a move, a tint or a draw item");

  const scene: Scene = {
    title: text(input, "title", "scene", 80), subject: text(input, "subject", "scene", 60), summary: text(input, "summary", "scene", 500),
    confidence: input.confidence === "high" || input.confidence === "low" ? input.confidence : "medium",
    unreadable: Array.isArray(input.unreadable) ? input.unreadable.filter((s): s is string => typeof s === "string").slice(0, 8).map((s) => s.slice(0, 160)) : [],
    height, controls, state, values, parts, draw, erase, whatIf, checks,
  };
  return { scene: problems.length ? null : scene, problems };
}

/** Compiles one of a parsed scene's formulas. The scene was validated, so this cannot fail. */
export function formulas(scene: Scene): (e: Expr) => Formula {
  const names = new Set([...scene.controls, ...scene.state, ...scene.values].map((x) => x.id));
  const cache = new Map<Expr, Formula>();
  return (e) => {
    let f = cache.get(e);
    if (!f) cache.set(e, (f = compile(e, names)));
    return f;
  };
}
