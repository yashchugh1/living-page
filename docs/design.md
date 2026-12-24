# Living Page: design

Approved 2026-12-23.

## What and why
Take a photo of a printed or hand-drawn diagram and it starts working **on the photo itself**: the pulley lifts, the circuit lights, the heart beats. You can drag parts, move sliders and ask "what if?". It is for students, parents, teachers and the curious.

## Goals
- The motion happens on the person's own picture, not on a redrawn copy.
- What it teaches is right, and it says what it could not read.
- Anyone can try it: a ready gallery needs no account; own photos use the visitor's own Claude account (web link) or an API key (self-hosted).

## Not goals
3D views of a person's own photo, video export, editing tools, accounts, storing anyone's photos.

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

## The ready examples
Changed 2026-12-24. The first ten examples were made from drawn test pictures and looked like a school book. The six that replaced them are modelled in 3D: real-looking metal, wood and water in smoked glass, on a soft glassy ground.
- `studio/` traces the background once without its moving parts, then each moving part alone, from as many angles as it needs. The app draws the nearest angle and turns it only the small rest of the way, so light stays put while a crank goes round.
- Parts that change shape (the eye's lens and iris, the level of a lake) are pictured in several states instead, and a formula picks one.
- The app says that these come from models, because a person's own photo cannot look like this.

## Systems in 3D
Added 2026-12-24. People who learn about software, data and AI at work need to see how the pieces fit, not only one diagram. So a person can describe a system, or show a picture of it, and get a 3D world of it.
- **Data, never code.** `src/system/system.ts` defines the format: zones, stations, links, controls, values, journeys, guesses and checks. Formulas use the same safe language as scenes.
- **The app does the queueing.** Claude gives each link a rate and each station a capacity. `src/system/live.ts` works out how full each one is, what waits, how long an answer takes and what a broken part stops. Claude cannot claim a result that the simulation does not give.
- **Tested before shown.** `src/system/review.ts` runs it at the start, with every control at both ends, and for each claim and question. Failures go back at most three times.
- **Objects, not boxes.** `src/world/` builds each kind of station as its own object (a gate, server racks, a tank, scales, a glass box of a network) on glass steps, one step for each zone. The people are in front and the data is at the back.
- **Guess first.** A question asks for a guess before it shows the result, because guessing first helps people remember.
- **The world is the page.** It has no frame. The title and readings stand on it, and one glass panel holds every control. A chosen part's note takes the place of the tabs, while the ask box and its answer stay.
- **Colour comes from materials.** Daylight ground, smoked blue glass, steel, brass and copper. Buttons, sliders and switches are near-black ink, so colour is left for meaning: blue for a normal load, amber for busy, red for over the limit.
- The glass steps show live reflections. Each solid part is drawn a second time upside down, only where its own step is visible (stencil buffer).
- Lime is only for the thing being followed or chosen. Blue items have someone waiting for them; orange ones run in the background.

## Scene format
Units: the photo is 1000 wide; height keeps the same scale. Lists all carry ids: `controls`, `state` (rates of change), `values` (formulas), `parts` (outline, explanation, motion), `draw` (lines, flows, glows, dots, text), `erase`, `whatIf`, `checks`, plus `unreadable` and `confidence`.

## Safety and privacy
- Formulas have their own parser: arithmetic and a fixed list of functions, no access to the page.
- Text from Claude is only ever inserted as text.
- Photos go to Claude and nowhere else, and are not stored by this project.
- The server listens on this computer only by default and keeps the API key on the server.

## Constraints
TypeScript, no UI framework, no runtime dependency in the browser. Works at 360 px wide, by keyboard, and with reduced motion. Default model `claude-opus-5-6`.
