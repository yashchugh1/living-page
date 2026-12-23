/** Finds the one JSON object in a reply that may have a code fence or a sentence around it. */
export function readJson(reply: string): Record<string, unknown> | null {
  const from = reply.indexOf("{"), to = reply.lastIndexOf("}");
  for (const candidate of [reply, from >= 0 && to > from ? reply.slice(from, to + 1) : ""]) {
    try {
      const v: unknown = JSON.parse(candidate);
      if (typeof v === "object" && v !== null && !Array.isArray(v)) return v as Record<string, unknown>;
    } catch { /* try the next reading */ }
  }
  return null;
}

type Item = Record<string, unknown>;
const isItem = (x: unknown): x is Item => typeof x === "object" && x !== null && !Array.isArray(x);

/** Applies a reply in the patch format to a scene, without changing the original. */
export function applyPatch(scene: Item, patch: Item): Item {
  const out: Item = structuredClone(scene), set = isItem(patch.set) ? patch.set : {}, remove = isItem(patch.remove) ? patch.remove : {};
  for (const key of ["title", "subject", "summary", "confidence", "unreadable", "whatIf", "checks"]) if (key in set) out[key] = set[key];
  for (const key of ["controls", "state", "values", "parts", "draw", "erase"]) {
    const gone = Array.isArray(remove[key]) ? (remove[key] as unknown[]) : [];
    const items = (Array.isArray(out[key]) ? (out[key] as unknown[]) : []).filter((x) => isItem(x) && !gone.includes(x.id)) as Item[];
    for (const change of Array.isArray(set[key]) ? (set[key] as unknown[]) : []) {
      if (!isItem(change)) continue;
      const i = items.findIndex((x) => x.id === change.id);
      if (i < 0) items.push(change); else items[i] = Object.fromEntries(Object.entries({ ...items[i], ...change }).filter(([, v]) => v !== null));
    }
    out[key] = items;
  }
  return out;
}
