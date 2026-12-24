import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CannotMake } from "../src/ai/pipeline.ts";
import { between, Live, span, withUnit } from "../src/system/live.ts";
import { askSystem, makeSystem, patchSystem } from "../src/system/make.ts";
import { reviewSystem } from "../src/system/review.ts";
import { KINDS, parseSystem, type System } from "../src/system/system.ts";
import { layOut } from "../src/world/layout.ts";

/** A small shop: orders reach a kitchen of cooks, and a courier brings them. */
const shop = () => ({
  title: "Small shop", summary: "Orders are cooked and sent.", item: "order", assumptions: [],
  zones: [{ id: "front", name: "Front" }, { id: "back", name: "Back" }],
  controls: [{ id: "orders", label: "Orders", kind: "slider", min: 1, max: 40, step: 1, default: 10, group: "system" }, { id: "cooks", label: "Cooks", kind: "slider", min: 1, max: 10, step: 1, default: 4, group: "system" }],
  values: [{ id: "sent", expr: "orders * up_kitchen", label: "Sent", unit: "a second" }],
  stations: [
    { id: "app", name: "App", kind: "phone", zone: "front", explain: "Takes orders.", without: "No orders.", ms: 10 },
    { id: "kitchen", name: "Kitchen", kind: "service", zone: "back", explain: "Cooks.", without: "Nothing is cooked.", ms: 100, capacity: "cooks * 5" },
    { id: "courier", name: "Courier", kind: "message", zone: "back", explain: "Brings it.", without: "Food waits.", ms: 20 },
  ],
  links: [{ id: "a", from: "app", to: "kitchen", carries: "orders", rate: "orders" }, { id: "b", from: "kitchen", to: "courier", carries: "food", rate: "orders" }],
  journeys: [{ id: "one", name: "One order", steps: [{ at: "app", title: "Ordered", says: "With {orders} others.", data: [] }, { at: "kitchen", title: "Cooked", says: "Hot.", data: [] }, { at: "courier", title: "Sent", says: "Done.", data: [], answered: true }] }],
  guesses: [{ question: "Twice the orders?", set: { orders: 30 }, off: [], about: "load_kitchen", answer: "Too many." }],
  checks: [{ claim: "Food is sent", set: {}, off: [], expect: "sent > 0" }],
});
const read = (raw: unknown): System => { const { system, problems } = parseSystem(raw); expect(problems).toEqual([]); return system!; };
const wheres = (raw: unknown) => parseSystem(raw).problems.map((p) => `${p.where} ${p.what}`).join("\n");

describe("reading a system", () => {
  it("accepts a correct one", () => { expect(read(shop()).stations).toHaveLength(3); });
  it.each([null, 4, "x", [], {}, { zones: 3, stations: "no", links: [null, 1] }])("reports problems and never throws for %j", (raw) => { const p = parseSystem(raw); expect(p.system).toBeNull(); expect(p.problems.length).toBeGreaterThan(0); });
  it("names the part that is wrong", () => {
    const s = shop(); s.stations[1]!.kind = "castle"; s.links[0]!.to = "nowhere"; s.values[0]!.expr = "orders * magic"; s.journeys[0]!.steps[0]!.says = "{ghost}";
    const all = wheres(s); for (const part of ["stations[kitchen].kind", "links[a].to", "values[sent].expr", "{ghost}"]) expect(all).toContain(part);
  });
  it("refuses two parts with one name, and built-in names", () => {
    const s = shop(); s.values[0]!.id = "orders"; expect(wheres(s)).toContain("used twice");
    const t = shop(); t.values[0]!.id = "up_kitchen"; expect(wheres(t)).toContain("built-in");
  });
  it("lets a journey share a name with a part, but not with another journey", () => {
    const s = shop(); s.journeys[0]!.id = "kitchen"; expect(read(s).journeys[0]!.id).toBe("kitchen");
    s.journeys.push(structuredClone(s.journeys[0]!)); expect(wheres(s)).toContain("used twice");
  });
  it("runs no code hidden in a formula", () => { for (const bad of ["constructor", "orders.constructor", "alert(1)", "(() => 1)()", "__proto__"]) { const s = shop(); s.links[0]!.rate = bad; expect(parseSystem(s).system).toBeNull(); } });
});

