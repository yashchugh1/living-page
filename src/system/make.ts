import { readJson } from "../ai/json.ts";
import { CannotMake, type Ask } from "../ai/pipeline.ts";
import type { Problem } from "../engine/scene.ts";
import { askSystemPrompt, draftSystemPrompt, repairSystemPrompt } from "./prompts.ts";
import { reviewSystem } from "./review.ts";
import { parseSystem, type System } from "./system.ts";

export type SystemStep = "read" | "test" | "repair";
export interface SystemMade { system: System; model?: string; calls: number; fixed: number }
const REPAIRS = 3, LISTS = ["zones", "stations", "links", "controls", "values", "journeys"], WHOLE = ["title", "summary", "item", "assumptions", "guesses", "checks"];
type Item = Record<string, unknown>;
const isItem = (x: unknown): x is Item => typeof x === "object" && x !== null && !Array.isArray(x);

/** Applies a correction: lists change item by item, by id; the rest is replaced. */
export function patchSystem(raw: Item, patch: Item): Item {
  const out = structuredClone(raw), set = isItem(patch.set) ? patch.set : {}, remove = isItem(patch.remove) ? patch.remove : {};
  for (const k of WHOLE) if (k in set) out[k] = set[k];
  for (const k of LISTS) {
    const gone = Array.isArray(remove[k]) ? (remove[k] as unknown[]) : [], items = (Array.isArray(out[k]) ? (out[k] as unknown[]) : []).filter((x) => isItem(x) && !gone.includes(x.id)) as Item[];
    for (const c of Array.isArray(set[k]) ? (set[k] as unknown[]) : []) {
      if (!isItem(c)) continue; const { before, ...change } = c, i = items.findIndex((x) => x.id === change.id);
      if (i >= 0) items[i] = Object.fromEntries(Object.entries({ ...items[i], ...change }).filter(([, v]) => v !== null)); else { const j = items.findIndex((x) => x.id === before); items.splice(j < 0 ? items.length : j, 0, change); }
    }
    out[k] = items;
  }
  return out;
}

/** Turns words, a picture or both into a system that has passed its tests. Throws CannotMake rather than return one that has not. */
export async function makeSystem<Image>(o: { ask: Ask<Image>; words: string; pictures?: Image[]; signal?: AbortSignal; onStep?: (s: SystemStep) => void }): Promise<SystemMade> {
  let calls = 0, fixed = 0, model: string | undefined; const pictures = o.pictures ?? [];
  const ask = async (prompt: string) => { o.signal?.throwIfAborted(); calls++; const r = await o.ask(prompt, pictures, o.signal); model ??= r.model; return readJson(r.text); };
  const judge = (raw: Item): { system: System | null; problems: Problem[] } => { o.onStep?.("test"); const p = parseSystem(raw); if (!p.system) return p; const found = reviewSystem(p.system); return found.length ? { system: null, problems: found } : p; };
  o.onStep?.("read"); const first = draftSystemPrompt(o.words, pictures.length > 0);
  let raw = (await ask(first)) ?? (await ask(`${first}\nYour last reply was not complete JSON. Use fewer stations and shorter sentences.`));
  if (!raw) throw new CannotMake("unreadable-reply", "Claude's answer was cut off.");
  if (typeof raw.notASystem === "string") throw new CannotMake("not-a-diagram", raw.notASystem.slice(0, 300));
  let now = judge(raw);
  for (let i = 0; i < REPAIRS && !now.system; i++) { o.onStep?.("repair"); const patch = await ask(repairSystemPrompt(raw, now.problems)); if (!patch) continue; fixed += now.problems.length; raw = patchSystem(raw, patch); now = judge(raw); }
  if (!now.system) throw new CannotMake("failed-tests", "Claude's version kept failing its own tests.", now.problems);
  return { system: now.system, model, calls, fixed };
}

export interface SystemAnswer { answer: string; set: Record<string, number>; off: string[]; look?: string }
export async function askSystem<Image>(ask: Ask<Image>, system: System, now: Record<string, string>, question: string, signal?: AbortSignal): Promise<SystemAnswer> {
  const r = readJson((await ask(askSystemPrompt(system, now, question), [], signal)).text); if (typeof r?.answer !== "string") throw new CannotMake("unreadable-reply", "Claude's answer could not be read. Ask again.");
  const set: Record<string, number> = {}, known = (x: unknown): x is string => system.stations.some((s) => s.id === x);
  for (const c of system.controls) { const v = isItem(r.set) ? r.set[c.id] : undefined, n = typeof v === "boolean" ? +v : v; if (typeof n === "number" && Number.isFinite(n)) set[c.id] = Math.min(c.max, Math.max(c.min, n)); }
  return { answer: r.answer.slice(0, 900), set, off: Array.isArray(r.off) ? r.off.filter(known) : [], look: known(r.look) ? r.look : undefined };
}
