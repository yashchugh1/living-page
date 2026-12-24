import playerCode from "virtual:player";
import playerStyle from "./player.css?inline";
import worldCode from "virtual:world";
import worldStyle from "./system.css?inline";
import type { System } from "../system/system.ts";
import type { Scene } from "../engine/scene.ts";
import type { LayerFiles } from "./photo.ts";

const data = (x: unknown) => JSON.stringify(x).replace(/</g, "\\u003c");
const words = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** One HTML file that holds the photo, the scene and the player. It needs no network. */
export function standalone(scene: Scene, picture: string, layers?: LayerFiles): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${words(scene.title)}</title><style>${playerStyle}
body{margin:0;padding:clamp(16px,3vw,36px);min-height:100vh;background:var(--daylight) fixed;color-scheme:light}main{max-width:1480px;margin-inline:auto}</style></head><body><main></main><script>window.livingPage=${data({ scene, picture, layers })}</script><script>${playerCode.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
}

/** The same for a 3D system. */
export function standaloneSystem(system: System): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${words(system.title)}</title><style>${playerStyle}${worldStyle}
body{margin:0;min-height:100vh;background:var(--daylight) fixed;color-scheme:light}</style></head><body><main></main><script>window.livingSystem=${data(system)}</script><script>${worldCode.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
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
