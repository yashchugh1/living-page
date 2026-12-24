import type { SystemAnswer } from "../system/make.ts";
import { format, Live, places, span, withUnit, type Walked } from "../system/live.ts";
import type { Guess, Journey, Station, System, SystemControl } from "../system/system.ts";
import type { Face } from "../world/models.ts";
import { createWorld, type Spot, type World } from "../world/world.ts";
import { el } from "./dom.ts";
import { icon } from "./icons.ts";

export type AskSystem = (now: Record<string, string>, question: string) => Promise<SystemAnswer>;
export interface SystemView { element: HTMLElement; stop(): void; allowQuestions(ask: AskSystem): void; picture(width?: number): string | null }

type Tab = "follow" | "change" | "guess";
const TIME = { label: "Time to get an answer" };

/** A long name in two lines of about the same length. */
const halves = (name: string): (HTMLElement | string)[] => {
  const w = name.split(" "); if (w.length < 2) return [name];
  const cuts = w.slice(1).map((_, i) => [w.slice(0, i + 1).join(" "), w.slice(i + 1).join(" ")] as const), [a, b] = cuts.reduce((x, y) => (Math.max(y[0].length, y[1].length) < Math.max(x[0].length, x[1].length) ? y : x));
  return [el("span", {}, a), " ", el("span", {}, b)];
};
const NUDGES = [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.6], [0, -0.6], [0.45, 0.5], [-0.45, 0.5], [0.55, -0.4], [-0.55, -0.4]] as const;

