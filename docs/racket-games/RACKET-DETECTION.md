# Physical racket input · Table Tennis V2

Status: planned, not implemented. Goal: when the player holds a real table-tennis racket, detect the racket and use its motion as the virtual paddle controller.

## Feasibility comes first

The current MediaPipe Pose Landmarker finds body and wrist landmarks. Those observations cannot prove a racket is present or recover its face orientation. Holding a racket must not silently activate a mode that still only tracks a wrist.

Experiment A: evaluate an appropriately licensed browser-compatible detector with a specific table-tennis paddle class on real images. Check model provenance, redistribution rights, label coverage, model size and measured tablet inference before selecting it. No suitable trained detector is currently bundled.

Experiment B: if general paddle recognition cannot meet latency/accuracy, offer an explicitly labeled opt-in colored marker or visual fiducial on the paddle. This is a fallback experiment, not the default promise of markerless detection. Ask about marker tolerance before making it the required product experience.

Use representative consented or licensed clips: both hands, front/back faces, patterned and plain paddles, racket/no-racket pairs, occlusion by gripping fingers, different rooms and lighting, motion blur. Keep evaluation clips separate from training. Do not upload or retain camera footage by default.

## Input architecture

1. Reuse the existing camera stream. Sample a downscaled frame into a dedicated worker; one inference in flight, discard superseded frames.
2. Object observations: `{sequence, captureMs, receiptMs, confidence, centerX, centerY, bounds, angle?, source}`. Coordinates are normalized unmirrored camera coordinates; convert to mirrored game space once at the adapter boundary. Use a single monotonic clock/time origin.
3. States: searching → candidate → calibrated → tracking → lost. Require several consistent frames and a setup confirmation. Associate the candidate with the selected hand; reject unrelated red objects, the other player's paddle and ambiguous candidates.
4. Calibrate neutral center and comfortable reach. Estimate 2D paddle center; add face angle only if evidence supports it. A single camera and bounding box do not establish metric depth, spin or full 6-DoF orientation.
5. Feed an input adapter into the copied V2 game. Keep object capture freshness, receipt freshness, confidence and sequence dedupe separate from pose freshness. Never inject fabricated landmarks into the shared pose tracker.
6. Reuse swept collision and intentional swing gates. Reset history on source changes, pause, fullscreen, resize and recovery. Treat motion blur and edge-on faces as uncertainty, not a scoring opportunity.
7. Freeze ball/round clock after sustained required-input loss and show a compact recovery cue. Resume after stable reacquisition; no phantom return across the missing interval. Hand mode remains an explicit pre-round choice, never a silent fallback during a rally.
8. Stop inference and release frame resources on leaving a game. Preserve common camera ownership rules. Keep inference rate adaptive to measured device budget.

## Proposed acceptance gates (targets, not measured results)

- Racket presence: at least 95% precision and 90% recall on a held-out labeled set; publish set composition and false positives, not only aggregate accuracy.
- Reacquisition: stable re-lock within 500 ms after short occlusions on target devices; no jump-created hits.
- Performance: at least 30 render fps after a 10-minute tablet session; separately report camera-to-observation p50/p95, end-to-end visual latency and inference rate. Target p95 observation age below 150 ms; reject results older than 250 ms.
- Gameplay: both hands, 20 deliberate returns and 20 deliberate misses per device; recognize at least 80% valid returns and at most one false return among 20 misses. Complete a comfortable five-shot rally.
- Robustness: no-racket, racket put down, wrong hand, multiple paddles, face/back/edge-on, window glare, low light, denied camera, pause/resume/fullscreen and restart.
- Validate on real MacBook and target Android tablet/TV. Synthetic browser fixtures verify software behavior only and cannot validate physical recognition.

## Deliverables before enabling racket mode

A model/marker decision with measured evidence, licensed runtime assets, adapter/rules tests, recorded evaluation metrics, visible setup/recovery states, hardware playtest notes and a rollback to the hand-control V2 release. Other games stay planned until this foundation passes.
