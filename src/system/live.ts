import type { Scope } from "../engine/expr.ts";
import { formulasOf, type Fact, type Journey, type Step, type System } from "./system.ts";

export interface Load { /** Items arriving a second. */ arriving: number; capacity: number; /** Share of what it can take: 1 is full. */ share: number; waiting: number; up: boolean; /** Whether anything still reaches it. */ reached: boolean }
export interface Walked extends Step { /** Milliseconds this step takes now, with any queue. */ takes: number; /** The clock when it is done. */ clock: number; /** The journey ends here, because this station is off. */ stuck: boolean }

/** Runs a system: what flows where, how full each station is, what waits, and where one item goes. */
export class Live {
  readonly system: System; readonly scope: Scope = {}; readonly rates = new Map<string, number>(); readonly loads = new Map<string, Load>();
  private readonly f: ReturnType<typeof formulasOf>; private readonly sources: Set<string>;
  constructor(system: System) {
    this.system = system; this.f = formulasOf(system);
    const fed = new Set(system.links.map((l) => l.to));
    this.sources = new Set([...system.stations.filter((s) => !fed.has(s.id)).map((s) => s.id), ...system.journeys.slice(0, 1).map((j) => j.steps[0]!.at)]);
    this.reset();
  }
  reset(): void {
    for (const c of this.system.controls) this.scope[c.id] = c.default;
    for (const s of this.system.stations) { this.scope[`up_${s.id}`] = 1; this.loads.set(s.id, { arriving: 0, capacity: Infinity, share: 0, waiting: 0, up: true, reached: true }); }
    this.settle();
  }
  set(id: string, v: number): void { this.scope[id] = v; this.settle(); }
  setAll(set: Record<string, number>, off: string[] = []): void { Object.assign(this.scope, set); for (const s of off) this.scope[`up_${s}`] = 0; this.settle(); }
  isUp(id: string): boolean { return this.scope[`up_${id}`] !== 0; }
  turn(id: string, on: boolean): void { this.scope[`up_${id}`] = +on; if (on) this.loads.get(id)!.waiting = 0; this.settle(); }
  private read(e: string | number): number { const v = this.f(e)(this.scope); return Number.isFinite(v) ? v : 0; }

