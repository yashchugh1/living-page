import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { api, fromEnvironment } from "./ask.ts";

const root = join(import.meta.dirname, "..", "dist"), port = Number(process.env.PORT ?? 4173), host = process.env.HOST ?? "127.0.0.1";
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const claude = await fromEnvironment();

async function answer(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (await api(req, res, claude)) return;
  let file: string;
  try { file = normalize(join(root, decodeURIComponent((req.url ?? "/").split("?")[0]!))); } catch { res.writeHead(400).end(); return; }
  if (file === root + sep || file === root) file = join(root, "index.html");
  const found = file.startsWith(root + sep) && (await stat(file).then((s) => s.isFile(), () => false));
  if (!found) { res.writeHead(404, { "content-type": "text/plain" }).end("Not found"); return; }
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "x-content-type-options": "nosniff" });
  createReadStream(file).on("error", () => { res.destroy(); }).pipe(res);
}

createServer((req, res) => { answer(req, res).catch((e: unknown) => { console.error(e); res.destroy(); }); }).listen(port, host, () => {
  console.log(`Living Page: http://localhost:${port}`);
  if (!claude) console.log("No Claude key found, so only the ready-made pages will work. Run `ant auth login` or set ANTHROPIC_API_KEY to use your own photos.");
});
