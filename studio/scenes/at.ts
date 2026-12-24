import type { Point } from "../../src/engine/geometry.ts";
import type { Places } from "../../scripts/diagram.ts";

const r = (v: number) => Math.round(v * 100) / 100;
/** Where a point of the model falls in the picture. */
export const at = (p: Places) => (x: number, y: number, z = 0): Point => [0, 1].map((i) => r(p.zero![i]! + x * p.x![i]! + y * p.y![i]! + z * p.z![i]!)) as Point;
export { r };
