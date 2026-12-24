import { describe, expect, it } from "vitest";
import { workingSize } from "../src/app/size.ts";

describe("the size a picture is worked on at", () => {
  it("enlarges a small picture from the web, so that its labels and the grid can be read", () => {
    expect(workingSize(270, 148)).toEqual({ width: 1200, height: 658, small: true });
  });
  it("leaves a middling picture as it is", () => { expect(workingSize(1300, 900)).toEqual({ width: 1300, height: 900, small: false }); });
  it("shrinks a large photo", () => { expect(workingSize(4000, 3000)).toEqual({ width: 1400, height: 1050, small: false }); });
  it("enlarges a picture that is a little small without calling it small", () => { expect(workingSize(900, 600)).toEqual({ width: 1200, height: 800, small: false }); });
  it("keeps the shape of a tall picture", () => { expect(workingSize(148, 270)).toEqual({ width: 658, height: 1200, small: true }); });
  it("still refuses an icon, and says how small it is", () => { expect(() => workingSize(64, 64)).toThrow(/64 × 64/); expect(() => workingSize(270, 90)).toThrow(/90/); });
  it("refuses a long strip", () => { expect(() => workingSize(2000, 500)).toThrow(/long and thin/); });
});
