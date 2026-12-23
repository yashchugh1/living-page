/** A pendulum with a real equation of motion. */
export const pendulum = () => ({
  title: "A swinging pendulum", subject: "Physics", summary: "Gravity pulls the bob back to the middle.", confidence: "high", unreadable: [],
  controls: [
    { id: "len", label: "Length", kind: "slider", min: 0.2, max: 2, step: 0.1, default: 1, unit: "m" },
    { id: "held", label: "Hold the bob", kind: "toggle", default: 0 },
  ],
  state: [{ id: "a", init: 0.1, rate: "held ? 0 : w" }, { id: "w", init: 0, rate: "held ? 0 : -9.81/len*sin(a)" }],
  values: [{ id: "period", expr: "2*pi*sqrt(len/9.81)", label: "Time for one swing", unit: "s", digits: 2 }],
  parts: [{ id: "bob", name: "Bob", explain: "The weight that swings.", outline: [[480, 380], [520, 380], [520, 420], [480, 420]], move: { rotate: "-a*180/pi", pivot: [500, 100] }, tap: "held" }],
  draw: [{ id: "rod", type: "line", points: [[500, 100], ["500+300*sin(a)", "100+300*cos(a)"]], color: "#222222", width: 3 }],
  erase: [], whatIf: [{ question: "What if it was longer?", set: { len: 2 }, answer: "It swings more slowly." }],
  checks: [{ claim: "A longer pendulum is slower", set: { len: 2 }, expect: "period > 2.8" }, { claim: "Holding it stops it", set: { held: 1 }, after: 1, expect: "abs(a-0.1) < 1e-6" }],
});
