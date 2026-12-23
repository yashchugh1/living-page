# Living Page: design

Approved 2026-12-23.

## What and why
Take a photo of a printed or hand-drawn diagram and it starts working **on the photo itself**: the pulley lifts, the circuit lights, the heart beats. You can drag parts, move sliders and ask "what if?". It is for students, parents, teachers and the curious.

## Goals
- The motion happens on the person's own picture, not on a redrawn copy.
- What it teaches is right, and it says what it could not read.
- Anyone can try it: a ready gallery needs no account; own photos use the visitor's own Claude account (web link) or an API key (self-hosted).

## Not goals
3D, video export, editing tools, accounts, storing anyone's photos.

## What would make it a failure
A diagram that moves convincingly but teaches something wrong.

## Approaches considered
1. **Claude writes free-form JavaScript per diagram.** Most flexible. Rejected: runs unreviewed code produced from an untrusted photo, and nothing can be checked before it is shown.
2. **Claude redraws the diagram as SVG.** Easy to animate. Rejected: loses the point, which is your own page moving.
3. **Claude fills in a small scene description that our engine runs (chosen).** Parts are outlined on the photo, and motion is formulas in a tiny safe language. No generated code ever runs, and every scene can be tested automatically.

## How it works
1. **Look.** Claude gets the photo twice: clean, and with a labelled grid so positions are accurate. It returns a scene.
2. **Check.** The engine validates the scene, runs the scene's own checks ("bulb is dark when the switch is open"), pushes every control to its limits, and finds dead controls and outlines that sit on blank paper. Failures go back to Claude, at most twice before the comparison and once after it.
3. **Compare.** The engine renders the outlines and several moments onto the photo and shows Claude the result once, so it can correct what does not line up.
4. **Play.** Moving parts are lifted from the photo as ink; the gap is filled with the surrounding paper. At rest the page is identical to the photo.

## Scene format
Units: the photo is 1000 wide; height keeps the same scale. Lists all carry ids: `controls`, `state` (rates of change), `values` (formulas), `parts` (outline, explanation, motion), `draw` (lines, flows, glows, dots, text), `erase`, `whatIf`, `checks`, plus `unreadable` and `confidence`.

## Safety and privacy
- Formulas have their own parser: arithmetic and a fixed list of functions, no access to the page.
- Text from Claude is only ever inserted as text.
- Photos go to Claude and nowhere else, and are not stored by this project.
- The server listens on this computer only by default and keeps the API key on the server.

## Constraints
TypeScript, no UI framework, no runtime dependency in the browser. Works at 360 px wide, by keyboard, and with reduced motion. Default model `claude-opus-5-6`.
