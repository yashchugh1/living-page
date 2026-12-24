/**
 * Renders the gallery's diagrams from 3D models with ray-traced light, in headless Chrome.
 * Run one at a time, as two at once can make the graphics chip reset:
 *   node studio/render.ts engine [--draft] [--samples 400]    the whole picture, to studio/out/engine.png
 *   node studio/render.ts home --looks                       only the pictures under other light, when the rest is done
 *   node studio/render.ts engine --layers                     the background and every moving part, to studio/out/engine/
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "esbuild";

const args = process.argv.slice(2), has = (flag: string) => args.includes(flag), at = args.indexOf("--samples");
const draft = has("--draft"), looks = has("--looks"), layers = looks || has("--layers"), samples = at >= 0 ? Number(args[at + 1]) : draft ? 60 : 320, scale = draft ? 0.5 : 1;
const names = args.filter((a, i) => !a.startsWith("--") && (at < 0 || i !== at + 1));
const chrome = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", PATIENCE = 400_000;

for (const name of names) {
  const made = await build({ stdin: { contents: `import make from "./models/${name}.js"; import { shoot } from "./kit.js"; shoot(make, ${samples}, ${scale}, ${layers}, ${looks});`, resolveDir: import.meta.dirname }, bundle: true, write: false, format: "iife", logLevel: "error" });
  const code = made.outputFiles[0]!.text, home = mkdtempSync(join(tmpdir(), "studio-")), begun = Date.now(), out = join(import.meta.dirname, "out"), folder = join(out, name);
  if (layers) mkdirSync(folder, { recursive: true });
  await new Promise<void>((done, fail) => {
    let browser: ReturnType<typeof spawn> | undefined, limit = setTimeout(() => {}, 0);
    const finish = (e?: Error) => { clearTimeout(limit); browser?.kill("SIGKILL"); server.close(); server.closeAllConnections(); if (e) fail(e); else done(); };
    // Every message from the page shows that it is still working.
    const alive = () => { clearTimeout(limit); limit = setTimeout(() => { finish(new Error(`${name}: nothing heard for ${PATIENCE / 1000} s`)); }, PATIENCE); };
    const server = createServer((q, r) => {
      if (q.method !== "POST") { r.setHeader("content-type", "text/html").end(q.url === "/" ? `<!doctype html><meta charset="utf-8"><body><script>${code.replace(/<\/script/gi, "<\\/script")}</script>` : ""); return; }
      const parts: Buffer[] = [];
      q.on("data", (d: Buffer) => parts.push(d)).on("end", () => {
        r.end("ok"); alive();
        const body = Buffer.concat(parts), [, kind, id, k] = q.url!.split("/");
        if (kind === "log") { if (looks || !/ (\d*[^05\D]|\d*[2-9]\d*) of \d\d/.test(body.toString())) console.log(`${name}: ${body.toString()}`); }
        else if (kind === "failed") finish(new Error(`${name}: ${body.toString()}`));
        else if (kind === "points") writeFileSync(join(out, `${name}.points.json`), body);
        else if (kind === "full") writeFileSync(join(out, `${name}.png`), body);
        else if (kind === "back") writeFileSync(join(folder, "back.png"), body);
        else if (kind === "cover") writeFileSync(join(folder, `cover-${id}.png`), body);
        else if (kind === "part") writeFileSync(join(folder, `${id}-${k}.png`), body);
        else if (kind === "info") writeFileSync(join(folder, "info.json"), body);
        else if (kind === "finished") { console.log(`${name}: done in ${Math.round((Date.now() - begun) / 1000)} s`); finish(); }
      });
    });
    // Never leave a browser behind when this script is stopped.
    for (const stop of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.once(stop, () => { browser?.kill("SIGKILL"); process.exit(1); });
    alive();
    server.listen(0, "127.0.0.1", () => {
      browser = spawn(chrome, ["--headless=new", `--user-data-dir=${home}`, "--no-first-run", "--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-background-timer-throttling", `http://127.0.0.1:${(server.address() as { port: number }).port}/`], { stdio: "ignore" });
    });
  }).finally(() => { setTimeout(() => { rmSync(home, { recursive: true, force: true }); }, 500); });
}