  /** Works out every flow for the settings as they are now. */
  settle(): void {
    const { system, scope } = this;
    for (const v of system.values) scope[v.id] = this.f(v.expr)(scope);
    const wanted = new Map(system.links.map((l) => [l.id, Math.max(0, this.read(l.rate))])), capacity = new Map(system.stations.map((s) => [s.id, s.capacity == null ? Infinity : Math.max(0, this.read(s.capacity))]));
    // How much of its normal work each station passes on. Starts at the sources and spreads, so nothing flows past a break.
    let passes = new Map(system.stations.map((s) => [s.id, 0]));
    const reach = new Map<string, number>();
    for (let round = 0; round <= system.stations.length + 1; round++) {
      const next = new Map<string, number>(); reach.clear();
      for (const l of system.links) if (wanted.get(l.id)! > 0) reach.set(l.to, Math.max(reach.get(l.to) ?? 0, passes.get(l.from)!));
      for (const s of system.stations) {
        const arriving = system.links.reduce((sum, l) => (l.to === s.id ? sum + wanted.get(l.id)! * passes.get(l.from)! : sum), 0), cap = capacity.get(s.id)!;
        next.set(s.id, this.isUp(s.id) ? (this.sources.has(s.id) ? 1 : reach.get(s.id) ?? 0) * (arriving > cap ? cap / arriving : 1) : 0);
      }
      const same = [...next].every(([k, v]) => Math.abs(v - passes.get(k)!) < 1e-9); passes = next; if (same) break;
    }
    for (const l of system.links) this.rates.set(l.id, wanted.get(l.id)! * passes.get(l.from)!);
    for (const s of system.stations) {
      const load = this.loads.get(s.id)!, cap = capacity.get(s.id)!;
      load.arriving = system.links.reduce((sum, l) => (l.to === s.id ? sum + this.rates.get(l.id)! : sum), 0);
      load.capacity = cap; load.up = this.isUp(s.id); load.reached = this.sources.has(s.id) || (reach.get(s.id) ?? 0) > 0;
      load.share = !load.up || !load.arriving ? 0 : cap === Infinity ? 0 : cap ? load.arriving / cap : Infinity;
      scope[`load_${s.id}`] = Math.min(9.99, load.share) * 100;
    }
    scope.time = this.answerTime(system.journeys[0]!);
  }
  /** Lets queues grow and drain. Returns true when any of them changed. */
  advance(seconds: number): boolean {
    let moved = false;
    for (const load of this.loads.values()) {
      const out = load.up ? load.capacity : 0, change = (load.arriving - out) * seconds; if (load.up && load.capacity === Infinity || change < 0 && !load.waiting) { if (load.waiting) { load.waiting = 0; moved = true; } continue; }
      const now = Math.max(0, load.waiting + change); if (now !== load.waiting) { load.waiting = now; moved = true; }
    }
    if (moved) this.scope.time = this.answerTime(this.system.journeys[0]!);
    return moved;
  }
  /** The usual time, stretched as the station fills, plus the queue in front of it. */
  private takes(step: Step): number {
    const s = this.system.stations.find((s) => s.id === step.at)!, load = this.loads.get(s.id)!, own = Math.max(0, this.read(step.ms ?? s.ms));
    if (!own || step.ms != null) return own;
    if (load.capacity === Infinity) return own;
    // Sakasegawa's estimate of the wait at a station with several servers; their number follows from its speed and capacity.
    const full = Math.min(0.98, load.share), servers = Math.max(1, (load.capacity * own) / 1000), wait = (own * full ** (Math.sqrt(2 * (servers + 1)) - 1)) / (servers * (1 - full));
    return own + wait + (load.waiting && load.capacity ? (load.waiting / load.capacity) * 1000 : 0);
  }
  /** The steps one item takes with the settings as they are. It stops at a station that is off. */
  walk(journey: Journey): Walked[] {
    const out: Walked[] = []; let clock = 0;
    for (const step of journey.steps) {
      if (step.when != null && !this.read(step.when)) continue;
      const stuck = !this.isUp(step.at), takes = stuck ? 0 : this.takes(step); clock += takes;
      out.push({ ...step, takes, clock, stuck }); if (stuck) break;
    }
    return out;
  }
  /** Milliseconds until the person has their answer. Not a number when they never get one. */
  answerTime(journey: Journey): number {
    const steps = this.walk(journey), at = steps.findIndex((s) => s.answered), stuck = steps.findIndex((s) => s.stuck);
    if (stuck >= 0 && (at < 0 || stuck <= at)) return NaN;
    return (at >= 0 ? steps[at]! : steps.at(-1))?.clock ?? 0;
  }
  measure(name: string): number { return this.scope[name]!; }
  holds(e: string | number): boolean { return !!this.read(e); }
  number(e: string | number): number { return this.read(e); }
  /** Fills {name} places in a sentence. */
  fill(text: string): string {
    return text.replace(/\{(\w+)\}/g, (_, name: string) => {
      const c = this.system.controls.find((c) => c.id === name), v = this.scope[name]!;
      if (c?.kind === "toggle") return v ? c.on ?? "yes" : c.off ?? "no";
      return format(v, c ? places(c.step) : this.system.values.find((x) => x.id === name)?.digits ?? 0);
    });
  }
  facts(step: Step): Fact[] { return step.data.filter((d) => d.when == null || this.holds(d.when)).map((d) => ({ name: d.name, value: this.fill(d.value) })); }
}

export const places = (step: number) => Math.min(3, (String(step).split(".")[1] ?? "").length);
export const format = (v: number, digits = 0) => (Number.isFinite(v) ? v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits }) : "none");
/** A number with its unit. A unit that starts with $ puts the sign in front: "$ an hour" gives "$40 an hour". */
export const withUnit = (v: number, digits: number, unit = "") => { const money = unit.startsWith("$"), rest = money ? unit.slice(1).trim() : unit; return `${money ? "$" : ""}${format(v, digits)}${rest === "%" ? "%" : rest ? ` ${rest}` : ""}`; };
/** A span of time in the unit a person would use. */
export function span(ms: number): string {
  if (!Number.isFinite(ms)) return "never";
  if (ms < 1) return "under 1 ms";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const s = ms / 1000; if (s < 90) return `${s.toFixed(s < 10 ? 1 : 0)} s`;
  const m = s / 60; if (m < 90) return `${Math.round(m)} min`;
  const h = m / 60; return h < 36 ? `${Math.round(h)} h` : `${Math.round(h / 24)} days`;
}

/** The shortest way from one station to another along the links, in either direction. Both ends are included. */
export function between(system: System, a: string, b: string): string[] {
  const came = new Map<string, string>([[a, ""]]), queue = [a];
  for (let at = queue.shift(); at && !came.has(b); at = queue.shift()) for (const l of system.links) { const to = l.from === at ? l.to : l.to === at ? l.from : null; if (to && !came.has(to)) { came.set(to, at); queue.push(to); } }
  if (!came.has(b)) return Array.from({ length: 99 }, () => a);
  const path: string[] = []; for (let at = b; at; at = came.get(at)!) path.unshift(at);
  return path;
}
