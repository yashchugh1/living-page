import "./page.css";
import "./player.css";
import "./system.css";
import { CannotMake, askScene, makeScene, type Step } from "../ai/pipeline.ts";
import { AskFailed, findProvider, type Provider } from "../ai/providers.ts";
import type { Layers } from "../engine/render.ts";
import { parseScene, type Scene } from "../engine/scene.ts";
import { gallery, score } from "../../gallery/index.ts";
import { systems } from "../../gallery/systems/index.ts";
import { askSystem, makeSystem, type SystemStep } from "../system/make.ts";
import { parseSystem, type System } from "../system/system.ts";
import { el } from "./dom.ts";
import { canSave, filenameFor, save, standalone, standaloneSystem } from "./export.ts";
import { icon, type Icon } from "./icons.ts";
import { openLayers, openPhoto, picturesFor, type LayerFiles, type Photo } from "./photo.ts";
import { createPlayer, type Player } from "./player.ts";
import { addSaved, dropSaved, dropSystem, keepSystem, readSaved, readSystems, type Saved } from "./saved.ts";
import { createSystemView } from "./system-view.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $("stage"), rail = $("rail"), file = $<HTMLInputElement>("file");
const provider: Promise<Provider | null> = findProvider();
let player: Pick<Player, "stop"> | null = null, work: AbortController | null = null, saved: Saved[] = readSaved(), visit = 0;

function clear(...content: HTMLElement[]): void { player?.stop(); player = null; work?.abort(); work = null; visit++; stage.replaceChildren(...(content.length ? [el("div", {}, ...content)] : [])); scrollTo({ top: 0 }); }
const top = (title: string, words: string, ...acts: (HTMLElement | null)[]) => el("header", { class: "top" }, el("div", {}, el("h1", {}, title), el("p", {}, words)), el("div", { class: "acts" }, ...acts));
const upload = () => el("button", { type: "button", class: "pill solid", onclick: () => { kind = "moving"; file.click(); } }, icon("camera"), "Use your own photo");
const makeOwn = () => el("button", { type: "button", class: "pill solid", onclick: () => { kind = "system"; compose(); } }, icon("create"), "Create");

// ---- Moving between views

type View = "create" | "live" | "explore" | "mine" | "tests";
const VIEWS: [View, Icon, string][] = [["live", "live", "Live view"], ["explore", "explore", "Explore"], ["create", "create", "Create"], ["mine", "mine", "Your pages"], ["tests", "tests", "Test results"]];
function mark(view: View): void { document.body.dataset.view = view; for (const b of rail.querySelectorAll("button")) { if (b.dataset.view === view) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); } }
let last = "";
function go(view: View): void {
  // Leaving a picture that is still being read would stop it, so the rail waits until it is done or stopped.
  if (work) return;
  if (view === "live") { void open(last || systems[0]!.id); return; }
  if (view === "create") { compose(); return; }
  mark(view);
  const grid = (...tiles: HTMLElement[]) => el("ul", { class: "grid" }, ...tiles);
  if (view === "explore") clear(top("Explore", "Ready examples to walk around, run and break.", null), el("h2", { class: "part" }, "Systems in 3D"), el("ul", { class: "grid first" }, ...systems.map((s) => tile(s.id, s.system as { title: string }, s.picture))), el("h2", { class: "part" }, "Moving diagrams"), grid(...gallery.map((g) => tile(g.id, g.scene, g.picture))));
  else if (view === "mine") {
    const made = readSystems();
    if (made.length + saved.length) clear(top("Your pages", "What you make is kept in this browser only."), grid(...made.map((s) => tile(s.id, s.system, s.picture || systems[0]!.picture, () => { dropSystem(s.id); })), ...saved.map((s) => tile(s.id, s.scene, s.picture, () => { saved = dropSaved(s.id); }))));
    else clear(top("Your pages", "What you make is kept in this browser only."), el("div", { class: "card empty" }, icon("cube"), el("h2", {}, "Nothing here yet"), el("p", {}, "Describe how something works, or add a picture of it. Claude turns it into something you can walk around, run and break."), makeOwn()));
  }
  else clear(top("Test results", "What was checked, how it went, and how far to trust it."), score());
}
$("do").append(makeOwn());
rail.append(...VIEWS.map(([view, sign, name]) => el("button", { type: "button", "data-view": view, onclick: () => { go(view); } }, el("i", {}, icon(sign)), name)));