/** A system in 3D, with ways to follow one item, change the settings, break parts and guess what happens. */
export function createSystemView(system: System, actions: HTMLElement[] = [], news: HTMLElement | null = null): SystemView {
  const live = new Live(system), usual = new Live(system), calm = matchMedia("(prefers-reduced-motion: reduce)").matches, station = new Map(system.stations.map((s) => [s.id, s]));
  let world: World | null = null, chosen: string | null = null, journey: Journey = system.journeys[0]!, steps: Walked[] = live.walk(journey), at = -1, playing = false, moving = false, turnNo = 0, stopped = false, tab: Tab = "follow", still = false;

  // ---- The picture, with a name on every station

  const chips = new Map(system.stations.map((s) => { const state = el("small"), b = el("button", { type: "button", class: `chip${s.name.length > 16 ? " long" : s.name.length > 9 ? " mid" : ""}`, "aria-label": `${s.name}. ${s.explain}`, onclick: () => { choose(chosen === s.id ? null : s.id); } }, el("b", {}, ...halves(s.name)), state); return [s.id, { b, state, w: 0, h: 0, words: "" }]; }));
  const names = el("div", { class: "names" }, ...[...chips.values()].map((c) => c.b)), note = el("section", { class: "note3", hidden: true, "aria-live": "polite" });
  const whole = el("button", { type: "button", class: "pill whole", hidden: true, onclick: () => { stopPlaying(); choose(null); world?.endTrip(); at = -1; world?.look(null); whole.hidden = true; drawSteps(); } }, "See everything");
  const pause = el("button", { type: "button", class: "round", "aria-label": "Pause the movement", title: "Pause the movement", onclick: () => { still = !still; world?.pause(still || !seen); pause.replaceChildren(icon(still ? "play" : "pause")); const words = still ? "Start the movement" : "Pause the movement"; pause.setAttribute("aria-label", words); pause.title = words; } }, icon("pause"));
  const scene = el("div", { class: "scene3 opening" }, el("p", { class: "flat wait3" }, "Setting up the 3D view…"), names);
  let opening = true, /** The picture fades out above and below this band, so names stay inside it. */ band: { y0: number; y1: number } | null = null;
  const words = el("div", { class: "words3" }, el("h1", {}, system.title), el("p", {}, system.summary), news), tools = el("div", { class: "over3" }, whole, pause, ...actions), head = el("header", { class: "head3" }, words, tools);
  /** Everything that lies over the picture, so that names keep clear of it. */
  const covers = (): HTMLElement[] => [words, ...tools.children, panel, note, strip] as HTMLElement[];
  const put = (spots: Spot[]) => {
    if (opening) { opening = false; scene.classList.remove("opening"); performance.mark("world-shown"); }
    const l = live.loads, urgent = (id: string) => (id === chosen || id === steps[at]?.at ? 2 : !l.get(id)!.up || l.get(id)!.share > 1 ? 1 : 0), box = names.getBoundingClientRect(), taken = covers().filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return { x0: r.left - box.left, x1: r.right - box.left, y0: r.top - box.top, y1: r.bottom - box.top }; });
    if (band) taken.push({ x0: -1e5, x1: 1e5, y0: -1e5, y1: band.y0 }, { x0: -1e5, x1: 1e5, y0: band.y1, y1: 1e5 });
    for (const s of [...spots].sort((a, b) => urgent(b.id) - urgent(a.id) || a.near - b.near)) {
      const c = chips.get(s.id)!; if (!c.w) { c.w = c.b.offsetWidth; c.h = c.b.offsetHeight; }
      // On narrow screens a name sits on the foot of its station, clear of the area's name along the edge.
      const up = shape === "tall" ? c.h * 0.42 : 0, at = (dx: number, dy: number) => ({ x: s.x + dx, y: s.y + dy - up, x0: s.x + dx - c.w / 2 - 2, x1: s.x + dx + c.w / 2 + 2, y0: s.y + dy - up, y1: s.y + dy - up + c.h });
      // When its usual place is taken, a name moves a little before it gives up.
      const free = s.shown ? NUDGES.map(([dx, dy]) => at(dx * c.w, dy * c.h)).find((r) => !taken.some((t) => r.x0 < t.x1 && r.x1 > t.x0 && r.y0 < t.y1 && r.y1 > t.y0)) : undefined, clash = !free, r = free ?? at(0, 0);
      c.b.style.transform = `translate(${r.x.toFixed(1)}px,${r.y.toFixed(1)}px) translateX(-50%)`; c.b.classList.toggle("away", clash); if (!clash) taken.push(r);
    }
  };
  const face = (s: Station): Face => { const now = steps[at], step = now?.at === s.id ? now : live.walk(journey).filter((x) => x.at === s.id).at(0) ?? system.journeys.flatMap((j) => j.steps).find((x) => x.at === s.id); const last = now?.at === s.id && now.answered; return { title: now?.at === s.id ? now.title : s.name, rows: step ? live.facts(step) : [], good: last ? !/stop|block|declin|refus|reject|not |fail/i.test(now.title) : undefined }; };

  // ---- About one station

  const pushes = (s: Station) => {
    const n = s.inside!, all = [{ name: "Starting point", v: live.number(n.base) }, ...n.inputs.map((x) => ({ name: x.name, v: live.number(x.push) }))], most = Math.max(1, ...all.map((x) => Math.abs(x.v))), score = live.measure(n.score), cut = n.cut ? live.measure(n.cut) : null;
    return el("div", { class: "inside" }, el("h3", {}, "How this score was made"), ...all.map((x) => el("div", { class: "push" }, el("span", {}, x.name), el("i", { class: x.v < 0 ? "less" : "more", style: `--v:${(Math.abs(x.v) / most).toFixed(3)}` }), el("b", {}, `${x.v > 0 ? "+" : ""}${format(x.v, 1)}`))),
      el("div", { class: "scale", style: `--score:${Math.min(100, Math.max(0, score))}%;--cut:${Math.min(100, Math.max(0, cut ?? 0))}%` }, el("i"), cut !== null && el("u")), el("p", {}, `Added up, that is a score of ${format(score)} out of 100.${cut !== null ? ` The line is at ${format(cut)}.` : ""}`));
  };
  const loadWords = (id: string) => {
    const l = live.loads.get(id)!; if (!l.up) return "Switched off"; if (!l.arriving) return l.reached ? "Starts the work" : "Nothing reaches it now";
    const rate = l.arriving >= 1 ? `${format(l.arriving, l.arriving < 10 ? 1 : 0)} a second` : l.arriving * 3600 >= 1 ? `${format(l.arriving * 3600)} an hour` : "now and then";
    return Number.isFinite(l.capacity) ? `${rate}, ${full(l.share)}${l.waiting >= 1 ? `, ${format(l.waiting)} waiting` : ""}` : rate;
  };
  const full = (share: number) => (Number.isFinite(share) ? `${format(share * 100)}% full` : "cannot take any");
  let line = el("p");
  function drawNote(): void {
    const s = chosen ? station.get(chosen)! : null; note.hidden = !s; bench.classList.toggle("noting", !!s); if (!s) { note.replaceChildren(); return; } const up = live.isUp(s.id);
    line = el("p", { class: "load" }, loadWords(s.id));
    note.replaceChildren(el("header", {}, el("div", {}, el("h2", {}, s.name), s.tech && el("p", {}, s.tech)), el("button", { type: "button", class: "round small", "aria-label": "Close", onclick: () => { const from = chips.get(s.id)!.b; choose(null); from.focus({ preventScroll: true }); } }, icon("close"))), el("p", {}, s.explain), line, ...(s.inside && up ? [pushes(s)] : []),
      el("p", { class: "without" }, el("b", {}, up ? "If it stops: " : "While it is off: "), s.without), el("button", { type: "button", class: up ? "pill" : "pill solid", onclick: () => { live.turn(s.id, !up); changed(); } }, up ? "Switch it off" : "Switch it back on"));
  }
  function choose(id: string | null): void {
    stopPlaying(); chosen = id; for (const [k, c] of chips) c.b.setAttribute("aria-pressed", String(k === id)); drawNote();
    if (id) { world?.look(id); whole.hidden = false; } else if (at < 0) { world?.look(null); whole.hidden = true; }
  }

  // ---- Follow one item

  const stepList = el("ol", { class: "walk" }), total = el("p", { class: "total", "aria-live": "polite" }), playIcon = el("span", { class: "pi" }), playWords = el("span");
  const play = el("button", { type: "button", class: "pill solid", onclick: () => { if (playing) stopPlaying(); else { if (at >= steps.length - 1) { at = -1; world?.endTrip(); } playing = true; drawButtons(); void run(); } } }, playIcon, playWords);
  const backward = el("button", { type: "button", class: "round", "aria-label": "Previous step", title: "Previous step", onclick: () => { stopPlaying(); void go(at - 1, true); } }, icon("back")), forward = el("button", { type: "button", class: "round", "aria-label": "Next step", title: "Next step", onclick: () => { stopPlaying(); void go(at + 1, true); } }, icon("next"));
  const stopPlaying = () => { if (playing) { playing = false; drawButtons(); } };
  function drawButtons(): void { playIcon.replaceChildren(icon(playing ? "pause" : at >= steps.length - 1 ? "again" : "play")); playWords.textContent = playing ? "Pause" : at < 0 ? `Follow it` : at >= steps.length - 1 ? "Again" : "Carry on"; backward.disabled = at <= 0; forward.disabled = at >= steps.length - 1; }
  function drawSteps(): void {
    drawButtons();
    stepList.replaceChildren(...steps.map((s, i) => { const now = i === at; return el("li", { class: s.stuck ? "stuck" : now ? "now" : i < at ? "done" : "" }, el("button", { type: "button", "aria-current": now ? "step" : undefined, onclick: () => { stopPlaying(); void go(i, true); } }, el("b", {}, s.stuck ? `Stops here: ${station.get(s.at)!.name} is off` : live.fill(s.title)), el("small", {}, s.stuck ? "" : span(s.clock))),
      now ? el("div", { class: "now-in" }, el("p", {}, s.stuck ? station.get(s.at)!.without : live.fill(s.says)), !s.stuck && s.data.length ? el("dl", {}, ...live.facts(s).flatMap((d) => [el("dt", {}, d.name), el("dd", {}, d.value)])) : null) : null); }));
    const end = live.answerTime(journey), has = journey.steps.some((s) => s.answered); total.textContent = has ? (Number.isFinite(end) ? `Answered in ${span(end)}` : "No answer ever comes") : "";
    world?.trail(at > 0 ? steps.slice(0, at + 1).map((s) => s.at) : []);
    stepList.querySelector<HTMLElement>(".now")?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
    for (const s of system.stations) world?.show(s.id, face(s));
  }
  async function go(to: number, quick = false): Promise<void> {
    if (to < 0 || to >= steps.length) return;
    const mine = ++turnNo, from = at >= 0 ? steps[at]!.at : null; at = to; chosen = null; note.hidden = true; bench.classList.remove("noting"); for (const c of chips.values()) c.b.setAttribute("aria-pressed", "false"); whole.hidden = false; moving = true; drawSteps();
    await world?.travel(from, steps[to]!.at, quick); if (mine === turnNo) moving = false;
  }
  async function run(): Promise<void> { while (playing && !stopped && at < steps.length - 1) { const mine = turnNo + 1; await go(at + 1); if (mine !== turnNo) return; const s = steps[at]!, words = (live.fill(s.says).length + s.data.length * 18) * 34; await new Promise((r) => setTimeout(r, Math.min(6500, 1300 + words))); if (mine !== turnNo) return; } if (playing) { playing = false; drawButtons(); } }
  const journeyButtons = system.journeys.map((j) => el("button", { type: "button", "aria-pressed": String(j === journey), onclick: () => { stopPlaying(); turnNo++; journey = j; at = -1; steps = live.walk(j); world?.endTrip(); choose(null); journeyButtons.forEach((b, i) => { b.setAttribute("aria-pressed", String(system.journeys[i] === j)); }); itemBox.hidden = !items.length || j !== system.journeys[0]; drawSteps(); } }, j.name));

  // ---- Controls

  const inputs = new Map<string, () => void>();
  const control = (c: SystemControl) => {
    const shown = el("output"), words = () => (c.kind === "toggle" ? (live.scope[c.id] ? c.on ?? "On" : c.off ?? "Off") : withUnit(live.scope[c.id]!, places(c.step), c.unit));
    if (c.kind === "toggle") { const b = el("button", { type: "button", role: "switch", class: "switch", "aria-label": c.label, onclick: () => { live.set(c.id, live.scope[c.id] ? 0 : 1); changed(); } }, el("i")); inputs.set(c.id, () => { b.setAttribute("aria-checked", String(!!live.scope[c.id])); shown.textContent = words(); }); return el("div", { class: "knob3 toggle" }, el("span", {}, c.label), shown, b); }
    const id = `c-${c.id}`, r = el("input", { type: "range", id, min: c.min, max: c.max, step: c.step, oninput: () => { live.set(c.id, +r.value); changed(); } });
    inputs.set(c.id, () => { r.value = String(live.scope[c.id]); r.style.setProperty("--at", String((live.scope[c.id]! - c.min) / (c.max - c.min))); shown.textContent = words(); r.setAttribute("aria-valuetext", words()); });
    return el("div", { class: "knob3" }, el("label", { for: id }, c.label), shown, r);
  };
  const items = system.controls.filter((c) => c.group === "item"), wider = system.controls.filter((c) => c.group !== "item");
  const itemBox = el("details", { class: "item3", hidden: !items.length }, el("summary", {}, `Change this ${system.item}`), ...items.map(control));
  const busiest = el("div", { class: "busy3" }), offList = el("div", { class: "off3" });
  const reset = el("button", { type: "button", class: "pill", onclick: () => { live.reset(); for (const l of live.loads.values()) l.waiting = 0; guessing = null; drawGuess(); changed(); } }, icon("again"), "Put everything back");
  function drawLoads(): void {
    const all = system.stations.filter((s) => Number.isFinite(live.loads.get(s.id)!.capacity) && live.isUp(s.id)).sort((a, b) => live.loads.get(b.id)!.share - live.loads.get(a.id)!.share).slice(0, 4);
    busiest.replaceChildren(...all.map((s) => { const l = live.loads.get(s.id)!; return el("button", { type: "button", class: l.share > 1 ? "past" : l.share > 0.85 ? "high" : "", onclick: () => { choose(s.id); } }, el("span", {}, s.name), el("b", {}, l.waiting >= 1 ? `${format(l.waiting)} waiting` : full(l.share)), el("i", { style: `--v:${Math.min(1, l.share).toFixed(3)}` })); }));
    const off = system.stations.filter((s) => !live.isUp(s.id)); offList.replaceChildren(...off.map((s) => el("button", { type: "button", class: "pill", onclick: () => { live.turn(s.id, true); changed(); } }, `Switch ${s.name} back on`)));
  }

  // ---- Guess first, then see

  let guessing: { q: Guess; mine: number; told: boolean } | null = null; const guessBox = el("div", { class: "guess3" }), done = new Map<Guess, string>();
  const measureOf = (name: string): { label: string; say: (v: number) => string; most: number; step: number } => {
    if (name === "time") { const most = nice(Math.max(...[usual, ...system.guesses.map((q) => { const l = new Live(system); l.setAll(q.set, q.off); return l; })].map((l) => l.measure("time")).filter(Number.isFinite)) * 1.5); return { label: TIME.label, say: span, most, step: most / 100 }; }
    if (name.startsWith("load_")) return { label: `How full ${station.get(name.slice(5))!.name} is`, say: (v) => `${format(v)}%`, most: 400, step: 5 };
    const v = system.values.find((v) => v.id === name)!, seen = [usual, ...system.guesses.map((q) => { const l = new Live(system); l.setAll(q.set, q.off); return l; })].map((l) => l.measure(name)), most = v.unit === "%" ? 100 : nice(Math.max(...seen.map(Math.abs)) * 1.6);
    return { label: v.label!, say: (x) => withUnit(x, v.digits ?? 0, v.unit), most, step: v.digits ? most / 200 : Math.max(1, Math.round(most / 100)) };
  };
  function drawGuess(): void {
    if (!guessing) { guessBox.replaceChildren(el("p", { class: "lead" }, "Say what you think will happen first. Then the system runs and you see how close you were."), ...system.guesses.map((q) => el("button", { type: "button", class: "ask3", onclick: () => { live.reset(); for (const l of live.loads.values()) l.waiting = 0; const m = measureOf(q.about); guessing = { q, mine: Math.min(m.most, Math.round(usual.measure(q.about) / m.step) * m.step), told: false }; changed(); drawGuess(); } }, el("span", {}, q.question), done.has(q) ? el("small", {}, done.get(q)!) : null))); return; }
    const g = guessing, m = measureOf(g.q.about), before = usual.measure(g.q.about), shown = el("output", {}, m.say(g.mine)), r = el("input", { type: "range", min: 0, max: m.most, step: m.step, value: g.mine, "aria-label": "Your guess", oninput: () => { g.mine = +r.value; r.style.setProperty("--at", String(g.mine / m.most)); shown.textContent = m.say(g.mine); } }); r.style.setProperty("--at", String(g.mine / m.most));
    const list = el("button", { type: "button", class: "pill", onclick: () => { guessing = null; live.reset(); for (const l of live.loads.values()) l.waiting = 0; changed(); drawGuess(); world?.look(null); whole.hidden = true; } }, "All questions");
    if (!g.told) { guessBox.replaceChildren(el("h3", {}, g.q.question), el("p", {}, `${m.label} is ${m.say(before)} now.`), el("div", { class: "knob3" }, el("span", {}, "Your guess"), shown, r), el("div", { class: "row" }, el("button", { type: "button", class: "pill solid", onclick: () => { g.told = true; live.setAll(g.q.set, g.q.off); changed(); const real = live.measure(g.q.about), miss = Math.abs(real - g.mine) / Math.max(1e-9, Math.min(m.most, Math.max(real, g.mine))); done.set(g.q, miss < 0.12 ? "You were close" : `You said ${m.say(g.mine)}, it was ${m.say(real)}`); drawGuess(); const look = g.q.off[0] ?? (g.q.about.startsWith("load_") ? g.q.about.slice(5) : null); at = -1; world?.endTrip(); world?.look(look); whole.hidden = !look; drawSteps(); } }, "See what happens"), list)); return; }
    const real = live.measure(g.q.about), most = Math.max(before, real, g.mine, 1e-9), bar = (name: string, v: number, kind: string) => el("div", { class: `bar3 ${kind}` }, el("span", {}, name), el("b", {}, m.say(v)), el("i", { style: `--v:${(v / most).toFixed(3)}` }));
    guessBox.replaceChildren(el("h3", {}, g.q.question), el("div", { role: "status" }, bar("Before", before, "was"), bar("Your guess", g.mine, "mine"), bar("What happened", real, "real")), el("p", {}, g.q.answer), el("div", { class: "row" }, list, el("button", { type: "button", class: "pill", onclick: () => { show("change"); } }, "Try to fix it")));
  }
  const nice = (v: number) => { const p = 10 ** Math.floor(Math.log10(Math.max(1e-9, v))); return [1, 1.5, 2, 3, 4, 5, 8, 10].find((k) => k * p >= v)! * p; };

  // ---- The panel and the readings

  const pages: Record<Tab, HTMLElement> = {
    follow: el("div", { class: "page3" }, system.journeys.length > 1 && el("div", { class: "trips" }, ...journeyButtons), itemBox, el("div", { class: "row steer" }, play, backward, forward, total), stepList),
    change: el("div", { class: "page3" }, ...wider.map(control), el("h3", {}, "How full each part is"), busiest, el("p", { class: "lead" }, "Select any object in the picture to see what it does or switch it off."), offList, el("div", { class: "row" }, reset)),
    guess: el("div", { class: "page3" }, guessBox),
  };
  const tabs = new Map(([["follow", `Follow one`], ["change", "Change it"], ["guess", "Guess"]] as [Tab, string][]).filter(([t]) => t !== "guess" || system.guesses.length).map(([t, words]) => [t, el("button", { type: "button", role: "tab", id: `tab-${t}`, "aria-controls": `page-${t}`, onclick: () => { show(t); } }, words)]));
  for (const [t, p] of Object.entries(pages)) { p.id = `page-${t}`; p.setAttribute("role", "tabpanel"); p.setAttribute("aria-labelledby", `tab-${t}`); }
  function show(t: Tab): void { tab = t; for (const [k, b] of tabs) { b.setAttribute("aria-selected", String(k === t)); b.tabIndex = k === t ? 0 : -1; } for (const [k, p] of Object.entries(pages)) p.hidden = k !== t; }
  const readings = [{ id: "time", label: TIME.label, say: span }, ...system.values.filter((v) => v.label).slice(0, 5).map((v) => ({ id: v.id, label: v.label!, say: measureOf(v.id).say }))].filter((r) => r.id !== "time" || system.journeys[0]!.steps.some((s) => s.answered)).map((r) => { const v = el("dd"), was = el("small"); return { ...r, v, was, e: el("div", {}, el("dt", {}, r.label), v, was) }; });
  const drawReadings = () => { for (const r of readings) { const now = live.measure(r.id), before = usual.measure(r.id), a = r.say(now), b = r.say(before); r.v.textContent = a; r.was.textContent = a === b ? "" : `was ${b}`; } };
  const drawChips = () => { for (const [id, c] of chips) { const l = live.loads.get(id)!, words = !l.up ? "Off" : l.waiting >= 1 ? `${format(l.waiting)} waiting` : l.share > 0.85 ? full(l.share) : ""; c.b.classList.toggle("bad", !l.up || l.share > 1); if (words !== c.words) { c.words = words; c.state.textContent = words; c.w = 0; } } };

  /** Everything that follows from a new setting. */
  function changed(): void {
    const before = steps[at]; steps = live.walk(journey);
    if (before) { const same = steps.findIndex((s) => s.at === before.at && s.title === before.title); const now = same >= 0 ? same : Math.min(at, steps.length - 1); if (steps[now]!.at !== before.at) { turnNo++; stopPlaying(); at = now; void world?.travel(before.at, steps[now]!.at, true); } else at = now; }
    for (const f of inputs.values()) f(); world?.refresh(); for (const s of system.stations) if (s.inside) { const p = s.inside.inputs.map((x) => Math.max(0, live.number(x.push))), most = Math.max(3, ...p); world?.push(s.id, p.map((x) => x / most)); }
    drawChips(); drawReadings(); drawLoads(); drawNote(); drawSteps();
  }

  const talk = el("div"), panel = el("aside", { class: "panel3", "aria-label": "Follow, change or guess" }, el("div", { class: "tabs3", role: "tablist", onkeydown: (e: Event) => { const k = (e as KeyboardEvent).key, all = [...tabs.keys()], i = all.indexOf(tab); if (k !== "ArrowRight" && k !== "ArrowLeft") return; const n = all[(i + (k === "ArrowRight" ? 1 : all.length - 1)) % all.length]!; show(n); tabs.get(n)!.focus(); } }, ...tabs.values()), ...Object.values(pages), note, talk), strip = el("dl", { class: "strip" }, ...readings.map((r) => r.e)), bench = el("div", { class: "bench", onkeydown: (e: Event) => { if ((e as KeyboardEvent).key === "Escape" && chosen) { const from = chips.get(chosen)!.b; choose(null); from.focus({ preventScroll: true }); } } }, scene, head, strip, panel);
  const doubts = system.assumptions.length ? el("details", { class: "doubts3" }, el("summary", {}, "What is assumed here"), el("ul", {}, ...system.assumptions.map((a) => el("li", {}, a)))) : null;
  const element = el("section", { class: "sys", "aria-label": system.title }, bench, doubts);

  let seen = true; const watch = new IntersectionObserver(([e]) => { seen = e!.isIntersecting; world?.pause(still || !seen); });
  let shape = ""; const size = new ResizeObserver(() => {
    const w = scene.clientWidth, h = scene.clientHeight; if (!w || !h) return;
    // On wide screens the panel, the title and the readings lie over the picture, so the world is framed in what they leave.
    const box = scene.getBoundingClientRect(), over = getComputedStyle(scene).position === "absolute", room = over ? { left: 20, top: words.getBoundingClientRect().bottom - box.top - 4, right: box.right - panel.getBoundingClientRect().left + 8, bottom: box.bottom - strip.getBoundingClientRect().top + 30 } : { left: 0, top: 44, right: 0, bottom: 0 }, ratio = (w - room.left - room.right) / (h - room.top - room.bottom);
    const now = ratio > 1.15 ? "wide" : ratio > 0.8 ? "square" : "tall";
    if (!world || shape !== now) { shape = now; if (!build(ratio)) { size.disconnect(); return; } }
    band = over ? { y0: room.top + 6, y1: h - room.bottom + 26 } : null; bench.style.setProperty("--foot", `${scene.offsetTop + scene.offsetHeight}px`); scene.style.setProperty("--over", `${Math.round(room.top)}px`); scene.style.setProperty("--under", `${Math.round(room.bottom - 26)}px`); world!.resize(w, h, room); for (const c of chips.values()) c.w = 0;
  });
  function build(aspect: number): boolean {
    world?.stop(); world?.canvas.remove();
    try { world = createWorld(system, live, { calm, aspect }); } catch (e) { console.error(e); world = null; scene.replaceChildren(el("p", { class: "flat" }, "This browser cannot show 3D here. Everything else on the page still works.")); return false; }
    world.onFrame = put; world.onChoose = (id) => { if (id || chosen) choose(id); }; world.canvas.setAttribute("aria-hidden", "true"); scene.prepend(world.canvas); if (still) world.pause(true);
    changed(); if (at >= 0) void world.travel(null, steps[at]!.at, true); else if (chosen) world.look(chosen); return true;
  }
  size.observe(scene); size.observe(words); size.observe(strip); watch.observe(scene);
  // Queues grow and drain in real time.
  let beat = 0; const clock = setInterval(() => { if (!seen || still) return; if (live.advance(0.2) && ++beat % 2 === 0) { drawChips(); drawReadings(); drawLoads(); if (chosen) line.textContent = loadWords(chosen); if (!moving) { steps = live.walk(journey); const end = live.answerTime(journey); if (total.textContent) total.textContent = Number.isFinite(end) ? `Answered in ${span(end)}` : "No answer ever comes"; } } }, 200);
  show("follow"); drawGuess(); changed();

  return {
    element, picture: (width) => { try { return world?.snapshot(width) ?? null; } catch { return null; } },
    stop() { stopped = true; playing = false; turnNo++; clearInterval(clock); size.disconnect(); watch.disconnect(); world?.stop(); },
    allowQuestions(ask) {
      if (talk.childElementCount) return; const reply = el("p", { class: "reply3", "aria-live": "polite" }), box = el("input", { type: "text", maxlength: 300, placeholder: "Ask Claude about this system", "aria-label": "Ask about this system" }), send = el("button", { type: "submit", class: "round solid", "aria-label": "Ask Claude" }, icon("send"));
      talk.className = "talk3"; talk.append(el("form", { class: "ask", onsubmit: async (e: Event) => {
        e.preventDefault(); const q = box.value.trim(); if (!q || send.disabled) return; send.disabled = true; reply.textContent = "Claude is thinking it through…";
        try { const a = await ask(Object.fromEntries([...system.controls.map((c) => [c.label, String(live.scope[c.id])]), ...readings.map((r) => [r.label, r.say(live.measure(r.id))]), ...system.stations.map((s) => [s.name, loadWords(s.id)])]), q); if (stopped) return; box.value = ""; reply.textContent = a.answer; if (a.off.length || Object.keys(a.set).length) { live.reset(); live.setAll(a.set, a.off); changed(); } if (a.look) choose(a.look); }
        catch (x) { reply.textContent = (x as Error).message; } finally { send.disabled = false; }
      } }, box, send)); talk.prepend(reply);
    },
  };
}
