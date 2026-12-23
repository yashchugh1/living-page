import Anthropic from "@anthropic-ai/sdk";
import { loadConfigWithSource } from "@anthropic-ai/sdk/core/credentials";
import type { IncomingMessage, ServerResponse } from "node:http";

const MODEL = process.env.LIVING_PAGE_MODEL ?? "claude-opus-5-6";
const MAX_BODY = 24 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
type ImageType = (typeof TYPES)[number];

/** The one SDK call this server makes, separate so that tests can replace it. */
export interface Claude { ask(prompt: string, images: { type: ImageType; data: string }[], signal: AbortSignal): Promise<{ text: string; stop: string | null; model: string }> }

export function connect(): Claude {
  const client = new Anthropic();
  return {
    async ask(prompt, images, signal) {
      const stream = client.beta.messages.stream({
        model: MODEL,
        max_tokens: 64000,
        thinking: { type: "adaptive" },
        output_config: { effort: "high" },
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        messages: [{ role: "user", content: [
          ...images.map((i) => ({ type: "image" as const, source: { type: "base64" as const, media_type: i.type, data: i.data } })),
          { type: "text" as const, text: prompt },
        ] }],
      }, { signal });
      const message = await stream.finalMessage();
      return { text: message.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(""), stop: message.stop_reason, model: message.model };
    },
  };
}

async function readBody(req: IncomingMessage): Promise<string | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) { size += (c as Buffer).length; if (size <= MAX_BODY) chunks.push(c as Buffer); }
  return size > MAX_BODY ? null : Buffer.concat(chunks).toString("utf8");
}

const send = (res: ServerResponse, status: number, body: object) => { res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(body)); };

/** Only pages this server itself served may spend the key. */
export function sameOrigin(req: IncomingMessage): boolean {
  const host = req.headers.host ?? "", name = host.replace(/:\d+$/, ""), allowed = (process.env.LIVING_PAGE_HOSTS ?? "localhost,127.0.0.1,[::1]").split(",");
  if (!allowed.includes(name)) return false;
  const origin = req.headers.origin;
  try { return origin === undefined || new URL(origin).host === host; } catch { return false; }
}

/** Answers /api/* requests. Returns false for anything else. */
export async function api(req: IncomingMessage, res: ServerResponse, claude: Claude | null): Promise<boolean> {
  const path = (req.url ?? "").split("?")[0];
  if (!path?.startsWith("/api/")) return false;
  if (!sameOrigin(req)) { send(res, 403, { error: "This server only answers its own page." }); return true; }
  if (path === "/api/ready") { send(res, 200, { ready: claude !== null }); return true; }
  if (path !== "/api/ask" || req.method !== "POST" || !req.headers["content-type"]?.startsWith("application/json")) { send(res, 404, { error: "Not found." }); return true; }
  if (!claude) { send(res, 503, { kind: "off", error: "This server has no Claude key. See the README." }); return true; }

  let body: string | null;
  try { body = await readBody(req); } catch { return true; } // The visitor left before the upload finished.
  if (body === null) { send(res, 413, { error: "That picture is too large." }); return true; }
  let prompt: unknown, images: unknown;
  try { ({ prompt, images = [] } = JSON.parse(body) as { prompt?: unknown; images?: unknown }); } catch { /* reported below */ }
  const valid = Array.isArray(images) && images.length <= 4 && images.every((i: { type?: unknown; data?: unknown } | null) => TYPES.includes(i?.type as ImageType) && typeof i?.data === "string");
  if (typeof prompt !== "string" || !prompt || prompt.length > 250_000 || !valid) { send(res, 400, { error: "The request was not understood." }); return true; }

  const stop = new AbortController();
  res.on("close", () => { if (!res.writableEnded) stop.abort(); });
  try {
    const r = await claude.ask(prompt, images as { type: ImageType; data: string }[], stop.signal);
    if (r.stop === "refusal") send(res, 422, { kind: "declined", error: "Claude declined this picture. Try a different one." });
    else send(res, 200, { text: r.text, model: r.model });
  } catch (e) {
    if (stop.signal.aborted) return true;
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) send(res, 502, { kind: "off", error: "The Claude key on this server was not accepted." });
    else if (e instanceof Anthropic.RateLimitError) send(res, 429, { kind: "busy", error: "Claude is busy or the key has reached its limit. Wait a minute, then try again." });
    else if (e instanceof Anthropic.APIConnectionError) send(res, 502, { kind: "failed", error: "The server could not reach Claude." });
    else if (e instanceof Anthropic.APIError) send(res, 502, { kind: "failed", error: `Claude returned an error (${e.status ?? "unknown"}).` });
    else { console.error(e); send(res, 500, { kind: "failed", error: "Something went wrong on the server." }); }
  }
  return true;
}

/** A client only when there is a credential for it to use: a key, a token, or an `ant auth login` sign-in. */
export async function fromEnvironment(): Promise<Claude | null> {
  try { if (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || (await loadConfigWithSource())) return connect(); }
  catch (e) { console.error((e as Error).message); }
  return null;
}