describe("running a system", () => {
  it("fills a station by what arrives over what it can take", () => { const l = new Live(read(shop())); expect(l.loads.get("kitchen")).toMatchObject({ arriving: 10, capacity: 20, share: 0.5, waiting: 0 }); });
  it("passes on only what a full station can finish, and grows a queue in front of it", () => {
    const l = new Live(read(shop())); l.set("orders", 40); expect(l.loads.get("kitchen")!.share).toBe(2); expect(l.rates.get("b")).toBeCloseTo(20);
    const before = l.scope.time!; expect(l.advance(3)).toBe(true); expect(l.loads.get("kitchen")!.waiting).toBeCloseTo(60); expect(l.scope.time! - before).toBeCloseTo(3000);
    l.set("orders", 10); l.advance(6); expect(l.loads.get("kitchen")!.waiting).toBeCloseTo(0);
  });
  it("lets nothing past a station that is off, and the order never gets its answer", () => {
    const l = new Live(read(shop())); l.turn("kitchen", false); expect(l.rates.get("b")).toBe(0); expect(l.scope.time).toBeNaN(); expect(l.walk(l.system.journeys[0]!).at(-1)).toMatchObject({ at: "kitchen", stuck: true });
    l.turn("kitchen", true); expect(l.rates.get("b")).toBe(10);
  });
  it("starts over on reset", () => { const l = new Live(read(shop())); l.setAll({ orders: 40 }, ["courier"]); l.advance(5); l.reset(); expect([...l.loads.values()].every((x) => !x.waiting && x.up)).toBe(true); expect(l.scope.orders).toBe(10); });
  it("waits longer as it fills up", () => { const l = new Live(read(shop())), quiet = (l.set("orders", 2), l.scope.time!); l.set("orders", 19); expect(l.scope.time!).toBeGreaterThan(quiet); });
  it("fills in names and units", () => { const l = new Live(read(shop())); expect(l.fill("With {orders} others.")).toBe("With 10 others."); expect([withUnit(4000, 0, "$ an hour"), withUnit(3, 0, "%"), span(1500), span(NaN)]).toEqual(["$4,000 an hour", "3%", "1.5 s", "never"]); });
  it("finds the way between stations", () => { expect(between(read(shop()), "app", "courier")).toEqual(["app", "kitchen", "courier"]); });
});

describe("testing a system", () => {
  it("passes a correct one", () => { expect(reviewSystem(read(shop()))).toEqual([]); });
  it.each([
    ["a false claim", (s: ReturnType<typeof shop>) => { s.checks[0]!.expect = "sent > 100"; }, "does not hold"],
    ["too much work at the start", (s: ReturnType<typeof shop>) => { s.controls[0]!.default = 30; }, "overloaded at the start"],
    ["a control that does nothing", (s: ReturnType<typeof shop>) => { s.controls.push({ ...s.controls[0]!, id: "idle" }); }, "changes nothing"],
    ["a question with no surprise", (s: ReturnType<typeof shop>) => { s.guesses[0]!.set = { orders: 10 }; }, "hardly changes"],
    ["a division by zero", (s: ReturnType<typeof shop>) => { s.values[0]!.expr = "1 / (orders - 1)"; s.checks[0]!.expect = "1"; }, "not a number when orders is 1"],
    ["a station nothing reaches", (s: ReturnType<typeof shop>) => { s.links[1]!.rate = "0"; }, "nothing reaches it"],
  ])("finds %s", (_, spoil, words) => { const s = shop(); spoil(s); expect(reviewSystem(read(s)).map((p) => p.what).join("\n")).toContain(words); });
});

