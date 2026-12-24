import { compile, RESERVED, type Formula } from "../engine/expr.ts";
import type { Check, Control, Expr, Problem, Value } from "../engine/scene.ts";

/** What a station looks like in the 3D world. */
export const KINDS = {
  phone: "a phone app that a person uses", web: "a website or web app on a laptop", desk: "a screen where staff work", person: "a person or a team",
  gateway: "a front door: API gateway, login, load balancer", service: "a backend service or server", decision: "a place that weighs things up and decides", filter: "rules, checks, cleaning or stream processing",
  queue: "a queue or event stream", memory: "a fast lookup: cache or feature store", database: "a database", storage: "bulk storage: data lake, files, warehouse",
  model: "a machine learning or AI model answering live", training: "a job that trains or builds a model", monitor: "monitoring and alerts", message: "sending a message: push, email, SMS", outside: "another company's system",
} as const;
export type Kind = keyof typeof KINDS;

export interface SystemControl extends Control { /** "item" controls describe the one thing being followed; the rest change the whole system. */ group: "system" | "item" }
export interface Zone { id: string; name: string }
/** How a model adds up its answer: a starting point, then a push from each input. */
export interface Inside { base: Expr; inputs: { name: string; push: Expr }[]; score: string; cut?: string }
export interface Station {
  id: string; name: string; kind: Kind; zone: string; explain: string; /** What happens when it is switched off. */ without: string;
  tech?: string; /** Usual time to deal with one item. */ ms: Expr; /** How many a second it can deal with. */ capacity?: Expr; inside?: Inside;
}
export interface Link { id: string; from: string; to: string; carries: string; /** Items a second. */ rate: Expr; background?: boolean }
export interface Fact { name: string; value: string; when?: Expr }
export interface Step { at: string; title: string; says: string; data: Fact[]; when?: Expr; ms?: Expr; /** The person has their answer once this step is done. */ answered?: boolean }
export interface Journey { id: string; name: string; steps: Step[] }
export interface Guess { question: string; set: Record<string, number>; off: string[]; /** A labelled value, "time" or "load_<station>". */ about: string; answer: string }
export interface SystemCheck extends Check { off: string[] }

export interface System {
  title: string; summary: string; /** What one travelling thing is called, such as "payment". */ item: string; assumptions: string[];
  zones: Zone[]; stations: Station[]; links: Link[]; controls: SystemControl[]; values: Value[]; journeys: Journey[]; guesses: Guess[]; checks: SystemCheck[];
}

export const MOST = { zones: 5, stations: 18, links: 36, controls: 9, values: 40, journeys: 4, steps: 16, guesses: 6, checks: 12 };

const ID = /^[A-Za-z][A-Za-z0-9_]{0,29}$/;
type Json = Record<string, unknown>;
const isObject = (x: unknown): x is Json => typeof x === "object" && x !== null && !Array.isArray(x);