function tile(id: string, scene: { title?: unknown; summary?: unknown }, picture: string, forget?: () => void): HTMLElement {
  const title = String(scene.title ?? "Untitled");
  return el("li", {}, el("button", { type: "button", class: "open", onclick: () => { void open(id); } }, el("span", { class: "shot" }, el("img", { src: picture, alt: "", loading: "lazy" }), el("img", { src: picture, alt: "", loading: "lazy" })), el("strong", {}, title), el("span", {}, String(scene.summary ?? ""))),
    forget && el("button", { type: "button", class: "round small drop", "aria-label": `Delete ${title}`, onclick: () => { forget(); go("mine"); } }, icon("close")));
}

// ---- Showing a working page

function present(scene: Scene, photo: Photo, picture: string, news = "", drawn?: { files: LayerFiles; layers: Layers }): void {
  const said = el("p", { class: "said", "aria-live": "polite" }, news);
  const keep = el("button", { type: "button", class: "round", hidden: true, title: "Save as a file", "aria-label": "Save as a file", onclick: async () => {
    said.textContent = "";
    try { await save(filenameFor(scene.title), standalone(scene, picture, drawn?.files)); } catch (e) { said.textContent = (e as { code?: string }).code === "declined" ? "" : "The file was not saved."; }
  } }, icon("save"));
  void canSave().then((yes) => { keep.hidden = !yes; });
  clear();
  const mine = player = createPlayer({ scene, photo: photo.pixels, layers: drawn?.layers, actions: [said, keep, upload()] });
  stage.replaceChildren(mine.element);
  // The page works at once; the box for typed questions joins when Claude turns out to be available.
  void provider.then((claude) => { if (claude && player === mine) mine.allowQuestions((now, q) => askScene(claude.ask, scene, now, q)); });
}

/** Shows a 3D system. Returns the view, so that a new one can be pictured for the list. */
function presentSystem(system: System, news = "") {
  const said = el("p", { class: "said", "aria-live": "polite" }, news), keep = el("button", { type: "button", class: "round", hidden: true, title: "Save as a file", "aria-label": "Save as a file", onclick: async () => { said.textContent = ""; try { await save(filenameFor(system.title), standaloneSystem(system)); } catch (e) { said.textContent = (e as { code?: string }).code === "declined" ? "" : "The file was not saved."; } } }, icon("save"));
  void canSave().then((yes) => { keep.hidden = !yes; });
  clear(); const mine = createSystemView(system, [keep], said); player = mine; stage.replaceChildren(mine.element);
  void provider.then((claude) => { if (claude && player === mine) mine.allowQuestions((now, q) => askSystem(claude.ask, system, now, q)); });
  return mine;
}

async function open(id: string): Promise<void> {
  const known = systems.find((s) => s.id === id) ?? readSystems().find((s) => s.id === id);
  if (known) { const { system } = parseSystem(known.system); last = id; if (system) presentSystem(system); else clear(el("p", { class: "loading" }, "This saved system can no longer be read.")); mark("live"); return; }
  const ready = gallery.find((g) => g.id === id), item = ready ?? saved.find((s) => s.id === id);
  if (!item) return;
  const { scene } = parseScene(item.scene, item.scene.height);
  clear(el("p", { class: "loading" }, "Opening…")); const mine = visit;
  if (!scene) { stage.replaceChildren(el("p", { class: "loading" }, "This saved page can no longer be read.")); return; }
  last = id; mark("live");
  let photo: Photo, layers: Layers | undefined;
  try { [photo, layers] = await Promise.all([openPhoto(item.picture), ready && openLayers(ready.layers)]); } catch { if (mine === visit) stage.replaceChildren(el("p", { class: "loading" }, "This saved picture can no longer be opened.")); return; }
  if (mine !== visit) return;
  present(scene, photo, item.picture, "", ready && layers && { files: ready.layers, layers });
}

// ---- Making a new one

const failure = (title: string, message: string, ...buttons: HTMLElement[]) => el("div", { class: "card sheetlet", role: "alert" }, el("h2", {}, title), el("p", {}, message), el("div", { class: "row" }, ...buttons));
const another = () => el("button", { type: "button", class: "pill", onclick: () => { file.click(); } }, "Choose another picture");
const back = () => el("button", { type: "button", class: "pill", onclick: () => { go("explore"); } }, "See the examples");
const beside = (photo: Photo, panel: HTMLElement) => el("div", {}, top("Your diagram", "One picture is all it needs."), el("div", { class: "intake" }, el("figure", {}, photo.canvas), panel));

