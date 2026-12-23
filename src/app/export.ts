import playerCode from "virtual:player";
import playerStyle from "./player.css?inline";
import type { Scene } from "../engine/scene.ts";

const data = (x: unknown) => JSON.stringify(x).replace(/</g, "\\u003c");
const words = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** One HTML file that holds the photo, the scene and the player. It needs no network. */
export function standalone(scene: Scene, picture: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${words(scene.title)}</title><style>${playerStyle}
body{margin:0;padding:20px max(4vw,16px);max-width:1240px;margin-inline:auto;background:#fff;color:#16150f;color-scheme:light}</style></head><body><main></main><script>window.livingPage=${data({ scene, picture })}</script><script>${playerCode.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
}

interface Downloads { save(f: { filename: string; data: string }): Promise<unknown> }
const downloads = async () => (await window.claude?.use("downloads").catch(() => null)) as Downloads | null | undefined;
/** Whether files can be saved here. On claude.ai that is up to the host, which may say no. */
export const canSave = async () => !window.claude || !!(await downloads());

/** Hands a file to the person. A page on claude.ai has to ask its host to do it. */
export async function save(filename: string, html: string): Promise<void> {
  if (window.claude) { await (await downloads())!.save({ filename, data: html }); return; }
  const a = document.createElement("a"), url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  a.href = url; a.download = filename; a.click();
  setTimeout(() => { URL.revokeObjectURL(url); }, 10_000);
}
export const filenameFor = (title: string) => `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "living-page"}.html`;
