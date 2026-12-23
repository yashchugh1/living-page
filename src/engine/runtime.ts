import type { Formula, Scope } from "./expr.ts";
import { formulas, type Expr, type Scene } from "./scene.ts";

const STEP = 1 / 120;

/** Controls that a state starts from but that do not steer it afterwards, such as the angle a pendulum is let go at. */
function starters(scene: Scene): Set<string> {
  const values = new Map(scene.values.map((v) => [v.id, v.expr])), controls = new Set(scene.controls.map((c) => c.id));
  const uses = (e: Expr, found = new Set<string>()): Set<string> => {
    for (const name of String(e).match(/[A-Za-z_]\w*/g) ?? []) if (!found.has(name)) { found.add(name); if (values.has(name)) uses(values.get(name)!, found); }
    return found;
  };
  const steering = new Set(scene.state.flatMap((s) => [...uses(s.rate)]));
  return new Set(scene.state.flatMap((s) => [...uses(s.init)]).filter((name) => controls.has(name) && !steering.has(name)));
}

/** Runs a scene: holds the controls, integrates the state and works out every value. Has no display. */
export class Runtime {
  readonly scene: Scene;
  readonly scope: Scope = Object.create(null) as Scope;
  /** How far each flow has travelled, in photo units. */
  readonly travelled: Record<string, number> = {};
  private readonly f: (e: Expr) => Formula;
  private readonly values: { id: string; run: Formula }[];
  private readonly rates: { id: string; run: Formula }[];
  private readonly flows: { id: string; run: Formula }[];
  private owed = 0;
  private readonly starters: ReadonlySet<string>;

  constructor(scene: Scene) {
    this.scene = scene;
    this.f = formulas(scene);
    this.values = scene.values.map((v) => ({ id: v.id, run: this.f(v.expr) }));
    this.rates = scene.state.map((s) => ({ id: s.id, run: this.f(s.rate) }));
    this.flows = scene.draw.flatMap((d) => (d.type === "flow" ? [{ id: d.id, run: this.f(d.speed) }] : []));
    this.starters = starters(scene);
    for (const c of scene.controls) this.scope[c.id] = c.default;
    this.restart();
  }

  /** Whether this control only decides how the motion begins, so that changing it calls for a restart. */
  startsFrom(id: string): boolean { return this.starters.has(id); }

  /** Back to time zero, keeping the controls where they are. */
  restart(): void {
    this.scope.t = 0;
    this.owed = 0;
    for (const s of this.scene.state) this.scope[s.id] = 0;
    this.derive();
    for (const s of this.scene.state) this.scope[s.id] = this.f(s.init)(this.scope);
    for (const fl of this.flows) this.travelled[fl.id] = 0;
    this.derive();
  }

  set(id: string, value: number): void {
    const c = this.scene.controls.find((c) => c.id === id);
    if (!c || !Number.isFinite(value)) return;
    const snapped = c.kind === "toggle" ? +(value >= 0.5) : c.min + Math.round((value - c.min) / c.step) * c.step;
    this.scope[id] = Math.min(c.max, Math.max(c.min, Number(snapped.toFixed(6))));
    this.derive();
  }

  get(e: Expr): number { return this.f(e)(this.scope); }

  /** Moves time forward. Long gaps (a hidden tab) are skipped, not caught up. */
  advance(seconds: number): void {
    this.owed += Math.min(seconds, 0.25);
    while (this.owed >= STEP) { this.tick(); this.owed -= STEP; }
  }

  /** Runs exactly this many simulated seconds. */
  run(seconds: number): void {
    for (let n = Math.round(seconds / STEP); n > 0; n--) this.tick();
  }

  private derive(): void { for (const v of this.values) this.scope[v.id] = v.run(this.scope); }

  /** One Runge-Kutta step, accurate enough that a pendulum keeps its swing. */
  private tick(): void {
    const s = this.scope, t0 = s.t!, start = this.rates.map((r) => s[r.id]!);
    const slopes: number[][] = [];
    for (const [k, share] of [[0, 0], [1, 0.5], [2, 0.5], [3, 1]] as const) {
      if (k) {
        s.t = t0 + STEP * share;
        this.rates.forEach((r, i) => { s[r.id] = start[i]! + STEP * share * slopes[k - 1]![i]!; });
        this.derive();
      }
      slopes.push(this.rates.map((r) => r.run(s)));
    }
    this.rates.forEach((r, i) => { s[r.id] = start[i]! + (STEP / 6) * (slopes[0]![i]! + 2 * slopes[1]![i]! + 2 * slopes[2]![i]! + slopes[3]![i]!); });
    s.t = t0 + STEP;
    this.derive();
    for (const fl of this.flows) this.travelled[fl.id]! += fl.run(s) * STEP;
  }
}