type Kind = "system" | "moving";
let kind: Kind = "system", told = "";
const IDEAS: [string, string][] = [
  ["A food order, from tap to door", "A customer orders food in an app. The restaurant accepts and cooks it, the system finds a courier and predicts the arrival time, and the customer watches it on a map. Show the backend and the model that predicts times."],
  ["This morning's sales dashboard", "Every shop sends its sales during the day. At night a job collects, cleans and joins them in a data warehouse, checks catch broken numbers, and by 8 in the morning managers open a dashboard and a sales forecast. Show what happens when one source is late or wrong."],
  ["Trying a new model safely", "A team has trained a new version of a machine learning model. A small share of users gets the new one, the rest keep the old one, results are compared, and then it is rolled out or rolled back. Show the traffic split, the monitoring and how long it takes to be sure."],
];

/** Everything a new page starts from: words, a picture, or both. */
function compose(photo?: Photo, source?: Blob, turns = 0): void {
  mark("create"); if (!photo) clear(); const mine = visit;
  const redraw = () => { compose(photo, source, turns); }, box = el(kind === "system" ? "textarea" : "input", { id: "hint", maxlength: kind === "system" ? 6000 : 300, placeholder: kind === "system" ? "For example: a customer pays in our app, the backend asks a fraud model for a score, and a person checks the unsure ones." : "For example: only the left pulley moves" });
  box.value = told; box.addEventListener("input", () => { told = box.value; });
  const choice = (k: Kind, name: string, words: string) => el("button", { type: "button", "aria-pressed": String(kind === k), onclick: () => { kind = k; redraw(); } }, el("b", {}, name), el("span", {}, words));
  const picture = photo ? el("div", {}, el("figure", {}, photo.canvas), el("div", { class: "under" }, el("button", { type: "button", class: "pill", onclick: () => { void take(source!, (turns + 1) % 4); } }, "Turn it"), another(), el("button", { type: "button", class: "pill", onclick: () => { compose(); } }, "Remove it")))
    : el("button", { type: "button", class: "add", onclick: () => { file.click(); } }, icon("photo"), el("b", {}, kind === "system" ? "Add a picture, if you have one" : "Add a picture"), el("span", {}, kind === "system" ? "A whiteboard sketch, a slide or a flow chart. You can also drop or paste it." : "A printed or hand-drawn diagram of something that moves. You can also drop or paste it."));
  const wrong = el("p", { role: "alert" });
  const form = el("form", { class: "card sheetlet", onsubmit: async (e: Event) => {
    e.preventDefault(); const words = box.value.trim(); wrong.textContent = "";
    if (kind === "moving" && !photo) { wrong.textContent = "Add a picture first. This one works on the picture itself."; return; }
    if (kind === "system" && !photo && words.length < 12) { wrong.textContent = "Say a little more about how it works, or add a picture."; return; }
    const claude = await Promise.race([provider, new Promise<null>((ok) => setTimeout(ok, 20_000, null))]); if (mine !== visit) return;
    if (!claude) { stage.replaceChildren(failure("Claude is not available here", window.claude ? "Sign in to Claude, or ask your organisation to allow pages to use it. The examples work without it." : "This copy has no Claude key yet. The README explains how to add one. The examples work without it.", back())); return; }
    if (kind === "system") void build(claude, words, photo); else void make(photo!, claude, words);
  } }, el("div", { class: "which", role: "group", "aria-label": "What to make" }, choice("system", "A system in 3D", "Apps, backends, AI and workflows"), choice("moving", "A moving picture", "A diagram that works on the photo")),
    el("label", {}, kind === "system" ? "Describe how it works" : "Anything Claude should know? (optional)", box),
    kind === "system" && !photo && el("div", { class: "ideas" }, el("span", {}, "Or start from one of these:"), ...IDEAS.map(([name, words]) => el("button", { type: "button", onclick: () => { box.value = told = words; box.focus(); } }, name))),
    photo?.small && el("p", {}, `This picture is small (${photo.small} pixels), so tiny labels may be misread. If you have a bigger copy, use that one.`), wrong,
    el("div", { class: "row" }, el("button", { type: "submit", class: "pill solid" }, kind === "system" ? "Build it in 3D" : "Make it move")), el("p", { class: "quiet" }, window.claude ? "What you add is sent to Claude and uses your own Claude account." : "What you add is sent to Claude with this server's key."));
  stage.replaceChildren(el("div", {}, top("Create", "Describe it, show a picture of it, or do both."), el("div", { class: "intake" }, form, picture)));
}

