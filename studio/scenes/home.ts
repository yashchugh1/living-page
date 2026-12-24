import type { Point } from "../../src/engine/geometry.ts";
import type { Places } from "../../scripts/diagram.ts";
import { at, r } from "./at.ts";

export default function home(p: Places, outline: Record<string, Point[]>) {
  const P = at(p), q = (...names: string[]) => names.map((n) => p[n]!.map(r) as Point), flow = (id: string, path: Point[], color: string, speed: string, show?: string) => ({ id, type: "flow", path, color, speed, size: 4.2, spacing: 21, ...(show ? { show } : {}) });
  const branch = P(4, 0.14, -1.95), split = P(2.6, 0.14, -1.85), sun = p.sun!.map(r) as Point, low: Point = [r(sun[0] - 330), r(sun[1] + 34)];
  const fan = Array.from({ length: 28 }, (_, i) => P(1.42 + 0.38 * Math.cos((i / 28) * 6.2832), 0.64 + 0.38 * Math.sin((i / 28) * 6.2832), 3.36));
  return {
    title: "A home that makes its own power", subject: "Energy",
    summary: "Panels turn sunlight into electricity for the house, the car and the heat pump. What is left charges the battery, and only then goes to the grid. At night it all runs the other way. One second here is six minutes.",
    confidence: "high", unreadable: ["The power figures are typical for a small house, not measured ones"], height: p.height,
    controls: [
      { id: "sunshine", label: "Sunshine", kind: "slider", min: 0, max: 100, step: 1, default: 80, unit: "%" },
      { id: "car", label: "Car", kind: "toggle", min: 0, max: 1, step: 1, default: 0, on: "Charging", off: "Not charging" },
      { id: "heat", label: "Heat pump", kind: "toggle", min: 0, max: 1, step: 1, default: 1, on: "Running", off: "Off" }],
    state: [{ id: "charge", init: 60, rate: "store" }, { id: "blade", init: 0, rate: "spin" }, { id: "spin", init: "heat*260", rate: "(heat*260-spin)*1.6" }],
    values: [
      { id: "light", expr: "sunshine/100" }, { id: "dark", expr: "1-smoothstep(0.02,0.55,light)" },
      { id: "solar", expr: "6*light", label: "Power from the panels", unit: "kW", digits: 1 },
      { id: "use", expr: "0.8+2*heat+3.5*car", label: "Power being used", unit: "kW", digits: 1 },
      { id: "store", expr: "solar>use ? min(solar-use,3)*(1-smoothstep(98,100,charge)) : -min(use-solar,3)*smoothstep(0,2,charge)" },
      { id: "full", expr: "charge", label: "Battery", unit: "%", digits: 0 },
      { id: "grid", expr: "solar-use-store" }, { id: "sell", expr: "max(grid,0)", label: "Sold to the grid", unit: "kW", digits: 1 }, { id: "buy", expr: "max(-grid,0)", label: "Bought from the grid", unit: "kW", digits: 1 },
      { id: "hub", expr: "solar-store" }, { id: "rest", expr: "hub-0.8-2*heat" }],
    parts: [
      { id: "night", name: "House", explain: "Lights, fridge and cooker use about 0.8 kW together, day and night.", outline: [P(-6.4, 0.1, -5.4), P(3.2, 0.1, -5.4), P(3.2, 0.1, 2.2), P(-6.4, 0.1, 2.2)], move: { opacity: "dark" } },
      { id: "panels", name: "Solar panels", explain: "Eight panels. In full sun they give about 6 kW, enough for the house and the car together.", outline: outline.panels },
      { id: "battery", name: "Battery", explain: "It keeps what is left over in the day and gives it back at night. The green bar shows how full it is.", outline: outline.battery },
      { id: "level", name: "Battery", explain: "It keeps what is left over in the day and gives it back at night. The green bar shows how full it is.", outline: outline.level, move: { scaleY: "max(0.02,charge/100)", pivot: P(5.6, 0.47, -4.85) } },
      { id: "vehicle", name: "Electric car", explain: "Charging takes about 3.5 kW, more than everything else in the house. Tap it to plug it in.", outline: outline.car, tap: "car" },
      { id: "pump", name: "Heat pump", explain: "It moves heat from the air outside into the house, and uses about 2 kW. Tap it to switch it on or off.", outline: outline.pump, tap: "heat" },
      { id: "fan", name: "Heat pump", explain: "It moves heat from the air outside into the house, and uses about 2 kW. Tap it to switch it on or off.", outline: fan, tap: "heat", move: { rotate: "blade", pivot: P(1.42, 0.64, 3.36) }, tint: { color: "#1a2050", amount: "dark" } },
      { id: "pole", name: "Grid", explain: "The street's power line. The house sells what it cannot store and buys what it lacks.", outline: outline.pole },
      { id: "sun", name: "Sun", explain: "Drag it to change how much light reaches the panels.", outline: outline.sun, drag: { control: "sunshine", from: low, to: sun }, move: { dx: `${r(low[0] - sun[0])}*(1-light)`, dy: `${r(low[1] - sun[1])}*(1-light)`, opacity: "smoothstep(0,0.3,light)" } }],
    draw: [
      { id: "shine", type: "glow", under: true, x: `${sun[0]}-330*(1-light)`, y: `${sun[1]}+34*(1-light)`, radius: 120, color: "#ffd45e", strength: "light*0.8" },
      flow("fromSun", q("solar0", "solar1"), "#ffb020", "solar*12"), flow("inBattery", q("battery0", "battery1"), "#1fbf83", "store*12"),
      flow("main", [...q("hub0", "hub1"), branch], "#ffb020", "hub*12"), flow("indoors", [branch, split], "#ffb020", "(use-3.5*car)*12"), flow("toHouse", [split, p.house1!.map(r) as Point], "#ffb020", "0.8*16"), flow("toPump", [split, ...q("pump1", "pump2")], "#ffb020", "heat*2*12"),
      flow("outward", [branch, ...q("hub2")], "#ffb020", "rest*12"), flow("toCar", q("car0", "car1"), "#ffb020", "car*3.5*12"),
      flow("selling", q("grid0", "grid1", "grid2"), "#1fbf83", "grid*12", "grid>0.05"), flow("buying", q("grid0", "grid1", "grid2"), "#ff5d7a", "grid*12", "grid<-0.05"),
      { id: "sellWord", type: "text", show: "grid>0.05", x: 800, y: 700, text: "Selling {sell} kW", size: 26, color: "#0c8a5b" },
      { id: "buyWord", type: "text", show: "grid<-0.05", x: 800, y: 700, text: "Buying {buy} kW", size: 26, color: "#c92a4b" }],
    erase: [],
    whatIf: [
      { question: "What if it is night?", set: { sunshine: 0 }, answer: "The panels stop. The battery feeds the house until it is empty, and then the grid takes over." },
      { question: "What if the car charges at night?", set: { sunshine: 0, car: 1 }, answer: "The battery can give only 3 kW at once, so the rest is bought from the grid straight away. The battery is also empty sooner." },
      { question: "What if the sun is strong and little is used?", set: { sunshine: 100, car: 0, heat: 0 }, answer: "The battery fills as fast as it can, at 3 kW, and the rest is sold. Once it is full, everything left over is sold." }],
    checks: [
      { claim: "Power in always equals power out", set: { sunshine: 40, car: 1 }, after: 2, expect: "abs(solar+buy-use-store-sell)<0.001" },
      { claim: "At night with the car charging, the house buys power", set: { sunshine: 0, car: 1 }, after: 1, expect: "buy>1 && sell==0" },
      { claim: "A full battery sends all that is left to the grid", set: { sunshine: 100, car: 0, heat: 0 }, after: 20, expect: "charge>97 && sell>4" },
      { claim: "The battery never runs below empty", set: { sunshine: 0, car: 1, heat: 1 }, after: 20, expect: "charge>=0 && charge<3" }],
  };
}
