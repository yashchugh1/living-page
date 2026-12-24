import type { Point } from "../../src/engine/geometry.ts";
import type { Places } from "../../scripts/diagram.ts";
import { at, r } from "./at.ts";

export default function gearbox(p: Places, outline: Record<string, Point[]>) {
  const P = at(p), far = 2.7, [ux, uy] = p.x!, vy = -p.y![1], middle = P(0, 0, 0);
  // The ring's own shape: round the outside, then back round the inside.
  const around = (R: number, z: number, way: number) => Array.from({ length: 41 }, (_, i) => P(R * Math.cos((way * i * Math.PI) / 20 - 0.6), R * Math.sin((way * i * Math.PI) / 20 - 0.6), z)), hoop = [...around(4.55, 0.3, 1), ...around(3.95, 0.3, -1)];
  const planet = (i: number) => {
    const a = Math.PI / 2 + ((i - 1) / 3) * Math.PI * 2, X = `(cos(${a.toFixed(5)}-c)-${Math.cos(a).toFixed(5)})`, Y = `(sin(${a.toFixed(5)}-c)-${Math.sin(a).toFixed(5)})`;
    return { id: `planet${i}`, name: "Planet gears", explain: "Three gears that roll between the sun and the ring. They share the load, so the gearbox can be small and strong.", outline: outline[`planet${i}`], move: { dx: `${r(far * ux)}*${X}`, dy: `${r(far * uy)}*${X}-${r(far * vy)}*${Y}`, rotate: "2*carrierTurn-sunTurn", pivot: P(far * Math.cos(a), far * Math.sin(a), 0) } };
  };
  return {
    title: "Planetary gearbox", subject: "Engineering",
    summary: "The motor turns the gold sun gear in the middle. The planet gears roll around it and carry the blue arms with them, slower but with far more turning force. Automatic cars, drills and wind turbines use gears like these.",
    confidence: "high", unreadable: [], height: p.height,
    controls: [
      { id: "motor", label: "Motor speed", kind: "slider", min: 0, max: 60, step: 1, default: 20, unit: "turns/min" },
      { id: "held", label: "Part held still", kind: "toggle", min: 0, max: 1, step: 1, default: 1, on: "Outer ring", off: "Blue carrier" }],
    state: [{ id: "sunTurn", init: 0, rate: "motor*6" }, { id: "carrierTurn", init: 0, rate: "held ? motor*6/4 : 0" }],
    values: [
      { id: "c", expr: "carrierTurn*pi/180" }, { id: "ringTurn", expr: "carrierTurn-(sunTurn-carrierTurn)/3" },
      { id: "out", expr: "held ? motor/4 : motor/3", label: "Output speed", unit: "turns/min", digits: 1 },
      { id: "force", expr: "held ? 4 : 3", label: "Turning force", unit: "times", digits: 0 },
      { id: "laps", expr: "sunTurn/360", label: "Turns of the sun gear", digits: 1 }, { id: "outLaps", expr: "held ? carrierTurn/360 : abs(ringTurn)/360", label: "Turns of the output", digits: 1 }],
    parts: [
      { id: "ring", name: "Outer ring", explain: "It has 54 teeth on the inside. Hold it still and the blue carrier turns. Tap it to swap which part is held.", outline: hoop, tap: "held", move: { rotate: "ringTurn", pivot: middle } },
      { id: "carrier", name: "Carrier", explain: "The blue arms hold the planets. With the ring held, this is the output: slower and stronger.", outline: outline.carrier, move: { rotate: "carrierTurn", pivot: P(0, 0, -0.6) } },
      planet(1), planet(2), planet(3),
      { id: "sun", name: "Sun gear", explain: "The motor drives this 18-tooth gear. Follow the red dot to count its turns.", outline: outline.sun, move: { rotate: "sunTurn", pivot: P(0, 0, 0.02) } }],
    draw: [
      { id: "ringWord", type: "text", show: "held", x: 128, y: 742, text: "Ring held", size: 26, color: "#14212b" },
      { id: "armWord", type: "text", show: "1-held", x: 128, y: 742, text: "Carrier held", size: 26, color: "#14212b" }],
    erase: [],
    whatIf: [
      { question: "What if the carrier is held instead?", set: { held: 0 }, answer: "The planets spin in place and push the ring the other way. The output runs backwards, three times slower than the motor. This is how some gearboxes reverse." },
      { question: "What if the ring is held?", set: { held: 1 }, answer: "The planets have to roll along the ring and take the carrier with them. It turns once for every four turns of the motor, with four times the turning force." },
      { question: "What if the motor runs three times faster?", set: { motor: 60 }, answer: "Everything speeds up three times. The ratio stays the same, because it depends only on the number of teeth." }],
    checks: [
      { claim: "With the ring held, the carrier turns once for four turns of the sun", set: { motor: 60, held: 1 }, after: 4, expect: "abs(sunTurn-4*carrierTurn)<0.1" },
      { claim: "With the ring held, the ring does not move", set: { held: 1 }, after: 3, expect: "abs(ringTurn)<0.01" },
      { claim: "With the carrier held, the ring turns backwards at a third of the speed", set: { held: 0 }, after: 3, expect: "abs(ringTurn+sunTurn/3)<0.01 && ringTurn<0" }],
  };
}
