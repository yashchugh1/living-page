const PATHS = {
  live: "M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M10 9l5 3-5 3z",
  explore: "M5 4h5v6H5zM14 4h5v4h-5zM5 14h5v6H5zM14 12h5v8h-5z",
  mine: "M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z",
  tests: "M12 3l7 3v5c0 4.600-3 8-7 10-4-2-7-5.400-7-10V6zM9 12l2.200 2.200L15.300 10",
  camera: "M4 8.500A1.500 1.500 0 0 1 5.500 7H8l1.500-2.500h5L16 7h2.500A1.500 1.500 0 0 1 20 8.500v9a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 17.500zM12 16a3.300 3.300 0 1 0 0-6.600 3.300 3.300 0 0 0 0 6.600z",
  photo: "M4 6.500A1.500 1.500 0 0 1 5.500 5h13A1.500 1.500 0 0 1 20 6.500v11a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 17.500zM4 16l4.500-4.500 4 4 2.500-2.500 5 5M15.500 9.500h.01",
  save: "M12 4v11M7.500 10.500L12 15l4.500-4.500M5 19h14",
  play: "M8 5.500v13l10.500-6.500z", pause: "M8.500 5.500v13M15.500 5.500v13",
  again: "M5 12a7 7 0 1 0 2.300-5.200M5 4v4h4",
  drag: "M12 4v16M4 12h16M9.500 6.500L12 4l2.500 2.500M9.500 17.500L12 20l2.500-2.500M6.500 9.500L4 12l2.500 2.500M17.500 9.500L20 12l-2.500 2.500",
  tap: "M12 4v7M7.300 7a7 7 0 1 0 9.400 0", info: "M12 11v6M12 7.500h.01", close: "M7 7l10 10M17 7L7 17",
  send: "M12 19V6M6.500 11.500L12 6l5.500 5.500", turn: "M19 12a7 7 0 1 1-2.300-5.200M19 4v4h-4",
  back: "M14.500 6l-6 6 6 6", next: "M9.500 6l6 6-6 6", create: "M12 5v14M5 12h14", cube: "M12 3.500l7.500 4.250v8.500L12 20.500l-7.500-4.250v-8.500zM4.500 7.750L12 12l7.500-4.250M12 12v8.500",
} as const;
export type Icon = keyof typeof PATHS;
export function icon(name: Icon): SVGSVGElement {
  const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.setAttribute("class", "icon"); p.setAttribute("d", PATHS[name]); s.append(p);
  return s;
}
