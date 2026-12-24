import type { Point } from "../../src/engine/geometry.ts";
import type { Places } from "../../scripts/diagram.ts";
import { at, r } from "./at.ts";

export default function engine(p: Places, outline: Record<string, Point[]>) {
  const P = at(p), R = 1.05, L = 3.35, first = 415, a0 = (55 * Math.PI) / 180, wrist0 = R * Math.cos(a0) + Math.sqrt(L * L - (R * Math.sin(a0)) ** 2);
  const [ux, uy] = p.x!, vy = -p.y![1], lift = 0.27 * vy;
  const shaft = P(0, -3.1, 0.18), wrist = P(0, -3.1 + wrist0, 0.78), top = P(0, 2.5, -0.35)[1], crown = P(0, -3.1 + wrist0 + 0.98, -0.35)[1];
  // The rod runs from the piston's pin to the crank's; both are followed in the picture itself.
  const across = `${r(ux)}*px`, down = `(${r(uy)}*px+${r(vy)}*(wy-py))`, len0 = Math.hypot(ux * R * Math.sin(a0), uy * R * Math.sin(a0) + vy * (wrist0 - R * Math.cos(a0))), lean0 = Math.atan2(ux * R * Math.sin(a0), uy * R * Math.sin(a0) + vy * (wrist0 - R * Math.cos(a0)));
  const valve = (end: "In" | "Ex", name: string, x: number, open: string, words: string) => [
    { id: `spring${end}`, name: "Valve springs", explain: "They pull the valves shut again as soon as the cams let go.", outline: outline[`spring${end}`], move: { scaleY: `1-${open}*0.31`, pivot: P(x, 4.42, 0.05) } },
    { id: `valve${end}`, name, explain: words, outline: outline[`valve${end}`], move: { dy: `${r(lift)}*${open}` } }];
  return {
    title: "Four-stroke engine", subject: "Engineering",
    summary: "Fuel burns above the piston and pushes it down. The rod and crank turn that push into rotation. Each cycle has four strokes and takes two turns of the crank. It is shown far slower than a real engine.",
    confidence: "high", unreadable: [], height: p.height,
    controls: [
      { id: "rpm", label: "Engine speed (slowed down)", kind: "slider", min: 5, max: 60, step: 1, default: 20, unit: "turns/min" },
      { id: "spark", label: "Spark", kind: "toggle", min: 0, max: 1, step: 1, default: 1, on: "Firing", off: "Failed" }],
    state: [{ id: "speed", init: "rpm", rate: "((spark ? rpm : 0)-speed)*(spark ? 2 : 0.55)" }, { id: "turned", init: first, rate: "speed*6" }],
    values: [
      { id: "cycle", expr: "mod(turned,720)", label: "Crank angle in the cycle", unit: "°", digits: 0 },
      { id: "th", expr: "cycle*pi/180" },
      { id: "px", expr: `${R}*sin(th)` }, { id: "py", expr: `${R}*cos(th)` }, { id: "wy", expr: `py+sqrt(${L * L}-px*px)` },
      { id: "fall", expr: `${r(vy)}*(${wrist0.toFixed(4)}-wy)` },
      { id: "space", expr: `(${R + L}-wy)/${2 * R}*89+11`, label: "Space above the piston", unit: "%", digits: 0 },
      { id: "now", expr: "speed", label: "Speed now", unit: "turns/min", digits: 0 },
      { id: "power", expr: "spark*pulse(cycle/720,0.5,0.75)*100", label: "Push on the piston", unit: "%", digits: 0 },
      { id: "inlet", expr: "pulse(cycle/720,0,0.25)" }, { id: "outlet", expr: "pulse(cycle/720,0.75,1)" },
      { id: "stroke", expr: "floor(cycle/180)+1" }, { id: "lean", expr: `atan2(${across},${down})*180/pi` }, { id: "reach", expr: `hypot(${across},${down})/${r(len0)}` },
      { id: "gas", expr: `(${top}+${crown}+fall)/2+8` }],
    parts: [
      { id: "jacket", name: "Cooling water", explain: "Water around the cylinder carries heat away so that the metal does not get too hot.", outline: outline.jacket },
      { id: "cylinder", name: "Cylinder", explain: "The smooth tube that the piston slides in. The front half is cut away here.", outline: outline.cylinder },
      { id: "oil", name: "Oil", explain: "Oil keeps the moving metal from rubbing dry. In a real engine a pump sends it everywhere.", outline: outline.oil },
      { id: "plug", name: "Spark plug", explain: "It makes the spark that lights the fuel, once in every two turns. Tap it to make it fail.", outline: outline.plug, tap: "spark" },
      ...valve("In", "Inlet valve", -0.82, "inlet", "It opens on the first stroke to let air and fuel in."), ...valve("Ex", "Exhaust valve", 0.82, "outlet", "It opens on the last stroke to let the burnt gas out."),
      { id: "camIn", name: "Camshafts", explain: "Their egg shape pushes each valve open at the right moment. They turn at half the speed of the crank.", outline: outline.camIn, move: { rotate: "(cycle-90)/2+180", pivot: P(-0.82, 5.96, 0.05) } },
      { id: "camEx", name: "Camshafts", explain: "Their egg shape pushes each valve open at the right moment. They turn at half the speed of the crank.", outline: outline.camEx, move: { rotate: "(cycle-630)/2+180", pivot: P(0.82, 5.96, 0.05) } },
      { id: "piston", name: "Piston", explain: "The burning gas pushes it down. On the other strokes it draws gas in, squeezes it and pushes it out.", outline: outline.piston, move: { dy: "fall" } },
      { id: "crank", name: "Crankshaft", explain: "It turns the up-and-down motion into rotation. The heavy side balances the piston and rod.", outline: outline.crank, move: { rotate: "cycle", pivot: shaft } },
      { id: "rod", name: "Connecting rod", explain: "It links the piston to the crank, and swings as the crank goes round.", outline: outline.rod, move: { dy: "fall", rotate: `${r((lean0 * 180) / Math.PI)}-lean`, scaleX: "reach", scaleY: "reach", pivot: wrist } }],
    draw: [
      { id: "fresh", type: "glow", under: true, x: 500, y: "gas", radius: 92, color: "#2f9bff", strength: "stroke==1 ? 0.55*smoothstep(0,120,cycle) : stroke==2 ? 0.55+0.35*smoothstep(180,350,cycle) : 0" },
      { id: "fire", type: "glow", under: true, x: 500, y: "gas", radius: "80+space*0.6", color: "#ff7a1a", strength: "spark && stroke==3 ? 1-smoothstep(400,540,cycle)*0.75 : 0" },
      { id: "flash", type: "glow", x: P(0, 2.32, 0.05)[0], y: P(0, 2.32, 0.05)[1], radius: 46, color: "#fff2b0", strength: "spark*pulse(cycle/720,0.485,0.54)" },
      { id: "burnt", type: "glow", under: true, x: 500, y: "gas", radius: 88, color: "#ff8f6b", strength: "spark && stroke==4 ? 0.3*(1-smoothstep(560,715,cycle)) : 0" },
      { id: "airIn", type: "flow", under: true, path: [P(-2.55, 3.66, 0.1), P(-1.6, 3.6, 0.1), P(-1.12, 3.25, 0.1), P(-0.95, 2.75, 0.1), P(-1.15, 2.25, 0.1)], color: "#2f8bff", speed: "inlet*speed*4", size: 4, spacing: 17, curve: true },
      { id: "gasOut", type: "flow", under: true, path: [P(1.15, 2.25, 0.1), P(0.95, 2.75, 0.1), P(1.12, 3.25, 0.1), P(1.6, 3.6, 0.1), P(2.55, 3.66, 0.1)], color: "#ff7a45", speed: "outlet*speed*4", size: 4, spacing: 17, curve: true },
      ...["1  Intake", "2  Squeeze", "3  Power", "4  Exhaust"].map((text, i) => ({ id: `stroke${i + 1}`, type: "text", show: `stroke==${i + 1}`, x: 160, y: 400, text, size: 34, color: ["#2563eb", "#14212b", "#d9480f", "#a2543a"][i] }))],
    erase: [],
    whatIf: [
      { question: "What if the spark plug fails?", set: { spark: 0 }, answer: "Nothing lights the fuel, so there is no push on the third stroke. The engine only coasts, and it slows to a stop." },
      { question: "What if it runs faster?", set: { spark: 1, rpm: 55 }, answer: "Every stroke is shorter, but the order never changes. Valves, spark and piston stay in step because the crank drives the cams." },
      { question: "What if it runs slowly?", set: { spark: 1, rpm: 6 }, answer: "You can follow one stroke at a time: gas in, squeeze, push, gas out. Only the third one drives the crank." }],
    checks: [
      { claim: "At 20 turns a minute, a full cycle of two turns takes six seconds", set: { rpm: 20 }, after: 6, expect: `abs(cycle-${first})<2` },
      { claim: "The two valves are never open together", set: { rpm: 60 }, after: 1.3, expect: "min(inlet,outlet)<0.01" },
      { claim: "The rod keeps its length", set: {}, after: 2, expect: `abs(hypot(px,wy-py)-${L})<0.01` },
      { claim: "Without a spark the engine slows down", set: { spark: 0 }, after: 4, expect: "speed<rpm*0.2" },
      { claim: "The spark comes when the gas is squeezed smallest", set: { rpm: 20 }, after: 5.54, expect: "space<12 && stroke==3" }],
  };
}
