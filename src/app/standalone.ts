import { parseScene } from "../engine/scene.ts";
import { openPhoto } from "./photo.ts";
import { createPlayer } from "./player.ts";

const { scene: raw, picture } = (window as unknown as { livingPage: { scene: { height: number }; picture: string } }).livingPage;
const { scene } = parseScene(raw, raw.height);
if (scene) void openPhoto(picture).then((photo) => { document.querySelector("main")!.append(createPlayer({ scene, photo: photo.pixels }).element); });
