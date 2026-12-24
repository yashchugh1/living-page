import { parseScene, type Scene } from "../engine/scene.ts";
import { parseSystem, type System } from "../system/system.ts";

/** Pages a person made, kept in this browser only. Storage can be full, blocked or tampered with. */
export interface Saved { id: string; scene: Scene; picture: string }
const KEY = "living-page:made", MOST = 4;

export function readSaved(): Saved[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.flatMap((x: Saved | null): Saved[] => {
      if (typeof x?.id !== "string" || typeof x.picture !== "string" || !x.picture.startsWith("data:image/") || !x.scene) return [];
      const { scene } = parseScene(x.scene, x.scene.height);
      return scene ? [{ id: x.id, scene, picture: x.picture }] : [];
    }) : [];
  } catch { return []; }
}
/** Both changes start from what is stored now, because another tab may have added pages since. */
export function addSaved(page: Saved): { list: Saved[]; dropped: number } {
  const all = [page, ...readSaved()];
  writeSaved(all);
  const list = readSaved();
  return { list, dropped: all.length - list.length };
}
export function dropSaved(id: string): Saved[] { writeSaved(readSaved().filter((s) => s.id !== id)); return readSaved(); }
function writeSaved(list: Saved[]): void {
  // Drops the oldest pages until the rest fit.
  for (let keep = list.slice(0, MOST); ; keep = keep.slice(0, -1)) {
    try { localStorage.setItem(KEY, JSON.stringify(keep)); return; } catch { if (!keep.length) return; }
  }
}

/** Systems a person made. They are small, so more of them fit. */
export interface SavedSystem { id: string; system: System; picture: string }
const SYSTEMS = "living-page:systems", MOST_SYSTEMS = 20;
export function readSystems(): SavedSystem[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(SYSTEMS) ?? "[]");
    return Array.isArray(v) ? v.flatMap((x: SavedSystem | null): SavedSystem[] => { if (typeof x?.id !== "string") return []; const { system } = parseSystem(x.system); return system ? [{ id: x.id, system, picture: typeof x.picture === "string" && x.picture.startsWith("data:image/") ? x.picture : "" }] : []; }) : [];
  } catch { return []; }
}
/** Returns false when this browser would not keep it. */
export function keepSystem(one: SavedSystem): boolean {
  for (let keep = [one, ...readSystems().filter((s) => s.id !== one.id)].slice(0, MOST_SYSTEMS); keep.length; keep = keep.slice(0, -1)) { try { localStorage.setItem(SYSTEMS, JSON.stringify(keep)); return true; } catch { /* make room and try again */ } }
  return false;
}
export function dropSystem(id: string): void { try { localStorage.setItem(SYSTEMS, JSON.stringify(readSystems().filter((s) => s.id !== id))); } catch { /* storage is blocked, so there was nothing to remove */ } }
