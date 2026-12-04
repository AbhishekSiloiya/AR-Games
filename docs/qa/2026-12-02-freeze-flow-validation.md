# Freeze flow iteration — validation

User requested a full-width equalizer, stronger movement-driven party effects, gradual lower earnings instead of blocking interruptions, and removal of poorly fitting hats/hands.

## New behavior

- Natural hands stay visible. Small wrist lights and12-point ribbons replace imitation glove meshes; no hat entities or hat option remain.
- Four ceiling fixtures produce hand-steered translucent light cones. Movement energy eases brightness, beam width, ball velocity/sway and a bounded pooled sparkle burst. No strobe. Performance retains two cheap beams; reduced motion suppresses secondary rotation/sway/trails.
-64 actual music-frequency bars span the bottom edge. Scores and compact party glow sit above the strip. Per-player freeze potential is shown by two small coins and a smoothly declining meter; no full-body aura or central recovery panel.
- New freeze bonus:2/1/0 coins. Fresh, confident captured motion after.6s grace drains quality in proportion to the judged hold, with provisional thresholds.8/.35. Missing observation time cannot masquerade as stillness. Banked coins are never deducted.
- Brief partial confidence/capture gaps pause that player's earning, not the party's music/clock. Visible torso movement can qualify for dance; full freeze still needs the judged body visible. Missing partner cannot stall the other player's settlement; deadline.3s beyond the hold end.
- Sustained loss of every body pauses safely after1.2s and uses only a small edge cue. Valid moving framing returns after.35s; manual pause remains explicit. Pause/fullscreen restarts an unfinished hold without restoring drained quality or awarding catch-up coins.
- `freeze-flow-coins-v2` stores partial freeze coins separately from full clean holds. v1 facts, old badges, coin goals and earlier330-point history remain readable; round caps15/30 remain unchanged.

## Rule/robustness evidence

- RED/GREEN `freeze-flow.test.ts`: progressive2/1/0, independent absent seat, bounded settlement, upper-body dance, immutable banked coins and preserved quality across interruption.
- Existing rule tests updated for the explicitly changed contract; retained grace, sample-capture boundaries, late adjudication, caps, once-only events, independent coins and no large-delta catch-up.
- RED/GREEN v2 persistence test plus legacy-v1 validation and goal history.
- RED/GREEN motion tests distinguish present torso from full freeze confidence; visible limbs keep powering lights through partial tracking.
- Independent review identified a malformed-limb energy poisoning case. Added RED/GREEN finite-coordinate regression, filtered both prior/current limb coordinates and guarded AR speed/energy. Reviewer also checked infinities/out-of-frame points and confirmed recovery; no further actionable rule/persistence/lifecycle finding.
- Full repository check/TypeScript and build passed in the source-identical temporary runtime. Existing worker/chunk warnings remain.

## Runtime checks

- Solo screenshots inspected: idle, movement-powered beams/ribbons, partial tracking without interruption, one-coin freeze potential, partial coin earned, edge-only full camera-loss cue. Synthetic room/people are test camera fixtures, not replacement characters.
- Reduced-motion/Effects off turn suite passed two complete shortened test schedules using real capture timestamps: stale input safe pause, no motion ceremony on return, pause ownership,15/15 clean results, profile attribution, old history and landscape heading/replay reachability.
- Full authored real-time solo/co-op flow suite PASS: movement powers lights and ribbons, partial tracking continues dance, pending bonus fades to one coin, all-body loss shows only an edge cue, quick moving return and manual resume, solo14 coins and co-op12/14 coins, independently absent/returning partners, replay reset, saved v2 facts/badges and cleanup with no console errors. Solo/co-op desktop and small landscape frames inspected.
- Native fullscreen lifecycle suite PASS: actual enter/exit, F-key toggle, manual time hold, Fullscreen & resume while moving, ownership/cleanup. Camera upload counters showed17 uploads for17 fresh camera frames over1.2s; this is a fixture diagnostic, not physical-device FPS.
- Both optional recorded music lifecycle suites PASS: decode, gating, pause/resume, supersession and owned cleanup.
- Standard develop-web-game action client PASS against the built preview; welcome screenshot and text state inspected. Dedicated Freeze fixtures provide gameplay coverage.
- Final repository check/TypeScript and Vite build pass; whitespace check passes. All613 source/tool/public/package files match the isolated runtime. Built preview responds HTTP200 at http://127.0.0.1:5184/?review=freeze-flow .
- One initial fixture run held global `Math.random` constant to select a schedule, inadvertently duplicating PlayCanvas entity GUIDs and failing teardown. Removed that invalid fixture; schedule selection now changes only the rule schedule before countdown, leaving renderer randomness/identity intact. Production entity code was unchanged.

## Limits

The real-inference lifecycle suite passed in the preceding feedback pass; it was not rerun for this flow iteration, which leaves the capture/worker subsystem unchanged. No claim of improved household replay or physical-device frame rate. Actual-camera wrist/ribbon fit, TV delay, thresholds and warm iPad/Android performance still need household play. No merge, commit or deployment.
