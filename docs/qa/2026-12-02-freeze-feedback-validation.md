# Freeze feedback pass — 2 December 2026

User feedback: stale characters compared with live; music state and earned points unclear; static-looking disco ball; zap-like freeze feedback; lag and failure to return after pause/fullscreen.

## Baseline correction

- The December1 preview used50287ec. Connected GitHub default-branch `src/moon-catalog.ts` confirmed the current Rizzquake card/buddy identity (blob81e65f3), matching releasefe6dc96.
- Integrated the clean local performance branch56b9303, based on that release, using three-way source merges. This brings the actual current six game implementations/assets, round ownership, tracking/capture and render budgets forward. Retained December Freeze rules, personal variants, results and profile ownership. No new dependency and no production change.
- Original source/package backed up at `/private/tmp/freeze-before-dec02`; integration conflict report at `/private/tmp/freeze-refresh-merge/report.json`. Existing progress, tablet diagnostic script and earlier design files preserved.

## Reproduced failures and changes

- RED pure/browser reproduction: moving during the ready countdown resets recovery and traps return. GREEN after stillness is required only to start a hold return; subsequent countdown permits anticipated dance while framing remains valid.
- Native fullscreen test exposed a317ms render/audio gap despite a3.3ms-old camera sample. It was incorrectly treated as tracking loss. Fresh-input display stalls now discard unobserved time, restart an unfinished hold and preserve prior wobble; they never catch up score. Fullscreen/resize events also rebase the clock.
- A separate native run produced a291ms-old sample during a288ms display stall. Strict stale-input inhibition remains. When returning to a dance phase, continuously valid framing starts the ready countdown even if the player is already dancing. A hold return still starts from stillness. This removes the circular “keep dancing / stop to resume dancing” gate.
- Independent review found a hold ring reset while awaiting a final captured pose. Added RED/GREEN regression: completed hold feedback remains full until rule settlement; rewards are still once-only.

## Presentation

- Equalizer reads16 logarithmic bands from a music-bus analyser, sampled at20Hz. Click/hit/reward buses are excluded. Bars zero for gated/suspended music; explicit music on/stopped/paused labels remain visible. Native Enable music button handles audio interruption.
- Personal move meters expose progress toward the existing50%-of-dance requirement; +1 READY does not bank the coin early. Freeze ring exposes progress after grace toward+2; local earned labels and flying coins show the outcome.
- Mirrored gloves gain glitter/highlight/cuffs. Optional head-aligned sparkle hat hides for uncertain heads. Hat height/scale adjusted after inspecting runtime screenshots.
- Disco ball has a tether/mount, larger readable mirror faces, visibly moving lighting and stronger rotation when players move. Optional glints/particles remain bounded and respect quality/reduced motion. Essential music and reward feedback remains in Performance mode.
- Replaced zap silhouette with a dashed ice perimeter, local branching fractures and falling chips. Partner feedback and coins remain independent.
- HUD caches elements and writes changed values at20Hz, with immediate phase changes. Camera textures upload once per new camera frame; bounded capture and paced inference use the existing reviewed performance implementation.

## Verification record

- Full release+December rules and TypeScript check passed after baseline integration and new feedback/projection tests.
- Source-identical temporary build passed; existing worker/chunk advisories remain.
- Independent source review found no further material scoring, audio ownership, round cleanup or integration issue after the hold-ring fix. Valid render-stall handling reviewed for fair restart/no duplicate rewards.
- Browser fixtures explicitly stub inference and inject timestamped pose observations. Their heartbeat is rejected as old input and exists only to keep the bounded worker watchdog from starting real inference inside a controlled game test. The real inference test is separate.
- `test-freeze-feedback.mjs`: PASS actual analyser response/silent stop, personal movement/hold progress, hat hiding on head loss, native fullscreen button and F entry/exit, pause return while anticipating movement, independent co-op ice/wobble, reward labels, small landscape layout and cleanup. Runtime screenshots inspected; people/room are synthetic fixtures, not new character art.
- `test-freeze-party.mjs`: PASS two complete real-time solo/co-op rounds, correct13-coin solo and15/13 co-op results, mixed9/7 settlement, preserved missed bonus, recovery/restart, replay and profile-specific versioned facts.
- `test-freeze-edges.mjs`: PASS stale-capture vs fresh-receipt inhibition, reduced motion/low effects, manual pause during restart, two complete Take turns rounds, retained330-point legacy history and reachable results/replay at1280×720 and640×360. Imported release CSS had overridden results alignment; fixed its specificity and re-ran this full suite. Final turn results inspected.
- `test-tablet-session.mjs`: PASS current release six scene entries/cleanup, one active round, no Performance shadow passes, native Graphics selection and local JSON export with the actual last-round context. Test fixtures explicitly stub inference. Its frame sampling now uses a synchronous predicate after loading the module: this installed Playwright wait treated an async predicate itself as truthy, causing premature export assertions; isolated export tracing confirmed production ownership was correct.
- `test-dance-audio.mjs`: PASS both CC0 recordings, music stop/gating, pause/resume, superseded session and owned-track cleanup after adding the analyser.
- Isolated Freeze export trace:11 frame samples retained after leaving the scene, game=freeze, stage1, no late shaders and correct quality context.
- Isolated Freeze camera work:29 video uploads for29 fresh camera frames over1.2seconds.70 renderer samples; p50≈16.7ms, p95≈32.9ms in Mac Chromium software GPU with synthetic poses. This is neither a physical-device benchmark nor a claimed improvement percentage. Six-scene exports under concurrent software-GPU testing are diagnostic work/ownership checks, not target frame-rate acceptance.
- Unchanged installed standard web-game client completed; home screenshot/state inspected and no error file produced. This client's canvas-dependent mouse actions cannot drive pre-game DOM menus; dedicated browser fixtures provide the gameplay coverage above.
- `test-tracking-runtime.mjs`, final stable production build: PASS actual Lite inference with fake camera,80ms delayed bitmap allocations never overlapping, automatic bounded worker fallback, forced running-worker loss, obsolete callback rejection and real paced inline inference. The software GPU used both startup retries before CPU results became ready; after the deliberate final worker termination it reached inline ready with about119ms capture-to-receipt age. Startup retry count is included in the test evidence rather than assuming zero; it remains capped at2. These are real inference results on fake camera imagery, not physical-person accuracy or tablet startup measurements.
- Final full check passed; final TypeScript/Vite build passed (existing worker/bundle advisories).609 source/tool/public/package files matched the temporary runtime; final whitespace check passed. No merge, commit or deployment performed.

## Physical acceptance

Actual iPad/Android FPS, camera fit, audio interruptions, thermal behavior and TV casting delay require the user's devices. Software-GPU frame times and synthetic-body screenshots are not physical tracking or engagement evidence. Tracking → Graphics and Export performance snapshot are available for the next household test; exports contain timing/device metadata, no camera footage or landmarks.
