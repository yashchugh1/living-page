import type { Point } from "../../src/engine/geometry.ts";
import type { Places } from "../../scripts/diagram.ts";
import { at, r } from "./at.ts";

export default function clock(p: Places, outline: Record<string, Point[]>) {
  const P = at(p), A = [0, 1.2 + 1.7 * 1.5] as const, L = 8.4, z = 0.25, [ux, uy] = p.x!, vy = -p.y![1], G = [1.42, -0.86] as const, wx = G[0] + 0.36, wz = -0.66;
  const pin = (x: number, y: number, d: number) => P(x, y, d);
  return {
    title: "Pendulum clock", subject: "Physics",
    summary: "A falling weight tries to spin the gold wheel. The swinging pendulum lets it move by only half a tooth at a time, and that is the tick. Each tick gives the pendulum a tiny push, so it keeps going.",
    confidence: "high", unreadable: [], height: p.height,
    controls: [
      { id: "long", label: "Pendulum length", kind: "slider", min: 60, max: 100, step: 0.5, default: 99.5, unit: "cm" },
      { id: "mass", label: "Weight of the bob", kind: "slider", min: 0.5, max: 3, step: 0.1, default: 1.5, unit: "kg" },
      { id: "moon", label: "Where the clock is", kind: "toggle", min: 0, max: 1, step: 1, default: 0, on: "On the Moon", off: "On Earth" }],
    state: [{ id: "phase", init: 0.13, rate: "1/period" }],
    values: [
      { id: "period", expr: "2*pi*sqrt(long/100/(moon ? 1.62 : 9.81))" },
      { id: "tick", expr: "period/2", label: "Time between ticks", unit: "s", digits: 2 },
      { id: "error", expr: "(1/tick-1)*60", label: "Gains or loses each hour", unit: "min", digits: 1 },
      { id: "count", expr: "floor(2*phase)", label: "Ticks so far", digits: 0 },
      { id: "swing", expr: "4.6*sin(2*pi*phase)" }, { id: "s", expr: "sin(swing*pi/180)" }, { id: "c", expr: "cos(swing*pi/180)" },
      // Half a tooth is 6 degrees. The wheel jumps just after the pendulum passes the middle, then waits.
      { id: "steps", expr: "count+smoothstep(0.04,0.13,mod(2*phase,1))" }, { id: "wheelTurn", expr: "6*steps-3" }, { id: "size", expr: "(mass/1.5)^(1/3)" }, { id: "reach", expr: `${L}*long/100` }, { id: "fall", expr: "0.0072*steps" }],
    parts: [
      { id: "third", name: "Middle wheel", explain: "It passes the push on from the weight to the escape wheel, and turns eight times slower than it.", outline: outline.third, move: { rotate: "-6*steps*8/65", pivot: pin(-1.05, -0.38, -0.92) } },
      { id: "great", name: "Drum wheel", explain: "The cord is wound round its drum. The weight pulls the cord, and that drives the whole clock.", outline: outline.great, move: { rotate: "6*steps*8/40", pivot: pin(G[0], G[1], -0.92) } },
      { id: "cord", name: "Weight", explain: "Its slow fall is the clock's only energy. When it reaches the bottom, someone has to wind it up.", outline: outline.cord, move: { scaleY: "1+min(fall,2.6)", pivot: P(wx, G[1], wz) } },
      { id: "weight", name: "Weight", explain: "Its slow fall is the clock's only energy. When it reaches the bottom, someone has to wind it up.", outline: outline.weight, move: { dy: `${r(vy)}*min(fall,2.6)` } },
      { id: "wheel", name: "Escape wheel", explain: "It has 30 teeth. It moves on by half a tooth at every tick, so one full turn takes 60 ticks.", outline: outline.wheel, move: { rotate: "wheelTurn", pivot: pin(0, 1.2, -0.35) } },
      { id: "anchor", name: "Anchor", explain: "It rocks with the pendulum. Its two red tips catch the wheel in turn and let one tooth slip past.", outline: outline.anchor, move: { rotate: "-swing", pivot: pin(A[0], A[1], -0.3) } },
      { id: "rod", name: "Pendulum", explain: "Its time for one swing depends only on its length and on gravity. That is why it keeps such good time.", outline: outline.rod, move: { rotate: "-swing", pivot: pin(A[0], A[1], z) } },
      { id: "bob", name: "Pendulum bob", explain: "Drag it up to shorten the pendulum. A heavier bob does not change the time of a swing.", outline: outline.bob, drag: { control: "long", from: P(0, A[1] - L * 0.6, z), to: P(0, A[1] - L, z) }, move: { dx: `${r(ux)}*reach*s`, dy: `${r(uy)}*reach*s+${r(vy)}*(reach*c-${L})`, rotate: "-swing", scaleX: "size", scaleY: "size", pivot: P(0, A[1] - L, z) } }],
    draw: [
      { id: "tock", type: "glow", x: "s>0 ? " + P(-1.2, 2.4, -0.2)[0] + " : " + P(1.2, 2.4, -0.2)[0], y: P(0, 2.4, -0.2)[1], radius: 34, color: "#ffd45e", strength: "0.8*pulse(mod(2*phase,1),0.05,0.3)" },
      { id: "fast", type: "text", show: "error>0.5", x: 150, y: 420, text: "Runs fast", size: 28, color: "#c2410c" }, { id: "slow", type: "text", show: "error<-0.5", x: 150, y: 420, text: "Runs slow", size: 28, color: "#2456d6" }, { id: "right", type: "text", show: "abs(error)<=0.5", x: 150, y: 420, text: "Keeps time", size: 28, color: "#0c7a55" }],
    erase: [],
    whatIf: [
      { question: "What if the pendulum is shorter?", set: { long: 60, moon: 0 }, answer: "It swings faster, so the clock runs fast. The time goes with the square root of the length: four times shorter would be only twice as fast." },
      { question: "What if the bob is heavier?", set: { mass: 3, long: 99.5, moon: 0 }, answer: "Nothing changes. Gravity pulls harder on a heavy bob, but it is also harder to move, and the two cancel out." },
      { question: "What if the clock is on the Moon?", set: { moon: 1, long: 99.5 }, answer: "Gravity there is six times weaker, so each swing takes about two and a half times longer. The clock loses about 36 minutes every hour." }],
    checks: [
      { claim: "A pendulum of 99.5 cm ticks once a second", set: { long: 99.5 }, expect: "abs(tick-1)<0.005" },
      { claim: "A heavier bob does not change the tick", set: { mass: 3 }, expect: "abs(tick-1)<0.005" },
      { claim: "The wheel moves on by one tooth for each full swing", set: { long: 99.5 }, after: 10, expect: "abs(count-10)<1.1" },
      { claim: "On the Moon the clock runs about two and a half times slower", set: { moon: 1 }, expect: "tick>2.4 && tick<2.5" }],
  };
}
