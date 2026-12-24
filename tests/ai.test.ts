import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { applyPatch, readJson } from "../src/ai/json.ts";
import { askScene, makeScene, type Ask } from "../src/ai/pipeline.ts";
import { comparePrompt, repairPrompt } from "../src/ai/prompts.ts";
import { parseScene } from "../src/engine/scene.ts";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { api, fromEnvironment, type Claude } from "../server/ask.ts";
import { pendulum } from "./fixtures.ts";

const pixels = { width: 100, height: 70, data: new Uint8ClampedArray(100 * 70 * 4).map((_, i) => (((i >> 2) % 3) ? 255 : 0)) };
const pictures = { photo: "photo", grid: "grid", proof: async () => ({ outlines: "outlines", moments: "moments", captions: ["as it opens"] }) };
function script(...replies: (string | object)[]) {
  const seen: { prompt: string; images: string[] }[] = [];
  const ask: Ask<string> = async (prompt, images) => { seen.push({ prompt, images }); const r = replies.shift(); if (r === undefined) throw new Error("asked too often"); return { text: typeof r === "string" ? r : JSON.stringify(r), model: "m" }; };
  return { ask, seen, make: () => makeScene({ ask, pictures, pixels, height: 700 }) };
}
const wrong = () => { const s: any = pendulum(); s.checks[0].expect = "period < 1"; return s; };

describe("reading replies", () => {
  it.each(['{"a":1}', '```json\n{"a":1}\n```', 'Here you go: {"a":1} Enjoy!'])("finds the object in %j", (s) => { expect(readJson(s)).toEqual({ a: 1 }); });
  it.each(['{"a":1', "", "no", "[1,2]", '{"a":1} or {"a":2}'])("gives up on %j", (s) => { expect(readJson(s)).toBeNull(); });
  it("changes items by id and leaves the original alone", () => {
    const before = { title: "x", parts: [{ id: "a", n: 1, k: 2 }, { id: "b" }], draw: [{ id: "c" }] };
    expect(applyPatch(before, { set: { title: "y", parts: [{ id: "a", n: 5 }, { id: "z" }] }, remove: { draw: ["c"] } })).toMatchObject({ title: "y", parts: [{ id: "a", n: 5, k: 2 }, { id: "b" }, { id: "z" }], draw: [] });
    expect(before.parts[0]!.n).toBe(1);
    expect(applyPatch(before, { set: { parts: [{ id: "a", k: null }] } }).parts).toEqual([{ id: "a", n: 1 }, { id: "b" }]);
  });
});