describe("making a system with Claude", () => {
  const answers = (...replies: unknown[]) => { const prompts: string[] = []; return { prompts, ask: async (p: string) => { prompts.push(p); return { text: typeof replies[0] === "string" ? (replies.shift() as string) : JSON.stringify(replies.shift()), model: "m" }; } }; };
  it("returns a good first answer after one call", async () => { const a = answers(shop()); expect(await makeSystem({ ask: a.ask, words: "a shop" })).toMatchObject({ calls: 1, fixed: 0, system: { title: "Small shop" } }); expect(a.prompts[0]).toContain("a shop"); });
  it("sends back what failed and applies the correction", async () => {
    const wrong = shop(); wrong.checks[0]!.expect = "sent > 100"; const a = answers(wrong, { set: { checks: shop().checks } }), steps: string[] = [];
    const made = await makeSystem({ ask: a.ask, words: "a shop", onStep: (s) => steps.push(s) }); expect(made).toMatchObject({ calls: 2, fixed: 1 }); expect(a.prompts[1]).toContain("does not hold"); expect(steps).toEqual(["read", "test", "repair", "test"]);
  });
  it("shows nothing when it keeps failing", async () => { const wrong = shop(); wrong.checks[0]!.expect = "sent > 100"; await expect(makeSystem({ ask: answers(wrong, {}, {}, {}).ask, words: "x" })).rejects.toMatchObject({ kind: "failed-tests" }); });
  it("passes on a refusal, and gives up on two broken replies", async () => {
    await expect(makeSystem({ ask: answers({ notASystem: "This is a poem." }).ask, words: "x" })).rejects.toThrow("This is a poem.");
    await expect(makeSystem({ ask: answers("{\"a\": ", "nope").ask, words: "x" })).rejects.toBeInstanceOf(CannotMake);
  });
  it("stops when told to", async () => { const c = new AbortController(); c.abort(); await expect(makeSystem({ ask: answers(shop()).ask, words: "x", signal: c.signal })).rejects.toThrow(); });
  it("changes, adds, places and removes items by name", () => {
    const out = patchSystem(shop(), { set: { title: "New", values: [{ id: "sent", digits: 2 }, { id: "first", expr: "1", before: "sent" }] }, remove: { links: ["b"] } }) as ReturnType<typeof shop>;
    expect(out.title).toBe("New"); expect(out.values).toEqual([{ id: "first", expr: "1" }, { ...shop().values[0], digits: 2 }]); expect(out.links.map((l) => l.id)).toEqual(["a"]);
  });
  it("keeps an answer to a question inside the controls", async () => {
    const r = await askSystem(answers({ answer: "More cooks.", set: { cooks: 99, ghost: 1 }, off: ["kitchen", "moon"], look: "moon" }).ask, read(shop()), {}, "why?");
    expect(r).toEqual({ answer: "More cooks.", set: { cooks: 10 }, off: ["kitchen"], look: undefined });
  });
});

const dir = join(import.meta.dirname, "..", "gallery", "systems");
describe("every ready system", () => {
  const all = readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => [f, JSON.parse(readFileSync(join(dir, f), "utf8")) as unknown] as const);
  it.each(all)("%s passes its own tests", (_, raw) => { expect(reviewSystem(read(raw))).toEqual([]); });
  it.each(all)("%s has room for every station, with none on top of another", (_, raw) => {
    const system = read(raw);
    for (const most of [3, 5, 7]) { const { places, terraces } = layOut(system, most), all = [...places.values()]; expect(all).toHaveLength(system.stations.length); expect(terraces.length).toBeGreaterThan(0); for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z, a.y - b.y)).toBeGreaterThan(1.8); }
  });
  it("uses only kinds the 3D world can show", () => { const code = readFileSync(join(import.meta.dirname, "..", "src", "world", "models.ts"), "utf8"); for (const k of Object.keys(KINDS)) expect(code).toMatch(new RegExp(`\\b${k}\\b`)); });
});

describe("the fraud system", () => {
  const live = () => new Live(read(JSON.parse(readFileSync(join(dir, "fraud.json"), "utf8"))));
  it("stops more fraud with a lower line, and blocks more honest payments", () => { const a = live(), b = live(); b.set("cut", 60); const [s, h] = ["stopped", "blocked"].map((w) => a.system.values.find((v) => v.label?.toLowerCase().includes(w))!.id); expect(b.scope[s!]).toBeGreaterThan(a.scope[s!]!); expect(b.scope[h!]).toBeGreaterThan(a.scope[h!]! * 5); });
  it("still answers when the model is off, but catches far less", () => { const a = live(), b = live(); b.turn("model", false); const s = a.system.values.find((v) => v.label === "Fraud stopped")!.id; expect(b.scope.time).toBeGreaterThan(0); expect(b.scope[s]).toBeLessThan(a.scope[s]! / 2); });
});
