const LONGEST = 1400, SHORTEST_LONG_SIDE = 1200, LEAST = 100, SOFT = 500;

/**
 * The size a picture is worked on at. A small one is enlarged: the parts are cut out pixel by pixel, and the
 * grid Claude reads positions from is unreadable on a thumbnail. `small` means it will look soft on the page.
 */
export function workingSize(w: number, h: number): { width: number; height: number; small: boolean } {
  const long = Math.max(w, h), short = Math.min(w, h);
  if (short < LEAST) throw new Error(`That picture is only ${w} × ${h} pixels, too small to read. Open the full-size version and use that one.`);
  if (long / short > 3) throw new Error("That picture is very long and thin. Crop it to just the diagram and try again.");
  const k = long > LONGEST ? LONGEST / long : long < SHORTEST_LONG_SIDE ? SHORTEST_LONG_SIDE / long : 1;
  return { width: Math.round(w * k), height: Math.round(h * k), small: long < SOFT };
}
