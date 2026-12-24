import { join } from "node:path";
import { build, defineConfig, type Plugin } from "vite";

const TEXTS: Record<string, string> = { "virtual:player": "src/app/standalone.ts", "virtual:world": "src/app/system-standalone.ts" };
/** Builds each player on its own, as text, so that a saved page can carry it. */
const player = (): Plugin => ({
  name: "player-as-text",
  resolveId: (id) => (id in TEXTS ? `\0${id}` : null),
  async load(id) {
    const entry = TEXTS[id.slice(1)]; if (!entry || id[0] !== "\0") return null;
    const made = await build({ configFile: false, logLevel: "error", build: { write: false, lib: { entry: join(import.meta.dirname, entry), formats: ["iife"], name: "LivingPage" } } });
    const output = (Array.isArray(made) ? made[0]! : made) as { output: { code?: string }[] };
    return `export default ${JSON.stringify(output.output[0]!.code)}`;
  },
});

export default defineConfig({
  base: "./",
  plugins: [player()],
  // Pictures travel inside the script: a page on claude.ai may not read pixels from separate files.
  build: { assetsInlineLimit: 400_000, chunkSizeWarningLimit: 3000, rollupOptions: { output: { entryFileNames: "app.js", assetFileNames: "[name][extname]" } } },
});
