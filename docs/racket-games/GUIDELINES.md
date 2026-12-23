# Development guidelines

## Lessons grounded in this project

- **Freeze setup/recovery:** quick natural standing setup, only essential joints block play, compact recovery with stable reacquisition. Reference `docs/plans/2026-12-02-freeze-flow-pass.md` and `src/tracking-runtime.ts`.
- **Table tennis responsiveness:** use fresh samples once, preserve wrist motion, reset swept history across interruptions. Avoid extra smoothing that creates delayed or sawtooth paddle movement. Baseline `ae299a0` explicitly fixes flicker and tablet bloom changes.
- **Tablet/TV performance:** reuse a single engine/canvas, pool effects, warm scene assets, avoid full-screen bloom in table tennis, measure warm frame pacing on actual hardware. Reference `src/engine.ts`, `src/render-quality.ts` and the existing table-tennis plan.
- **Goalie and Freeze feedback:** anticipate the incoming shot; distinguish bounce, hit and miss with sound plus visible cues. Keep score, ball, table and opponent readable at TV distance. Preserve reduced-motion behavior.
- **Production preservation:** separate public deployments, compare the diff and retain the existing game. Reference `docs/qa/2026-12-03-production-release.md`.
- **Physics authority:** deterministic swept contact, minimum swing velocity and one contact per feed. Stationary paddles must not generate automatic returns. Keep gameplay rules separate from visual effects.

## User-supplied MengTo reference

Reviewed 23 December 2026 from https://github.com/MengTo/Skills/tree/main/agent-skills/game-development . This directory is a collection of workflows, not a game engine or a trained racket detector. We retain PlayCanvas and apply the relevant browser-game principles without introducing Three.js as a second renderer.

- [test-playable-web-games](https://github.com/MengTo/Skills/blob/main/agent-skills/game-development/test-playable-web-games/SKILL.md): test the complete player journey, use deterministic review states, inspect visible feedback and console health; separate fixture proof from hardware evidence.
- [ship-web-games](https://github.com/MengTo/Skills/blob/main/agent-skills/game-development/ship-web-games/SKILL.md): record the verified source revision, build, deployment status, rollback and public-site evidence separately.
- [build-game-audio-feedback](https://github.com/MengTo/Skills/blob/main/agent-skills/game-development/build-game-audio-feedback/SKILL.md): unlock audio on user interaction, prioritize distinct cues, cap simultaneous voices, provide visual equivalents and verify pause/background/mute transitions.

No upstream code, scripts or assets were installed. These guidelines summarize applicable practices. Engine-specific instructions only apply if compatible with the existing architecture.

## Working rules

1. Deliver one playable vertical slice at a time. Catalog status must reflect actual readiness.
2. Put new sport-specific behavior under `src/racket-games/`. Changes to shared primitives require regression checks on existing games.
3. Keep independent settings/progression namespaces. Never clear or rewrite legacy storage during migration.
4. Request the camera on explicit setup interaction; process observations locally and avoid storing/uploading camera footage by default.
5. Establish input coordinates, timing, confidence and lifecycle before tuning game feel. Name measured, inferred and unavailable properties honestly.
6. Verify launch → setup → core action → score/reward → loss/recovery → pause → results → replay. Check both hands, denied camera, phone/tablet layouts, fullscreen, reduced motion and storage failure where relevant.
7. Release tests cover deterministic rule behavior, real rendered browser interactions, and actual device play. Do not describe synthetic hand fixtures as physical-racket validation.
8. Record limitations, exact tested source, build/deployment state and a known rollback. Do not promote changes to the original MOON site as part of this branch.
