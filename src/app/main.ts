import "./page.css";
import "./player.css";
import { CannotMake, askScene, makeScene, type Step } from "../ai/pipeline.ts";
import { AskFailed, findProvider, type Provider } from "../ai/providers.ts";
import { parseScene, type Scene } from "../engine/scene.ts";
import { gallery, score } from "../../gallery/index.ts";
import { el } from "./dom.ts";
import { canSave, filenameFor, save, standalone } from "./export.ts";
import { openPhoto, picturesFor, type Photo } from "./photo.ts";
import { createPlayer, type Player } from "./player.ts";
import { addSaved, dropSaved, readSaved, type Saved } from "./saved.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $("stage"), shelf = $("shelf"), file = $<HTMLInputElement>("file");
const provider: Promise<Provider | null> = findProvider();
let player: Player | null = null, work: AbortController | null = null, current = "", saved: Saved[] = readSaved(), visit = 0;

function clear(...content: HTMLElement[]): void { player?.stop(); player = null; work?.abort(); work = null; visit++; stage.replaceChildren(...content); }

// ---- Showing a working page

function present(scene: Scene, photo: Photo, picture: string, news = ""): void {
  const note = el("p", { "aria-live": "polite" }, news);
  const keep = el("button", { type: "button", class: "plain", hidden: true, onclick: async () => {
    note.textContent = "";
    try { await save(filenameFor(scene.title), standalone(scene, picture)); } catch (e) { note.textContent = (e as { code?: string }).code === "declined" ? "" : "The file was not saved."; }
  } }, "Save as a file");
  void canSave().then((yes) => { keep.hidden = !yes; });
  clear();
  const mine = player = createPlayer({ scene, photo: photo.pixels, actions: [keep, note] });
  stage.replaceChildren(mine.element);
  // The page works at once; the box for typed questions joins when Claude turns out to be available.
  void provider.then((claude) => { if (claude && player === mine) mine.allowQuestions((now, q) => askScene(claude.ask, scene, now, q)); });
}

async function open(id: string): Promise<void> {
  const item = gallery.find((g) => g.id === id) ?? saved.find((s) => s.id === id);
  if (!item) return;
  const { scene } = parseScene(item.scene, item.scene.height);
  clear(el("p", { class: "loading" }, "Opening…")); const mine = visit;
  if (!scene) { stage.replaceChildren(el("p", { class: "loading" }, "This saved page can no longer be read.")); return; }
  current = id; drawShelf();
  let photo: Photo;
  try { photo = await openPhoto(item.picture); } catch { if (mine === visit) stage.replaceChildren(el("p", { class: "loading" }, "This saved picture can no longer be opened.")); return; }
  if (mine !== visit) return;
  present(scene, photo, item.picture);
}

function drawShelf(): void {
  const item = (id: string, title: string, picture: string, mine: boolean) => {
    const thumb = el("span"); thumb.style.backgroundImage = `url("${picture}")`;
    return el("li", {}, el("button", { type: "button", class: "open", "aria-current": String(id === current), onclick: () => { void open(id); stage.scrollIntoView({ block: "start", behavior: "smooth" }); } }, thumb, title),
      mine && el("button", { type: "button", class: "drop", "aria-label": `Delete ${title}`, onclick: () => { saved = dropSaved(id); drawShelf(); } }, "×"));
  };
  shelf.replaceChildren(...saved.map((s) => item(s.id, String(s.scene.title), s.picture, true)), ...gallery.map((g) => item(g.id, g.scene.title, g.picture, false)));
}

// ---- Making a new one

const failure = (title: string, message: string, ...buttons: HTMLElement[]) => el("div", { class: "panel", role: "alert" }, el("h2", {}, title), el("p", {}, message), el("div", { class: "row" }, ...buttons));
const another = () => el("button", { type: "button", class: "plain", onclick: () => { file.click(); } }, "Choose another picture");
const back = () => el("button", { type: "button", class: "plain", onclick: () => { void open(gallery[0]!.id); } }, "Back to the examples");
const beside = (photo: Photo, panel: HTMLElement) => el("div", { class: "intake" }, el("figure", {}, photo.canvas), panel);

