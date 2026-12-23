import { createServer } from "vite";
import { api, fromEnvironment } from "./ask.ts";

const claude = await fromEnvironment();
const vite = await createServer({ server: { host: "127.0.0.1", port: Number(process.env.PORT ?? 5173) }, plugins: [{ name: "living-page-api", configureServer(s) { s.middlewares.use((req, res, next) => { void api(req, res, claude).then((done) => { if (!done) next(); }, next); }); } }] });
await vite.listen();
vite.printUrls();
