# Living Page Implementation Plan

**Goal:** A working app that makes a photographed diagram move, with tests and measured results.
**Architecture:** A pure engine (formulas, scene, runtime, checks, renderer), a Claude pipeline that only produces scenes, and a thin UI.
**Tech stack:** TypeScript, Vite, Vitest, Anthropic SDK (server only), @napi-rs/canvas (tests and evaluation only).
**Spec:** docs/design.md

## Review focus
1. Claude's JSON is cut off or wrapped in prose: parsed if whole, otherwise a clear error.
2. Formulas divide by zero or blow up at a slider's limit: caught before the scene is shown.
3. The photo is not a diagram: the person is told, nothing is invented.
4. Text on the photo tries to give instructions: it is treated as part of the picture.
5. Very large, tall or transparent images: resized without distortion.

## Tasks
- [ ] 1. `src/engine/expr.ts`: `compile(source, names) -> (scope) => number`. Tests: precedence, functions, unknown names, no property access.
- [ ] 2. `src/engine/scene.ts`: `parseScene(json, size) -> {scene, problems}`. Tests: each problem names the item and the fix.
- [ ] 3. `src/engine/runtime.ts`: `Runtime.set/step/value`. Tests: pendulum period against the textbook formula; determinism.
- [ ] 4. `src/engine/review.ts`: `review(scene, photo?) -> Problem[]`. Tests: failed claim, dead control, non-finite value, outline on blank paper.
- [ ] 5. `src/engine/render.ts` + `ink.ts`: tests: at rest the page equals the photo; a moved part leaves paper behind.
- [ ] 6. `src/ai/*`: prompts, JSON reading, `makeScene()` pipeline, providers. Tests with a scripted Claude.
- [ ] 7. `server/index.ts`: `/api/ask`. Tests: size limit, refusal, missing key.
- [ ] 8. `src/app/*`: stage, controls, gallery, upload, ask. Checked in the browser at 360, 720 and 1280 px.
- [ ] 9. `eval/*`: 12 diagrams, same prompts as the app, scored against rubrics written before the runs.
- [ ] 10. README, demo clip, posts. Publish privately.
