import { parseSystem } from "../system/system.ts";
import { createSystemView } from "./system-view.ts";

const { system } = parseSystem((window as unknown as { livingSystem: unknown }).livingSystem);
if (system) document.querySelector("main")!.append(createSystemView(system).element);