/** Reads untrusted JSON into a system, reporting everything wrong at once. `system` is null when anything is. */
export function parseSystem(input: unknown): { system: System | null; problems: Problem[] } {
  const problems: Problem[] = [], bad = (where: string, what: string) => { problems.push({ where, what }); };
  if (!isObject(input)) return { system: null, problems: [{ where: "system", what: "must be one JSON object" }] };

  const text = (o: Json, key: string, where: string, max: number): string => {
    const v = o[key]; if (typeof v === "string" && v.trim()) return v.trim().slice(0, max);
    bad(`${where}.${key}`, "needs some text"); return "";
  };
  const maybeText = (o: Json, key: string, where: string, max: number) => (o[key] == null || o[key] === "" ? undefined : text(o, key, where, max));
  const list = (v: unknown, where: string, most: number, least = 0): Json[] => {
    const all = Array.isArray(v) ? v : (v != null && bad(where, "must be a list"), []);
    if (all.length > most) bad(where, `has ${all.length} items; the most is ${most}`);
    if (all.length < least) bad(where, `has ${all.length} items; it needs at least ${least}`);
    return all.slice(0, most).filter((x, i) => isObject(x) || (bad(`${where}[${i}]`, "must be an object"), false)) as Json[];
  };
  const called = (o: Json, i: number) => (typeof o.id === "string" ? o.id.slice(0, 30) : i);
  const seen = new Set<string>(), names = new Set<string>();
  // Zones, links and journeys never appear in formulas, so their names only have to differ within their own list.
  const own = { zone: new Set<string>(), link: new Set<string>(), journey: new Set<string>() };
  const id = (o: Json, where: string, used = seen): string => {
    const v = o.id;
    if (typeof v !== "string" || !ID.test(v)) { bad(`${where}.id`, "must be a short name made of letters, digits and _"); return ""; }
    if (used.has(v)) bad(`${where}.id`, `"${v}" is used twice; every id must be different`);
    if (used === seen && (RESERVED.has(v) || v === "time" || /^(up|load)_/.test(v))) bad(`${where}.id`, `"${v}" is a built-in name; choose another`);
    used.add(v); return v;
  };
  const expr = (v: unknown, where: string, known: ReadonlySet<string> = names): Expr => {
    if (typeof v === "boolean") return +v;
    try { compile(v as Expr, known); return v as Expr; } catch (e) { bad(where, `${(e as Error).message} in ${JSON.stringify(v)?.slice(0, 120) ?? "a missing formula"}`); return 0; }
  };
  const maybe = (o: Json, key: string, where: string) => (o[key] == null ? undefined : expr(o[key], `${where}.${key}`));
  const number = (o: Json, key: string, where: string, fallback?: number): number => {
    const v = o[key]; if (typeof v === "number" && Number.isFinite(v)) return v;
    if (v !== undefined || fallback === undefined) bad(`${where}.${key}`, "must be a number"); return fallback ?? 0;
  };
  const filled = (o: Json, key: string, where: string, max: number) => {
    const t = text(o, key, where, max);
    for (const [, name] of t.matchAll(/\{(\w+)\}/g)) if (!names.has(name!)) bad(`${where}.${key}`, `{${name}} is not a control or a value`);
    return t;
  };

  // Names first: formulas may use any control, any station's up_ name, and any value listed before.
  const zones = list(input.zones, "zones", MOST.zones, 1).map((o, i): Zone => ({ id: id(o, `zones[${called(o, i)}]`, own.zone), name: text(o, "name", `zones[${called(o, i)}]`, 40) }));
  const rawStations = list(input.stations, "stations", MOST.stations, 3);
  const stationIds = rawStations.map((o, i) => id(o, `stations[${called(o, i)}]`));
  for (const s of stationIds) if (s) names.add(`up_${s}`);
  const controls = list(input.controls, "controls", MOST.controls, 1).map((o, i): SystemControl => {
    const where = `controls[${called(o, i)}]`, kind = o.kind === "toggle" ? "toggle" : "slider";
    if (o.kind !== "toggle" && o.kind !== "slider") bad(`${where}.kind`, 'must be "slider" or "toggle"');
    const c: SystemControl = {
      id: id(o, where), label: text(o, "label", where, 48), kind, min: kind === "toggle" ? 0 : number(o, "min", where), max: kind === "toggle" ? 1 : number(o, "max", where),
      step: kind === "toggle" ? 1 : number(o, "step", where, 0), default: number({ default: typeof o.default === "boolean" ? +o.default : o.default }, "default", where),
      unit: maybeText(o, "unit", where, 16), on: maybeText(o, "on", where, 24), off: maybeText(o, "off", where, 24), group: o.group === "item" ? "item" : "system",
    };
    if (c.min >= c.max) bad(where, "min must be smaller than max");
    if (c.default < c.min || c.default > c.max) bad(`${where}.default`, `must be between ${c.min} and ${c.max}`);
    if (c.step <= 0) c.step = (c.max - c.min) / 100;
    names.add(c.id); return c;
  });
  const values = list(input.values, "values", MOST.values).map((o, i): Value => {
    const where = `values[${called(o, i)}]`, e = expr(o.expr, `${where}.expr`);
    const v: Value = { id: id(o, where), expr: e, label: maybeText(o, "label", where, 48), unit: maybeText(o, "unit", where, 16), digits: Math.min(4, Math.max(0, Math.round(number(o, "digits", where, 0)))) };
    names.add(v.id); return v;
  });
  const isStation = (v: unknown, where: string): string => { if (typeof v === "string" && stationIds.includes(v)) return v; bad(where, `${JSON.stringify(v)} is not one of the stations`); return stationIds[0] ?? ""; };

  const stations = rawStations.map((o, i): Station => {
    const where = `stations[${called(o, i)}]`;
    if (typeof o.kind !== "string" || !Object.hasOwn(KINDS, o.kind)) bad(`${where}.kind`, `must be one of ${Object.keys(KINDS).join(", ")}`);
    if (!zones.some((z) => z.id === o.zone)) bad(`${where}.zone`, `${JSON.stringify(o.zone)} is not one of the zones`);
    const s: Station = { id: stationIds[i]!, name: text(o, "name", where, 32), kind: o.kind as Kind, zone: String(o.zone), explain: text(o, "explain", where, 420), without: text(o, "without", where, 300), tech: maybeText(o, "tech", where, 60), ms: o.ms == null ? 0 : expr(o.ms, `${where}.ms`), capacity: maybe(o, "capacity", where) };
    if (isObject(o.inside)) {
      const n = o.inside, w = `${where}.inside`;
      s.inside = { base: expr(n.base ?? 0, `${w}.base`), inputs: list(n.inputs, `${w}.inputs`, 8, 1).map((x, k) => ({ name: text(x, "name", `${w}.inputs[${k}]`, 48), push: expr(x.push, `${w}.inputs[${k}].push`) })), score: typeof n.score === "string" ? n.score : "", cut: typeof n.cut === "string" ? n.cut : undefined };
      if (!values.some((v) => v.id === s.inside!.score)) bad(`${w}.score`, "must be the id of a value");
      if (s.inside.cut && !names.has(s.inside.cut)) bad(`${w}.cut`, "must be the id of a control or a value");
    }
    return s;
  });
  for (const z of zones) if (!stations.some((s) => s.zone === z.id)) bad(`zones[${z.id}]`, "has no stations in it");
  const links = list(input.links, "links", MOST.links, 2).map((o, i): Link => {
    const where = `links[${called(o, i)}]`;
    const l: Link = { id: id(o, where, own.link), from: isStation(o.from, `${where}.from`), to: isStation(o.to, `${where}.to`), carries: text(o, "carries", where, 60), rate: expr(o.rate, `${where}.rate`), background: o.background === true || undefined };
    if (l.from === l.to) bad(where, "starts and ends at the same station");
    return l;
  });
  for (const s of stations) if (!links.some((l) => l.from === s.id || l.to === s.id)) bad(`stations[${s.id}]`, "is not joined to anything");

  const journeys = list(input.journeys, "journeys", MOST.journeys, 1).map((o, i): Journey => {
    const where = `journeys[${called(o, i)}]`;
    return { id: id(o, where, own.journey), name: text(o, "name", where, 48), steps: list(o.steps, `${where}.steps`, MOST.steps, 2).map((x, k): Step => {
      const w = `${where}.steps[${k}]`;
      return { at: isStation(x.at, `${w}.at`), title: filled(x, "title", w, 70), says: filled(x, "says", w, 320), when: maybe(x, "when", w), ms: maybe(x, "ms", w), answered: x.answered === true || undefined,
        data: list(x.data, `${w}.data`, 6).map((f, n) => ({ name: text(f, "name", `${w}.data[${n}]`, 40), value: filled(f, "value", `${w}.data[${n}]`, 60), when: maybe(f, "when", `${w}.data[${n}]`) })) };
    }) };
  });

  const settings = (v: unknown, where: string): Record<string, number> => {
    const out: Record<string, number> = {}; if (v == null) return out;
    if (!isObject(v)) { bad(where, 'must be an object such as {"cut": 60}'); return out; }
    for (const [key, raw] of Object.entries(v)) {
      const c = controls.find((c) => c.id === key), n = typeof raw === "boolean" ? +raw : raw;
      if (!c) bad(where, `"${key}" is not one of the controls`); else if (typeof n !== "number" || !(n >= c.min && n <= c.max)) bad(where, `"${key}" must be a number between ${c.min} and ${c.max}`); else out[key] = n;
    }
    return out;
  };
  const offs = (v: unknown, where: string) => (v == null ? [] : Array.isArray(v) ? v.map((x, i) => isStation(x, `${where}[${i}]`)) : (bad(where, "must be a list of stations"), []));
  const guesses = list(input.guesses, "guesses", MOST.guesses).map((o, i): Guess => {
    const where = `guesses[${i}]`, about = String(o.about);
    if (about !== "time" && !values.some((v) => v.id === about && v.label) && !stationIds.some((s) => about === `load_${s}`)) bad(`${where}.about`, 'must be a value that has a label, "time", or "load_" and a station');
    return { question: text(o, "question", where, 160), set: settings(o.set, `${where}.set`), off: offs(o.off, `${where}.off`), about, answer: text(o, "answer", where, 420) };
  });
  const measured = new Set([...names, "time", ...stationIds.map((s) => `load_${s}`)]);
  const checks = list(input.checks, "checks", MOST.checks, 1).map((o, i): SystemCheck => ({ claim: text(o, "claim", `checks[${i}]`, 200), set: settings(o.set, `checks[${i}].set`), off: offs(o.off, `checks[${i}].off`), expect: expr(o.expect, `checks[${i}].expect`, measured) }));

  const system: System = {
    title: text(input, "title", "system", 70), summary: text(input, "summary", "system", 260), item: maybeText(input, "item", "system", 24) ?? "item",
    assumptions: Array.isArray(input.assumptions) ? input.assumptions.filter((s): s is string => typeof s === "string").slice(0, 10).map((s) => s.slice(0, 200)) : [],
    zones, stations, links, controls, values, journeys, guesses, checks,
  };
  return { system: problems.length ? null : system, problems };
}

/** Compiles formulas of a parsed system. It was validated, so this cannot fail. */
export function formulasOf(system: System): (e: Expr) => Formula {
  const names = new Set(["time", ...system.controls.map((c) => c.id), ...system.values.map((v) => v.id), ...system.stations.flatMap((s) => [`up_${s.id}`, `load_${s.id}`])]), cache = new Map<Expr, Formula>();
  return (e) => { let f = cache.get(e); if (!f) cache.set(e, (f = compile(e, names))); return f; };
}
