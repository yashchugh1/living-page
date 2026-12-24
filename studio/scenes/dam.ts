import type { Point } from "../../src/engine/geometry.ts";
import type { Places } from "../../scripts/diagram.ts";
import { at, r } from "./at.ts";

export default function dam(p: Places, outline: Record<string, Point[]>) {
  const P = at(p), vy = -p.y![1], f = 0.05, rise = 1.4 * vy, gate = P(-3.82, -2.15, 0.1);
  const flow = (id: string, path: Point[], color: string, speed: string, size = 4.4, spacing = 19) => ({ id, type: "flow", path, color, speed, size, spacing, curve: true });
  return {
    title: "Hydroelectric dam", subject: "Energy",
    summary: "Deep water pushes hard. When the gate opens, water rushes down the tunnel, spins the turbine and leaves by the river. The turbine turns the generator above it, and the generator makes electricity.",
    confidence: "high", unreadable: ["The sizes are typical for a medium dam, not measured from a real one"], height: p.height,
    controls: [
      { id: "gate", label: "Gate opening", kind: "slider", min: 0, max: 100, step: 1, default: 60, unit: "%" },
      { id: "head", label: "Water height above the turbine", kind: "slider", min: 30, max: 60, step: 1, default: 54, unit: "m" }],
    state: [{ id: "level", init: "head", rate: "(head-level)*2" }, { id: "flow", init: "gate*sqrt(level/50)", rate: "(gate*sqrt(level/50)-flow)*1.4" }, { id: "turn", init: 0, rate: "flow*2.6" }],
    values: [
      { id: "water", expr: "flow", label: "Water through the turbine", unit: "m³/s", digits: 0 },
      { id: "power", expr: "9.81*flow*level*0.9/1000", label: "Electric power", unit: "MW", digits: 1 },
      { id: "homes", expr: "round(power*10)*100", label: "Homes supplied", digits: 0 },
      { id: "push", expr: "9.81*level/100", label: "Water pressure at the turbine", unit: "bar", digits: 1 }],
    parts: [
      { id: "lake", name: "Reservoir", explain: "The dam holds the river back and makes a deep lake. The deeper the water, the harder it pushes at the bottom.", outline: outline.lake, move: { rotate: "10*round(clamp((level-30)/30*7,0,7))", pivot: P(-6, 0) } },
      { id: "wall", name: "Dam wall", explain: "Concrete, much thicker at the bottom, where the water pushes hardest.", outline: outline.wall },
      { id: "casing", name: "Turbine", explain: "Rushing water pushes its curved blades round, like wind on a windmill.", outline: outline.casing },
      { id: "runner", name: "Turbine", explain: "Rushing water pushes its curved blades round, like wind on a windmill.", outline: outline.runner, move: { rotate: "turn", pivot: P(3.55, -2.75, -0.45) } },
      { id: "generator", name: "Generator", explain: "The turbine's shaft spins magnets past coils of copper wire. That is what makes the electricity.", outline: outline.generator },
      { id: "coils", name: "Generator", explain: "The turbine's shaft spins magnets past coils of copper wire. That is what makes the electricity.", outline: outline.coils, move: { rotate: "3*floor(mod(turn,15)/3)", pivot: P(3.55, -0.42, -1.15) } },
      { id: "panel", name: "Control panel", explain: "It matches the electricity to the grid before it goes out on the wires.", outline: outline.panel },
      { id: "pylons", name: "Power lines", explain: "They carry the electricity to towns. One home uses about 1 kW on average, day and night.", outline: outline.pylons },
      { id: "gateway", name: "Gate", explain: "A steel plate that slides up to let water into the tunnel. Drag it up or down.", outline: outline.gateway, drag: { control: "gate", from: gate, to: [gate[0], r(gate[1] - rise)] }, move: { dy: `${r(-rise)}*gate/100` } },
      { id: "hoist", name: "Gate motor", explain: "It lifts the heavy gate on a long steel rod.", outline: outline.hoist }],
    draw: [
      flow("inlet", [P(-7.2, -1.4, f), P(-5.6, -2.0, f), P(-4.2, -2.2, f)], "#ffffff", "flow*1.5"),
      flow("tunnel", [P(-3.4, -2.16, f), P(-1.5, -2.32, f), P(0.25, -2.92, f), P(2.2, -3.4, f)], "#ffffff", "flow*2.2"),
      flow("river", [P(4.7, -3.48, f), P(6.2, -3.36, f), P(7.6, -3.12, f), P(9.4, -3.1, f)], "#ffffff", "flow*1.8"),
      { id: "hum", type: "glow", x: P(3.55, -0.4, 0)[0], y: P(3.55, -0.4, 0)[1], radius: 78, color: "#ffd23f", strength: "min(0.6,power/75)" },
      flow("toGrid", [P(4.6, -0.2, -0.6), P(5.3, 0.02, -0.7), P(5.5, 0.8, -1), P(6, 1.7, -2), P(6.51, 1.86, -2.75)], "#ffb020", "power*2.4", 3.8, 15),
      flow("wire", [P(6.51, 1.86, -2.75), P(7.4, 1.5, -2.75), P(8.31, 1.46, -2.75), P(9.69, 1.46, -2.75)], "#ffb020", "power*2.4", 3.8, 15)],
    erase: [],
    whatIf: [
      { question: "What if the gate is fully open?", set: { gate: 100 }, answer: "More water rushes through, the turbine spins faster and more power is made. The lake would also empty sooner, so operators open it only when power is needed." },
      { question: "What if the gate is shut?", set: { gate: 0 }, answer: "No water moves, so the turbine stops and no power is made. The lake keeps its energy for later, like a huge battery." },
      { question: "What if the lake is low, after a dry year?", set: { gate: 60, head: 30 }, answer: "Less water comes through the same gate, and each litre pushes less hard. Power falls faster than the water level does." }],
    checks: [
      { claim: "With the gate shut there is no power", set: { gate: 0 }, after: 8, expect: "power<0.05" },
      { claim: "Opening the gate makes more power", set: { gate: 100 }, after: 6, expect: "power>45" },
      { claim: "A full gate at 50 m lets 100 cubic metres through each second", set: { gate: 100, head: 50 }, after: 8, expect: "abs(flow-100)<0.5" },
      { claim: "A lower lake gives less power for the same gate", set: { gate: 60, head: 30 }, after: 8, expect: "power<14" }],
  };
}
