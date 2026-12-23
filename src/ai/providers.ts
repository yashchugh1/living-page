import type { Ask } from "./pipeline.ts";

/** Why Claude could not answer, in terms a person can act on. */
export class AskFailed extends Error {
  readonly kind: "off" | "busy" | "limit" | "declined" | "cancelled" | "failed";
  constructor(kind: AskFailed["kind"], message: string) { super(message); this.kind = kind; }
}
export interface Provider { kind: "claude" | "server"; ask: Ask<Blob> }

interface Sample {
  (input: string, options: object): Promise<{ text: string; truncated: boolean; modelApplied?: string }>;
  limits(): Promise<{ images?: { maxCount: number } }>;
}
declare global { interface Window { claude?: { use(name: string): Promise<unknown> } } }

const MODEL = "claude-opus-5-6";

/** On claude.ai the page asks Claude through the visitor's own account. */
async function insideClaude(): Promise<Provider | null> {
  const sample = (await window.claude?.use("sample").catch(() => null)) as Sample | null | undefined;
  if (!sample) return null;
  const limits = await sample.limits().catch(() => null);
  if ((limits?.images?.maxCount ?? 0) < 3) return null;
  return {
    kind: "claude",
    ask: async (prompt, images, signal) => {
      try {
        // Medium effort: an answer here is cut off after about five minutes.
        const r = await sample(prompt, { model: MODEL, modelTier: "complex", effort: "medium", cache: false, signal, ...(images.length ? { images } : {}) });
        return { text: r.text, model: r.modelApplied };
      } catch (e) {
        const code = (e as { code?: string }).code ?? "", limit = (e as { reason?: string }).reason === "usage_limit";
        if (code === "cancelled") throw new AskFailed("cancelled", "Stopped.");
        if (limit) throw new AskFailed("limit", "You have reached your Claude usage limit. Try again when it resets.");
        if (code === "rate_limited") throw new AskFailed("busy", "Too many requests just now. Wait a minute, then try again.");
        if (code === "refused") throw new AskFailed("declined", "Claude declined this picture. Try a different one.");
        if (code === "session_expired") throw new AskFailed("off", "Sign in to Claude again, then try once more.");
        if (["not_granted", "sampling_disabled", "not_declared", "capability_disabled", "capability_removed", "images_unavailable"].includes(code)) throw new AskFailed("off", "This page is not allowed to use Claude in your account. The ready-made pages still work.");
        throw new AskFailed("failed", "Claude did not answer. Check your connection and try again.");
      }
    },
  };
}

const base64 = async (blob: Blob): Promise<string> => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

/** When self-hosted, a small server holds the API key. */
async function ownServer(): Promise<Provider | null> {
  const ready = await fetch("api/ready").then((r) => (r.ok ? r.json() : null)).catch(() => null) as { ready?: boolean } | null;
  if (!ready?.ready) return null;
  return {
    kind: "server",
    ask: async (prompt, images, signal) => {
      let r: Response;
      try {
        const body = JSON.stringify({ prompt, images: await Promise.all(images.map(async (b) => ({ type: b.type, data: await base64(b) }))) });
        r = await fetch("api/ask", { method: "POST", headers: { "content-type": "application/json" }, body, signal });
      } catch { throw signal?.aborted ? new AskFailed("cancelled", "Stopped.") : new AskFailed("failed", "Could not reach the server. Is it still running?"); }
      const reply = (await r.json().catch(() => ({}))) as { text?: string; model?: string; error?: string; kind?: AskFailed["kind"] };
      if (!r.ok || typeof reply.text !== "string") throw new AskFailed(reply.kind ?? "failed", reply.error ?? "Claude did not answer. Try again.");
      return { text: reply.text, model: reply.model };
    },
  };
}

export const findProvider = async (): Promise<Provider | null> => (window.claude ? insideClaude() : ownServer());
