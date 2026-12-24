import type { Scene } from "../src/engine/scene.ts";
import { el } from "../src/app/dom.ts";
import results from "../eval/results.json";
import again from "../eval/results-again.json";
import type { LayerInfo } from "../src/engine/render.ts";
import type { LayerFiles } from "../src/app/photo.ts";
import engine from "./engine.json"; import enginePhoto from "./engine.jpg?inline"; import engineInfo from "./engine.layers.json"; import engineBack from "./engine.back.webp?inline"; import engineParts from "./engine.parts.webp?inline";
import home from "./home.json"; import homePhoto from "./home.jpg?inline"; import homeInfo from "./home.layers.json"; import homeBack from "./home.back.webp?inline"; import homeParts from "./home.parts.webp?inline";
import gearbox from "./gearbox.json"; import gearboxPhoto from "./gearbox.jpg?inline"; import gearboxInfo from "./gearbox.layers.json"; import gearboxBack from "./gearbox.back.webp?inline"; import gearboxParts from "./gearbox.parts.webp?inline";
import eye from "./eye.json"; import eyePhoto from "./eye.jpg?inline"; import eyeInfo from "./eye.layers.json"; import eyeBack from "./eye.back.webp?inline"; import eyeParts from "./eye.parts.webp?inline";
import dam from "./dam.json"; import damPhoto from "./dam.jpg?inline"; import damInfo from "./dam.layers.json"; import damBack from "./dam.back.webp?inline"; import damParts from "./dam.parts.webp?inline";
import clock from "./clock.json"; import clockPhoto from "./clock.jpg?inline"; import clockInfo from "./clock.layers.json"; import clockBack from "./clock.back.webp?inline"; import clockParts from "./clock.parts.webp?inline";

export interface GalleryItem { id: string; scene: Scene; picture: string; layers: LayerFiles }
const item = (id: string, scene: unknown, picture: string, info: unknown, back: string, sheet: string): GalleryItem => ({ id, scene: scene as Scene, picture, layers: { info: info as LayerInfo, back, sheet } });

/**
 * Ready-made pages. The first one opens with the app.
 * They come from our own 3D models (studio/models), so every moving part has its own picture. A person's photo has no such
 * layers: there, the parts are lifted out of the photo itself.
 */
export const gallery: GalleryItem[] = [
  item("engine", engine, enginePhoto, engineInfo, engineBack, engineParts),
  item("home", home, homePhoto, homeInfo, homeBack, homeParts),
  item("gearbox", gearbox, gearboxPhoto, gearboxInfo, gearboxBack, gearboxParts),
  item("eye", eye, eyePhoto, eyeInfo, eyeBack, eyeParts),
  item("dam", dam, damPhoto, damInfo, damBack, damParts),
  item("clock", clock, clockPhoto, clockInfo, clockBack, clockParts),
];

/** The evaluation in short, counted from the recorded verdicts on first tries. */
export function score(): HTMLElement {
  const count = (v: string) => results.filter((r) => r.verdict === v).length, right = count("right"), flawed = count("flawed"), wrong = count("wrong") + count("none"), faults = results.filter((r) => r.verdict !== "right");
  const bar = (n: number, kind = "") => (n ? el("i", { class: kind, style: `flex:${n}` }) : null);
  return el("div", { class: "results" },
    el("div", { class: "card wide" }, el("h2", {}, `${right} of ${results.length} pictures had no fault on the first try`), el("div", { class: "split", "aria-hidden": "true" }, bar(right), bar(flawed), bar(wrong, "bad")),
      el("p", { class: "key" }, el("span", {}, `${right} with no fault`), el("span", {}, `${flawed} right, but something visibly off`), wrong ? el("span", {}, `${wrong} failed or taught something false`) : null),
      el("p", {}, wrong ? "" : "None of them taught something false. A separate Claude marked them against rules written beforehand."),
      el("details", {}, el("summary", {}, "See the faults"), el("ul", {}, ...faults.map((r) => el("li", {}, `${r.name}: ${r.note}`))))),
    el("div", { class: "card" }, el("b", { class: "big" }, `${again.filter((r) => r.verdict === "right").length} of ${again.length}`), el("p", {}, "of the faulty ones came out right on a second go, after the instructions to Claude were improved.")),
    el("div", { class: "card" }, el("h2", {}, "What is tested before you see a page"), el("p", {}, "Claude writes down how the thing works as formulas. The page runs the claims Claude made, pushes every control to its limits and looks for parts that fly off or do nothing. If that still fails, you get a plain message and no animation.")),
    el("div", { class: "card" }, el("h2", {}, "What this does not prove"), el("p", {}, "Those test pictures were simple drawings made for the test. The six in Explore are not part of these numbers: they come from 3D models, with every part pictured on its own. Real photos may do worse.")),
    el("div", { class: "card" }, el("h2", {}, "How far to trust it"), el("p", {}, "Treat it as a study aid. Claude can read a drawing wrongly and still make it look convincing, so check anything that matters.")));
}
