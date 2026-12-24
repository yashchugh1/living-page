import { parseScene } from "../engine/scene.ts";
import { openLayers, openPhoto, type LayerFiles } from "./photo.ts";
import { createPlayer } from "./player.ts";

const { scene: raw, picture, layers } = (window as unknown as { livingPage: { scene: { height: number }; picture: string; layers?: LayerFiles } }).livingPage;
const { scene } = parseScene(raw, raw.height);
if (scene) void Promise.all([openPhoto(picture), layers && openLayers(layers)]).then(([photo, drawn]) => { document.querySelector("main")!.append(createPlayer({ scene, photo: photo.pixels, layers: drawn }).element); });
