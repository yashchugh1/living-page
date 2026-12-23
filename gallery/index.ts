import type { Scene } from "../src/engine/scene.ts";
import { el } from "../src/app/dom.ts";
import results from "../eval/results.json";
import again from "../eval/results-again.json";
import engine from "./engine.json"; import enginePhoto from "./engine.jpg?inline";
import heart from "./heart.json"; import heartPhoto from "./heart.jpg?inline";
import pulley from "./pulley.json"; import pulleyPhoto from "./pulley.jpg?inline";
import lens from "./lens.json"; import lensPhoto from "./lens.jpg?inline";
import circuit from "./circuit.json"; import circuitPhoto from "./circuit.jpg?inline";
import hydraulic from "./hydraulic.json"; import hydraulicPhoto from "./hydraulic.jpg?inline";
import water from "./water.json"; import waterPhoto from "./water.jpg?inline";
import moon from "./moon.json"; import moonPhoto from "./moon.jpg?inline";
import refraction from "./refraction.json"; import refractionPhoto from "./refraction.jpg?inline";
import seesaw from "./seesaw.json"; import seesawPhoto from "./seesaw.jpg?inline";

export interface GalleryItem { id: string; scene: Scene; picture: string }
const item = (id: string, scene: unknown, picture: string): GalleryItem => ({ id, scene: scene as Scene, picture });

/**
 * Ready-made pages, as Claude made them. The first one opens with the app.
 * engine, heart, circuit, hydraulic and water come from the second go (eval/runs-again), the others from the first (eval/runs).
 * One sentence was corrected by hand: the engine's answer about a failed spark plug described strokes that the page does not reach.
 */
export const gallery: GalleryItem[] = [
  item("engine", engine, enginePhoto),
  item("heart", heart, heartPhoto),
  item("pulley", pulley, pulleyPhoto),
  item("lens", lens, lensPhoto),
  item("circuit", circuit, circuitPhoto),
  item("hydraulic", hydraulic, hydraulicPhoto),
  item("water", water, waterPhoto),
  item("moon", moon, moonPhoto),
  item("refraction", refraction, refractionPhoto),
  item("seesaw", seesaw, seesawPhoto),
];

/** The evaluation in short, counted from the recorded verdicts on first tries. */
export function score(): HTMLElement {
  const count = (v: string) => results.filter((r) => r.verdict === v).length, faults = results.filter((r) => r.verdict !== "right"), wrong = count("wrong") + count("none");
  return el("div", { class: "score" },
    el("b", {}, `${count("right")} of ${results.length}`),
    el("p", {}, `test pictures came out with no fault at all on the first try. ${count("flawed")} more taught the right thing but had something visibly off. ${wrong ? `${wrong} failed or taught something false.` : "None taught something false."}`),
    el("p", {}, `After the instructions were improved, ${again.length} of the pictures with faults were tried again: ${again.filter((r) => r.verdict === "right").length} came out right. Some examples here are from that second go.`),
    el("p", {}, "A separate Claude marked them against rules written beforehand. The pictures were drawn for this test, so real photos may do worse."),
    el("details", {}, el("summary", {}, "See the faults"), el("ul", {}, ...faults.map((r) => el("li", {}, `${r.name}: ${r.note}`)))));
}