async function take(source: Blob, turns = 0): Promise<void> {
  mark("create");
  clear(el("p", { class: "loading" }, "Opening your picture…")); const mine = visit;
  let photo: Photo;
  try { photo = await openPhoto(source, turns); } catch (e) { if (mine === visit) stage.replaceChildren(failure("That picture did not open", (e as Error).message, another(), back())); return; }
  if (mine === visit) compose(photo, source, turns);
}

const SYSTEM_STEPS: [SystemStep, string][] = [["read", "Working out the parts, the numbers and what depends on what"], ["test", "Running it and testing every control"], ["repair", "Fixing what the tests found"]];
async function build(claude: Provider, words: string, photo?: Photo): Promise<void> {
  const rows = new Map(SYSTEM_STEPS.map(([id, w]) => [id, el("li", { hidden: id === "repair" }, w)])), clock = el("p"), begun = Date.now(), stop = new AbortController(), given = () => (photo ? el("figure", {}, photo.canvas) : el("div", { class: "card said-by" }, words));
  const layout = (panel: HTMLElement) => el("div", {}, top("Your system", "Claude plans it, runs it and tests it before you see it."), el("div", { class: "intake" }, given(), panel));
  clear(layout(el("div", { class: "card sheetlet" }, el("h2", {}, "Building your system"), el("ol", { class: "steps", role: "status" }, ...rows.values()), clock, el("div", { class: "row" }, el("button", { type: "button", class: "pill", onclick: () => { stop.abort(); work = null; compose(photo); } }, "Stop")))));
  const mine = visit; work = stop;
  const tick = () => { const s = Math.round((Date.now() - begun) / 1000); clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} so far. This can take several minutes. Keep this page open.`; }; tick(); const timer = setInterval(tick, 1000);
  const step = (now: SystemStep) => { if (now === "repair") rows.get("repair")!.hidden = false; const order: SystemStep[] = ["read", "test", "repair"]; for (const [id, row] of rows) row.className = id === now ? "now" : order.indexOf(id) < order.indexOf(now) ? "done" : ""; };
  try {
    const pictures = photo ? [await new Promise<Blob>((ok, no) => { photo.canvas.toBlob((b) => { if (b) ok(b); else no(new Error("no picture")); }, "image/jpeg", 0.9); })] : [];
    const made = await makeSystem({ ask: claude.ask, words, pictures, signal: stop.signal, onStep: step }); if (mine !== visit) return;
    const id = `sys-made-${Date.now()}`, kept = keepSystem({ id, system: made.system, picture: "" }); last = id; told = ""; work = null;
    const view = presentSystem(made.system, kept ? "" : "This browser has no room to keep this system. Save it as a file if you want it later."); mark("live");
    if (kept) setTimeout(() => { const shot = player === view ? view.picture() : null; if (shot) keepSystem({ id, system: made.system, picture: shot }); }, 1500);
  } catch (e) {
    if (mine !== visit || stop.signal.aborted) return;
    const retry = el("button", { type: "button", class: "pill solid", onclick: () => { void build(claude, words, photo); } }, "Try again"), edit = el("button", { type: "button", class: "pill", onclick: () => { told = words; kind = "system"; compose(photo); } }, "Change what I wrote");
    const panel = e instanceof CannotMake && e.kind === "not-a-diagram" ? failure("There is no system to build here", e.message, edit, back()) : e instanceof CannotMake && e.kind === "failed-tests" ? failure("Claude could not get this one right", "Its version kept failing its own tests, so it is not shown. A simpler description may help.", retry, edit) : e instanceof CannotMake ? failure("The answer was cut off", "Claude's reply did not arrive whole. Trying again usually helps, and so does asking for fewer parts.", retry, edit) : e instanceof AskFailed ? failure("Claude could not answer", e.message, retry, edit) : failure("Something went wrong on this page", "What you wrote is still here. Try again.", retry, edit);
    if (!(e instanceof CannotMake || e instanceof AskFailed)) console.error(e); if (e instanceof CannotMake && e.problems.length) panel.append(el("details", {}, el("summary", {}, "What failed"), el("ul", {}, ...e.problems.slice(0, 8).map((p) => el("li", {}, `${p.where}: ${p.what}`)))));
    stage.replaceChildren(layout(panel));
  } finally { clearInterval(timer); if (work === stop) work = null; }
}

const STEPS: [Step, string][] = [["read", "Reading the diagram and working out how it works"], ["test", "Testing the science and every control"], ["repair", "Fixing what the tests found"], ["compare", "Comparing the moving version with your photo"]];

async function make(photo: Photo, claude: Provider, hint: string): Promise<void> {
  const rows = new Map(STEPS.map(([id, words]) => [id, el("li", { hidden: id === "repair" }, words)])), clock = el("p"), begun = Date.now();
  const stop = new AbortController();
  clear(beside(photo, el("div", { class: "card sheetlet" }, el("h2", {}, "Bringing it to life"), el("ol", { class: "steps", role: "status" }, ...rows.values()), clock, el("div", { class: "row" }, el("button", { type: "button", class: "pill", onclick: () => { stop.abort(); work = null; compose(photo); } }, "Stop")))));
  const mine = visit;
  work = stop;
  const tick = () => { const s = Math.round((Date.now() - begun) / 1000); clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} so far. This can take several minutes. Keep this page open.`; };
  tick(); const timer = setInterval(tick, 1000);
  let compared = false;
  const step = (now: Step) => {
    compared ||= now === "compare";
    const order: Step[] = ["read", "test", "repair", "compare"];
    if (now === "repair") rows.get("repair")!.hidden = false;
    for (const [id, row] of rows) row.className = id === now ? "now" : compared && id !== now || order.indexOf(id) < order.indexOf(now) ? "done" : "";
  };
  try {
    const made = await makeScene({ ask: claude.ask, pictures: await picturesFor(photo), pixels: photo.pixels, height: photo.height, hint, signal: stop.signal, onStep: step });
    if (mine !== visit) return;
    const id = `made-${Date.now()}`, picture = photo.canvas.toDataURL("image/jpeg", 0.82);
    told = ""; const kept = addSaved({ id, scene: made.scene, picture }), stored = kept.list.some((s) => s.id === id);
    saved = kept.list; last = id;
    present(made.scene, photo, picture, !stored ? "This browser has no room to keep this page. Save it as a file if you want it later." : kept.dropped ? "Your oldest page was removed to make room for this one." : "");
  } catch (e) {
    if (mine !== visit || stop.signal.aborted) return;
    const retry = el("button", { type: "button", class: "pill", onclick: () => { void make(photo, claude, hint); } }, "Try again");
    const panel = e instanceof CannotMake && e.kind === "not-a-diagram" ? failure("There is nothing here to move", e.message, another(), back())
      : e instanceof CannotMake && e.kind === "failed-tests" ? failure("Claude could not get this one right", "Its version kept failing its own tests, so it is not shown. A clearer photo or a short note about how the thing works may help.", retry, another(), back())
      : e instanceof CannotMake ? failure("The answer was cut off", "Claude's reply did not arrive whole. Trying again usually helps.", retry, back())
      : e instanceof AskFailed ? failure("Claude could not answer", e.message, ...(e.kind === "off" || e.kind === "declined" ? [another()] : [retry]), back())
      : failure("Something went wrong on this page", "Your picture is still here. Try again, or use another one.", retry, another());
    if (!(e instanceof CannotMake || e instanceof AskFailed)) console.error(e);
    if (e instanceof CannotMake && e.problems.length) panel.append(el("details", {}, el("summary", {}, "What failed"), el("ul", {}, ...e.problems.slice(0, 8).map((p) => el("li", {}, `${p.where}: ${p.what}`)))));
    stage.replaceChildren(beside(photo, panel));
  } finally { clearInterval(timer); if (work === stop) work = null; }
}

// ---- Ways to bring a picture in

file.addEventListener("change", () => { const f = file.files?.[0]; file.value = ""; if (f) void take(f); });
addEventListener("paste", (e) => { const f = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/")); if (f) { e.preventDefault(); void take(f); } });
let depth = 0;
const over = (by: number) => { depth = Math.max(0, depth + by); document.body.classList.toggle("over", depth > 0); };
addEventListener("dragenter", (e) => { if (e.dataTransfer?.types.includes("Files")) over(1); });
addEventListener("dragleave", (e) => { if (e.dataTransfer?.types.includes("Files")) over(-1); });
addEventListener("dragover", (e) => { e.preventDefault(); });
addEventListener("drop", (e) => { e.preventDefault(); over(-9); const f = [...(e.dataTransfer?.files ?? [])].find((f) => f.type.startsWith("image/")); if (f) void take(f); });

void open(systems[0]!.id);
