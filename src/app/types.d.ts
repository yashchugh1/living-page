declare module "virtual:player" { const code: string; export default code; }
declare module "virtual:world" { const code: string; export default code; }
// three ships no types of its own. What is used of it stays inside src/world.
declare module "three";
declare module "three/examples/jsm/*";
