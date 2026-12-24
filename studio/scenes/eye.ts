import type { Point } from "../../src/engine/geometry.ts";
import type { Places } from "../../scripts/diagram.ts";
import { at, r } from "./at.ts";

export default function eye(p: Places, outline: Record<string, Point[]>) {
  const P = at(p), far = -7.2, near = -3.6, tip = 1.33, foot = -1.92, wall = 5.1;
  const [ux, uy] = p.x!, [x0, y0] = P(0, 0), vy = -p.y![1], lensX = (p.lens![0] - x0) / ux;
  const X = (x: string) => `${x0}+${r(ux)}*(${x})`, Y = (x: string, y: string) => `${y0}+${r(uy)}*(${x})-${r(vy)}*(${y})`, pt = (x: string, y: string): [string, string] => [X(x), Y(x, y)];
  /** Light from one height on the candle, through one place in the lens, to where it lands. */
  const ray = (id: string, from: number, through: string, color: string) => {
    const land = `(${through}+(${-from}*grow-${through})*(${wall}-${r(lensX)})/(meet-${r(lensX)}))`;
    return { id, type: "line", points: [pt("cx", `${from}`), pt(`${r(lensX)}`, through), pt(`${wall}`, land)], color, width: 2.6, alpha: 0.85 };
  };
  return {
    title: "How the eye focuses", subject: "Biology",
    summary: "Light from the candle bends in the clear front of the eye and in the lens, and makes a small upside-down picture at the back. When something comes closer, the lens gets fatter to keep that picture sharp.",
    confidence: "high", unreadable: ["Distances inside and outside the eye are not drawn to the same scale"], height: p.height,
    controls: [
      { id: "distance", label: "Distance to the candle", kind: "slider", min: 20, max: 120, step: 1, default: 110, unit: "cm" },
      { id: "room", label: "Light in the room", kind: "slider", min: 0, max: 100, step: 1, default: 55, unit: "%" },
      { id: "soft", label: "Lens", kind: "toggle", min: 0, max: 1, step: 1, default: 1, on: "Flexible", off: "Stiff" }],
    state: [{ id: "bend", init: "soft*100/distance", rate: "(soft*100/distance-bend)*3.5" }, { id: "pupil", init: "7-4.7*(room/100)^0.6", rate: "(7-4.7*(room/100)^0.6-pupil)*3" }],
    values: [
      { id: "cx", expr: `${far}+(120-distance)/100*${r(near - far)}` }, { id: "grow", expr: `${r(wall - lensX)}/(${r(lensX)}-cx)` },
      { id: "power", expr: "58.8+bend", label: "Focusing power", unit: "dioptres", digits: 1 },
      { id: "wide", expr: "pupil", label: "Width of the pupil", unit: "mm", digits: 1 },
      { id: "miss", expr: "100/distance-bend" },
      { id: "sharp", expr: "100/(1+abs(miss)*pupil/6)", label: "Sharpness", unit: "%", digits: 0 },
      { id: "meet", expr: `${r(lensX)}+${r(wall - lensX)}*(1+3.2*miss/(58.8-miss))` }, { id: "edge", expr: "min(0.85,0.13*pupil)" }],
    parts: [
      { id: "retina", name: "Retina", explain: "The lining at the back of the eye. Its cells turn light into signals. The candle's picture lands here upside down.", outline: outline.retina },
      { id: "nerve", name: "Optic nerve", explain: "It carries the signals from the retina to the brain, which turns the picture the right way up.", outline: outline.nerve },
      { id: "muscle", name: "Eye muscle", explain: "Muscles like this one turn the eye to look around. They do not focus it.", outline: outline.muscle },
      { id: "cornea", name: "Cornea", explain: "The clear front of the eye. It does most of the bending of light, but it cannot change its shape.", outline: outline.cornea },
      { id: "ciliary", name: "Focusing muscle", explain: "A ring of muscle around the lens. When it tightens, the lens is free to bulge.", outline: outline.ciliary },
      { id: "image", name: "Picture on the retina", explain: "Small and upside down. It gets bigger as the candle comes closer.", outline: outline.image, move: { scaleX: `grow/0.6*(1+(100-sharp)/160)`, scaleY: "grow/0.6", opacity: "0.12+0.88*(sharp/100)^1.6", pivot: P(wall, 0, -0.1) } },
      { id: "lens", name: "Lens", explain: "It fine-tunes the focus: flat for far things, fat for near ones. Tap it to make it stiff, as it becomes with age.", outline: outline.lens, tap: "soft", move: { rotate: "10*round(clamp((bend-0.8)/4.2*7,0,7))", pivot: P(lensX, 0) } },
      { id: "iris", name: "Iris", explain: "The coloured ring. It opens in the dark and closes in bright light. The gap in the middle is the pupil.", outline: outline.iris, move: { rotate: "10*round(clamp((pupil-2.3)/4.7*7,0,7))", pivot: P(lensX - 0.72, 0) } },
      { id: "candle", name: "Candle", explain: "Drag it closer to the eye or further away.", outline: outline.candle, drag: { control: "distance", from: P(near, 0), to: P(far + 0, 0) }, move: { dx: `${r(ux)}*(cx-${far})`, dy: `${r(uy)}*(cx-${far})` } }],
    draw: [
      { id: "shine", type: "glow", under: true, x: X("cx"), y: Y("cx", "0.85"), radius: 74, color: "#ffc34d", strength: "0.75" },
      ...["edge", "0", "-edge"].map((h, i) => ray(`top${i}`, tip, h, "#ff9d1f")), ...["edge", "0", "-edge"].map((h, i) => ray(`low${i}`, foot + 0.3, h, "#3b6cf6")),
      { id: "haze", type: "glow", x: X(`${wall}`), y: Y(`${wall}`, "-0.4*grow"), radius: "30+(100-sharp)*0.6", color: "#ffb347", strength: "(100-sharp)/130" },
      { id: "clear", type: "text", show: "sharp>85", x: 820, y: 540, text: "In focus", size: 26, color: "#0c7a55" }, { id: "blurred", type: "text", show: "sharp<=85", x: 820, y: 540, text: "Blurred", size: 26, color: "#c2410c" }],
    erase: [],
    whatIf: [
      { question: "What if the candle comes close?", set: { distance: 22, soft: 1 }, answer: "The muscle tightens and the lens bulges. The rays bend more, so they still meet on the retina, and the picture is larger." },
      { question: "What if the lens has gone stiff?", set: { distance: 22, soft: 0 }, answer: "The rays would meet behind the retina, so the picture is blurred. This happens to most people with age, and reading glasses do the missing bending." },
      { question: "What if the room is dark?", set: { room: 3 }, answer: "The iris opens and the pupil grows from about 3 mm to about 7 mm, to let in more light." }],
    checks: [
      { claim: "A nearer candle needs more focusing power", set: { distance: 20 }, after: 3, expect: "power>63" },
      { claim: "A flexible lens keeps a near candle sharp", set: { distance: 20, soft: 1 }, after: 4, expect: "sharp>97" },
      { claim: "A stiff lens blurs a near candle", set: { distance: 20, soft: 0 }, after: 4, expect: "sharp<50 && meet>5.3" },
      { claim: "The pupil opens in the dark", set: { room: 0 }, after: 3, expect: "pupil>6.8" }],
  };
}
