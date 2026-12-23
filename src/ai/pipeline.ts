import type { Pixels } from "../engine/ink.ts";
import { review } from "../engine/review.ts";
import { parseScene, type Problem, type Scene } from "../engine/scene.ts";
import { applyPatch, readJson } from "./json.ts";
import { askPrompt, comparePrompt, draftPrompt, repairPrompt } from "./prompts.ts";

/** One question to Claude. `Image` is a Blob in the browser and a Buffer in the evaluation. */
export type Ask<Image> = (prompt: string, images: Image[], signal?: AbortSignal) => Promise<{ text: string; model?: string }>;
export interface Pictures<Image> {
  photo: Image; grid: Image;
  /** Draws a scene for Claude to inspect: its outlines, and moments from it with a caption each. */
  proof(scene: Scene): Promise<{ outlines: Image; moments: Image; captions: string[] }>;
}
export type Step = "read" | "test" | "repair" | "compare";
export interface Made { scene: Scene; model?: string; calls: number; fixed: number; compared: boolean }

export class CannotMake extends Error {
  readonly kind: "not-a-diagram" | "unreadable-reply" | "failed-tests";
  readonly problems: Problem[];
  constructor(kind: CannotMake["kind"], message: string, problems: Problem[] = []) { super(message); this.kind = kind; this.problems = problems; }
}

const REPAIRS = 2;

/** Turns a photo into a scene that has passed its tests. Throws CannotMake rather than return one that has not. */
export async function makeScene<Image>(o: {
  ask: Ask<Image>; pictures: Pictures<Image>; pixels: Pixels; height: number; hint?: string; signal?: AbortSignal; onStep?: (step: Step) => void;
}): Promise<Made> {
  let calls = 0, fixed = 0, model: string | undefined;
  const ask = async (prompt: string, images: Image[]) => {
    o.signal?.throwIfAborted();
    calls++;
    const reply = await o.ask(prompt, images, o.signal);
    model ??= reply.model;
    return readJson(reply.text);
  };
  const judge = (raw: Record<string, unknown>): { scene: Scene | null; problems: Problem[] } => {
    o.onStep?.("test");
    const { scene, problems } = parseScene(raw, o.height);
    if (!scene) return { scene, problems };
    const found = review(scene, o.pixels);
    return found.length ? { scene: null, problems: found } : { scene, problems: [] };
  };
  const both = [o.pictures.photo, o.pictures.grid];

  o.onStep?.("read");
  let raw = await ask(draftPrompt(o.height, o.hint), both);
  if (!raw) raw = await ask(draftPrompt(o.height, o.hint) + "\nYour last reply was not complete JSON. Keep it shorter.", both);
  if (!raw) throw new CannotMake("unreadable-reply", "Claude's answer was cut off.");
  if (typeof raw.notADiagram === "string") throw new CannotMake("not-a-diagram", raw.notADiagram.slice(0, 300));

  const settle = async (start: Record<string, unknown>, tries: number) => {
    let current = start, result = judge(current);
    for (let i = 0; i < tries && !result.scene; i++) {
      o.onStep?.("repair");
      const patch = await ask(repairPrompt(current, result.problems, o.height), both);
      if (!patch) continue;
      fixed += result.problems.length;
      current = applyPatch(current, patch);
      result = judge(current);
    }
    return { ...result, raw: current };
  };

  const first = await settle(raw, REPAIRS);
  if (!first.scene) throw new CannotMake("failed-tests", "Claude's version kept failing its own tests.", first.problems);

  // One look at the running result. If the correction breaks something, the tested version stays.
  o.onStep?.("compare");
  const proof = await o.pictures.proof(first.scene);
  const verdict = await ask(comparePrompt(first.scene, proof.captions, o.height), [o.pictures.grid, proof.outlines, proof.moments]);
  if (!verdict || verdict.ok === true || !verdict.set && !verdict.remove) return { scene: first.scene, model, calls, fixed, compared: verdict !== null };
  const second = await settle(applyPatch(first.raw, verdict), 1);
  return { scene: second.scene ?? first.scene, model, calls, fixed: fixed + (second.scene ? 1 : 0), compared: true };
}

export interface Answer { answer: string; set: Record<string, number>; look?: string }

export async function askScene<Image>(ask: Ask<Image>, scene: Scene, now: Record<string, string>, question: string, signal?: AbortSignal): Promise<Answer> {
  const reply = readJson((await ask(askPrompt(scene, now, question), [], signal)).text);
  if (typeof reply?.answer !== "string") throw new CannotMake("unreadable-reply", "Claude's answer could not be read.");
  const set: Record<string, number> = {};
  for (const c of scene.controls) {
    const v = (reply.set as Record<string, unknown> | undefined)?.[c.id], n = typeof v === "boolean" ? +v : v;
    if (typeof n === "number" && Number.isFinite(n)) set[c.id] = Math.min(c.max, Math.max(c.min, n));
  }
  return { answer: reply.answer.slice(0, 900), set, look: scene.parts.some((p) => p.id === reply.look) ? String(reply.look) : undefined };
}
