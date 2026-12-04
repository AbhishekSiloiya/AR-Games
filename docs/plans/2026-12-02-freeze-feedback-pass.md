# Freeze feedback and recovery implementation plan

**Goal:** Correct the stale release baseline, make music/movement/rewards legible, improve AR presence, and reproduce/fix pause/fullscreen failures without changing the reviewed coin rules.

**Architecture:** Bring the current Rizzquake release forward using a three-way source merge, retaining the December Freeze state machine and personal history. Reuse the already tested November tracking/camera budget changes. Keep audio-driven feedback separate from motion-driven scoring. Reuse round-owned PlayCanvas/DOM pools and reduced-effects policy.

**Stack:** Existing React, TypeScript, PlayCanvas, Web Audio and native Node/Playwright tools. No dependency or deployment change.

## Evidence and choice

- Preview HEAD50287ec precedes current release fe6dc96. Connected GitHub master catalog confirms Rizzquake and current card artwork. The clean local performance branch56b9303 is based on that release and already contains bounded capture, worker recovery and once-per-frame video uploads.
- The current preview mirror requests an upload every render. Its ball shader ignores object rotation when computing illumination, so rotating the mesh barely reads visually. Its HUD has no music energy display or dance qualification progress. Recovery requires1second stillness plus3seconds stillness and lacks a fullscreen return control.
- Chosen: integrate the current release plus existing measured performance fixes, preserve the new Freeze rules, then improve feedback. Patching only old poster art would leave old game characters and runtime defects; adding more particles would add work without explaining success.

## Tasks and verification

1. Save pre-pass changed source/package files to a temporary backup; three-way merge current release/performance source. Resolve shared shell/setup/catalog/progression conflicts explicitly. Keep personal Freeze variants and the five-cycle +1/+2 contract. Restore current release assets from the clean local branch. Run all release and December rule checks and TypeScript before adding effects.
2. Reproduce pause→resume, fullscreen exit/re-entry and tracking recovery in a browser. Check audio currentTime, shell pause, rule pause, camera samples and recovery countdown separately. Add failing lifecycle assertions, then fix the proven failure; preserve a real steady countdown and avoid automatic reward/reset on recovery.
3. Add an analyser connected only to the music bus. At bounded HUD cadence render a bottom equalizer, explicit MUSIC ON / MUSIC STOPPED / PAUSED labels, and no bars while muted/suspended. Dispose its connection on round exit. Verify synth/recorded audio and silent stop.
4. Add each player's dance qualification meter and current MOVING / KEEP DANCING / +1 READY state from actual rule progress, then a visible hold progress ring toward +2. Show earned coins briefly at that player's location. No ambient effects earn points.
5. Improve glove cuffs/highlights; add a head-aligned optional party hat with head confidence/size/tilt checks. Give the ball a visible tether, stable screen position, rotating lighting/highlights and movement-dependent energy. Replace the zap-shaped crack with localized ice fractures/shards and a clear BONUS MISSED / COINS KEPT response; successful holds close the ring and bank+2.
6. Cache HUD nodes and changed attributes; bound display updates, mesh counts, particles and camera transfers. Essential progress/cues remain in reduced motion/Performance. Measure work counts and renderer cadence separately from inference.
7. Inspect runtime solo/duo dance, hold, wobble, recovery and results at desktop/tablet sizes. Run full checks/build, complete solo/co-op/turns flows, current release scene/session smoke, real inference recovery tests, standard web-game client and no-error/cleanup checks. Record screenshots and limits in QA notes.

Physical-device lag, real hand/hat fit, casting delay and child engagement remain acceptance tests on the user's hardware; software-GPU and synthetic pose evidence cannot establish them. Keep production unchanged.