async function take(source: Blob, turns = 0): Promise<void> {
  current = ""; drawShelf();
  clear(el("p", { class: "loading" }, "Opening your picture…")); const mine = visit;
  stage.scrollIntoView({ block: "start" });
  let photo: Photo;
  try { photo = await openPhoto(source, turns); } catch (e) { if (mine === visit) stage.replaceChildren(failure("That picture did not open", (e as Error).message, another(), back())); return; }
  const claude = await Promise.race([provider, new Promise<null>((ok) => setTimeout(ok, 20_000, null))]);
  if (mine !== visit) return;
  if (!claude) {
    stage.replaceChildren(beside(photo, failure("Claude is not available here", window.claude ? "Sign in to Claude, or ask your organisation to allow pages to use it. The examples below work without it." : "This copy has no Claude key yet. The README explains how to add one. The examples below work without it.", back())));
    return;
  }
  const hint = el("input", { id: "hint", type: "text", maxlength: 300, placeholder: "For example: only the left pulley moves" });
  stage.replaceChildren(beside(photo, el("form", { class: "panel", onsubmit: (e: Event) => { e.preventDefault(); void make(photo, claude, hint.value.trim()); } },
    el("h2", {}, "Is the diagram clear and upright?"),
    el("p", {}, "A photo taken straight from above, with the diagram filling the frame, works best."),
    el("label", {}, "Anything Claude should know? (optional)", hint),
    el("div", { class: "row" }, el("button", { type: "submit", class: "big" }, "Make it move"), el("button", { type: "button", class: "plain", onclick: () => { void take(source, (turns + 1) % 4); } }, "Turn it"), another()),
    el("p", {}, claude.kind === "claude" ? "This sends the picture to Claude and uses your own Claude account." : "This sends the picture to Claude with this server's key."))));
}

const STEPS: [Step, string][] = [["read", "Reading the diagram and working out how it works"], ["test", "Testing the science and every control"], ["repair", "Fixing what the tests found"], ["compare", "Comparing the moving version with your photo"]];

async function make(photo: Photo, claude: Provider, hint: string): Promise<void> {
  const rows = new Map(STEPS.map(([id, words]) => [id, el("li", { hidden: id === "repair" }, words)])), clock = el("p"), begun = Date.now();
  const stop = new AbortController();
  clear(beside(photo, el("div", { class: "panel" }, el("h2", {}, "Bringing it to life"), el("ol", { class: "steps", role: "status" }, ...rows.values()), clock, el("div", { class: "row" }, el("button", { type: "button", class: "plain", onclick: () => { stop.abort(); void open(gallery[0]!.id); } }, "Stop")))));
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
    const kept = addSaved({ id, scene: made.scene, picture }), stored = kept.list.some((s) => s.id === id);
    saved = kept.list; current = id; drawShelf();
    present(made.scene, photo, picture, !stored ? "This browser has no room to keep this page. Save it as a file if you want it later." : kept.dropped ? "Your oldest page was removed to make room for this one." : "");
  } catch (e) {
    if (mine !== visit || stop.signal.aborted) return;
    const retry = el("button", { type: "button", class: "plain", onclick: () => { void make(photo, claude, hint); } }, "Try again");
    const panel = e instanceof CannotMake && e.kind === "not-a-diagram" ? failure("There is nothing here to move", e.message, another(), back())
      : e instanceof CannotMake && e.kind === "failed-tests" ? failure("Claude could not get this one right", "Its version kept failing its own tests, so it is not shown. A clearer photo or a short note about how the thing works may help.", retry, another(), back())
      : e instanceof CannotMake ? failure("The answer was cut off", "Claude's reply did not arrive whole. Trying again usually helps.", retry, back())
      : e instanceof AskFailed ? failure("Claude could not answer", e.message, ...(e.kind === "off" || e.kind === "declined" ? [another()] : [retry]), back())
      : failure("Something went wrong on this page", "Your picture is still here. Try again, or use another one.", retry, another());
    if (!(e instanceof CannotMake || e instanceof AskFailed)) console.error(e);
    if (e instanceof CannotMake && e.problems.length) panel.append(el("details", {}, el("summary", {}, "What failed"), el("ul", {}, ...e.problems.slice(0, 8).map((p) => el("li", {}, `${p.where}: ${p.what}`)))));
    stage.replaceChildren(beside(photo, panel));
  } finally { clearInterval(timer); }
}

// ---- Ways to bring a picture in

$("choose").addEventListener("click", () => { file.click(); });
file.addEventListener("change", () => { const f = file.files?.[0]; file.value = ""; if (f) void take(f); });
addEventListener("paste", (e) => { const f = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/")); if (f) { e.preventDefault(); void take(f); } });
let depth = 0;
const over = (by: number) => { depth = Math.max(0, depth + by); document.body.classList.toggle("over", depth > 0); };
addEventListener("dragenter", (e) => { if (e.dataTransfer?.types.includes("Files")) over(1); });
addEventListener("dragleave", (e) => { if (e.dataTransfer?.types.includes("Files")) over(-1); });
addEventListener("dragover", (e) => { e.preventDefault(); });
addEventListener("drop", (e) => { e.preventDefault(); over(-9); const f = [...(e.dataTransfer?.files ?? [])].find((f) => f.type.startsWith("image/")); if (f) void take(f); });

$("score").replaceChildren(score());
drawShelf();
void open(gallery[0]!.id);
