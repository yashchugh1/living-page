import type { Problem } from "../engine/scene.ts";
import { between, Live, places } from "./live.ts";
import type { System } from "./system.ts";

/** Runs a system and lists what is wrong with how it behaves, worded so that its writer can fix it. */
export function reviewSystem(system: System): Problem[] {
  const out: Problem[] = [], bad = (where: string, what: string) => { out.push({ where, what }); };
  const fresh = (set: Record<string, number> = {}, off: string[] = []) => { const l = new Live(system); l.setAll(set, off); return l; };
  const start = fresh();

  for (const c of system.checks) { const l = fresh(c.set, c.off); if (!l.holds(c.expect)) bad("checks", `"${c.claim}" does not hold: ${c.expect} is false${Object.keys(c.set).length || c.off.length ? ` with ${JSON.stringify({ ...c.set, ...(c.off.length ? { off: c.off } : {}) })}` : " at the start"}. ${numbers(l, String(c.expect))}`); }

  // Every number must be a real one at both ends of every control, and every control must matter.
  const picture = (l: Live) => JSON.stringify([system.links.map((k) => Math.round(l.rates.get(k.id)! * 1e6)), system.values.map((v) => Math.round((l.scope[v.id] ?? 0) * 1e6)), [...l.loads.values()].map((x) => Math.round(x.share * 1e6)), system.journeys.map((j) => l.walk(j).map((s) => [s.at, l.fill(s.says), l.facts(s)]))]);
  const usual = picture(start), broken = new Set<string>();
  for (const c of system.controls) for (const v of [c.min, c.max]) {
    const l = fresh({ [c.id]: v });
    for (const x of system.values) if (!Number.isFinite(l.scope[x.id]!) && !broken.has(x.id)) { broken.add(x.id); bad(`values[${x.id}]`, `is not a number when ${c.id} is ${v}`); }
  }
  for (const c of system.controls) if ([c.min, c.max].every((v) => picture(fresh({ [c.id]: v })) === usual)) bad(`controls[${c.id}]`, "changes nothing: use it in a rate, a value, a capacity or a step");

  for (const s of system.stations) {
    const load = start.loads.get(s.id)!;
    if (!load.reached) bad(`stations[${s.id}]`, "nothing reaches it at the start: every link into it has a rate of 0 or comes from a station nothing reaches");
    if (load.share > 1) bad(`stations[${s.id}]`, `is overloaded at the start: ${load.arriving.toFixed(3)} a second arrive and it can take ${load.capacity.toFixed(3)}`);
    if (s.inside) { const v = start.scope[s.inside.score]; if (!Number.isFinite(v)) bad(`stations[${s.id}].inside.score`, "is not a number"); }
  }
  const joined = (a: string, b: string) => between(system, a, b).length <= 3;
  for (const j of system.journeys) {
    const steps = start.walk(j); if (steps.length < 2) bad(`journeys[${j.id}]`, "has fewer than two steps at the start");
    // With branches, each step only has to be joined to the one before it on a route that can happen.
    for (const set of [{}, ...system.controls.flatMap((c) => [{ [c.id]: c.min }, { [c.id]: c.max }])]) { const l = fresh(set); l.walk(j).forEach((s, i, all) => { const from = all[i - 1]; if (from && !joined(from.at, s.at) && !out.some((p) => p.what.startsWith(`nothing joins ${from.at} and ${s.at}`))) bad(`journeys[${j.id}]`, `nothing joins ${from.at} and ${s.at}, which are one after the other. Add a link, or a step at the station between them`); }); }
  }
  for (const [i, q] of system.guesses.entries()) {
    const l = fresh(q.set, q.off), before = start.measure(q.about), after = l.measure(q.about);
    if (!Number.isFinite(after)) bad(`guesses[${i}]`, `${q.about} has no number after the change, so there is nothing to guess`);
    else if (Math.abs(after - before) < Math.max(1e-6, Math.abs(before) * 0.02)) bad(`guesses[${i}]`, `${q.about} hardly changes (${before.toFixed(3)} to ${after.toFixed(3)}), so the question teaches nothing`);
  }
  for (const c of system.controls) if (c.kind === "slider" && places(c.step) > 2) bad(`controls[${c.id}].step`, "is finer than a person can read; use at most two decimals");
  return out;
}
const numbers = (l: Live, e: string) => [...new Set(e.match(/[A-Za-z_]\w*/g) ?? [])].filter((n) => n in l.scope).slice(0, 6).map((n) => `${n} is ${+(l.scope[n] ?? NaN).toFixed(4)}`).join(", ");