describe("making a scene", () => {
  it("says how much of each limit is used when it asks for changes", () => {
    const { scene } = parseScene(pendulum(), 700);
    for (const words of [repairPrompt(pendulum(), [], 700), comparePrompt(scene!, [], 700)]) expect(words).toContain("draw 1 of 40");
    expect(repairPrompt({ draw: "broken" }, [], 700)).toContain("draw 0 of 40");
  });
  it("reads, tests and compares", async () => {
    const s = script(pendulum(), { ok: true }), made = await s.make();
    expect(made).toMatchObject({ calls: 2, fixed: 0, compared: true, model: "m" });
    expect(s.seen[0]!.images).toEqual(["photo", "grid"]); expect(s.seen[1]!.images).toEqual(["grid", "outlines", "moments"]);
  });
  it("sends failed claims back with the numbers and accepts the fix", async () => {
    const s = script(wrong(), { set: { checks: pendulum().checks } }, { ok: true });
    expect((await s.make()).calls).toBe(3);
    expect(s.seen[1]!.prompt).toMatch(/longer pendulum is slower" is false.*period=2\.837/);
  });
  it("refuses to show a scene that keeps failing", async () => {
    await expect(script(wrong(), { set: {} }, { set: {} }).make()).rejects.toMatchObject({ kind: "failed-tests" });
  });
  it("says so when there is no diagram", async () => {
    await expect(script({ notADiagram: "This is a cat." }).make()).rejects.toMatchObject({ kind: "not-a-diagram", message: "This is a cat." });
  });
  it("asks once more after a cut-off answer, then stops", async () => {
    expect((await script('{"title":', pendulum(), { ok: true }).make()).calls).toBe(3);
    await expect(script("{", "{").make()).rejects.toMatchObject({ kind: "unreadable-reply" });
  });
  it("keeps the tested version when a late correction breaks it", async () => {
    const made = await script(pendulum(), { set: { values: [{ id: "period", expr: "nope" }] } }, { set: {} }).make();
    expect(made.scene.values[0]!.expr).toBe(pendulum().values[0]!.expr);
  });
  it("stops when the person stops it", async () => {
    const c = new AbortController(); c.abort();
    await expect(makeScene({ ask: script().ask, pictures, pixels, height: 700, signal: c.signal })).rejects.toThrow();
  });
});

describe("questions", () => {
  const scene = parseScene(pendulum(), 700).scene!;
  it("keeps settings inside the controls", async () => {
    const a = await askScene(script({ answer: "Slower.", set: { len: 99, evil: 1, held: true }, look: "bob" }).ask, scene, {}, "longer?");
    expect(a).toEqual({ answer: "Slower.", set: { len: 2, held: 1 }, look: "bob" });
  });
});

describe("the server", () => {
  let close = () => {};
  afterEach(() => { close(); });
  const serve = async (claude: Claude | null) => {
    const s = createServer((q, r) => { void api(q, r, claude); }).listen(0, "127.0.0.1");
    await new Promise((ok) => s.once("listening", ok)); close = () => s.close();
    return `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
  };
  const fake = (stop: string): Claude => ({ ask: async (p) => ({ text: p.toUpperCase(), stop, model: "m" }) });
  const post = (url: string, body: unknown, headers = {}) => fetch(`${url}/api/ask`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });
  it("answers", async () => { const r = await post(await serve(fake("end_turn")), { prompt: "hi" }); expect(await r.json()).toEqual({ text: "HI", model: "m" }); });
  it("reports a refusal as one", async () => { const r = await post(await serve(fake("refusal")), { prompt: "hi" }); expect(r.status).toBe(422); expect(await r.json()).toMatchObject({ kind: "declined" }); });
  it("says when it has no key", async () => { const u = await serve(null); expect((await post(u, { prompt: "hi" })).status).toBe(503); expect(await (await fetch(`${u}/api/ready`)).json()).toEqual({ ready: false }); });
  it("finds a browser sign-in as well as a key", async () => {
    const old = { ...process.env }, dir = mkdtempSync(join(tmpdir(), "living-page-"));
    try {
      for (const k of Object.keys(process.env)) if (k.startsWith("ANTHROPIC_")) delete process.env[k];
      process.env.ANTHROPIC_CONFIG_DIR = dir;
      expect(await fromEnvironment()).toBeNull();
      mkdirSync(join(dir, "configs")); writeFileSync(join(dir, "configs", "default.json"), JSON.stringify({ version: "1.0", authentication: { type: "user_oauth", client_id: "x" } }));
      expect(await fromEnvironment()).not.toBeNull();
    } finally { for (const k of Object.keys(process.env)) if (!(k in old)) delete process.env[k]; Object.assign(process.env, old); }
  });
  it("survives a visitor who leaves during the upload", async () => {
    const req = Object.assign((async function* () { yield Buffer.from("{"); throw new Error("aborted"); })(), { url: "/api/ask", method: "POST", headers: { host: "localhost:4173", "content-type": "application/json" } });
    await expect(api(req as never, {} as never, { ask: () => Promise.reject(new Error("not reached")) })).resolves.toBe(true);
  });
  it("ignores other sites", async () => { expect((await post(await serve(fake("end_turn")), { prompt: "hi" }, { origin: "https://evil.example" })).status).toBe(403); });
  it.each(["{", {}, { prompt: "" }, { prompt: "x", images: [{ type: "text/html", data: "" }] }, { prompt: "x", images: [null] }, { prompt: "x", images: "y" }])("rejects %j", async (b) => { expect((await post(await serve(fake("end_turn")), b)).status).toBe(400); });
  it("rejects a huge body", async () => { expect((await post(await serve(fake("end_turn")), "x".repeat(25 * 1024 * 1024))).status).toBe(413); });
});
