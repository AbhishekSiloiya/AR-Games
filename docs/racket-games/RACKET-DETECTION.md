# Physical racket input · Table Tennis V2

Status: experimental calibrated colored-face tracker implemented; real-racket hardware acceptance and general semantic recognition remain pending. Implementation details and evidence follow the original plan below. Goal: when the player holds a real table-tennis racket, detect the racket and use its motion as the virtual paddle controller.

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

## Implemented experiment · 23 December 2026

Status update: **experimental colored-face tracking is implemented** on `feature/racket-detection`, based on `0a5a813` of the V2 foundation. Earlier targets above remain hardware acceptance targets, not achieved accuracy claims.

### Decision and limitations

The standard COCO label map has `tennis racket` but no table-tennis paddle class ([Google Coral labels](https://raw.githubusercontent.com/google-coral/test_data/master/coco_labels.txt)). The [MediaPipe object detector](https://developers.google.com/edge/mediapipe/solutions/vision/object_detector?tab=Web) requires a suitable trained model. No licensed, evaluated paddle-specific model was selected in this iteration.

We implemented an original, local appearance tracker instead. Setup samples a saturated red/blue/other bright racket face inside an on-camera target. It tracks connected pixels matching the calibrated hue, checks compact rounded geometry and size consistency, requires the selected wrist nearby with fresh pose data, and rejects ambiguous candidates. Five consecutive fresh observations establish readiness. No marker or added ML dependency is used. No trained weights or third-party dataset is bundled.

This is **not semantic object recognition**: a similarly colored, similarly sized rounded object near the hand can still fool it. Avoid clothing and background objects matching the racket. Black/gray faces, edge-on blades, heavy motion blur, major lighting changes and face flips require reacquisition or recalibration. It does not measure grip, metric depth, physical spin or 6-DoF pose. Virtual spin remains derived from gameplay movement. Hand proximity is an association constraint, not proof of a correct grip.

### Player flow

Choose **Physical racket · experimental** in V2, choose Left/Right, then open camera setup. Hold the bright face flat toward the camera in the yellow oval, near the selected hand, and press **Calibrate racket**. A three-second countdown gives you time to get into position. Wait for the green box and **Racket locked**, then press **Start Table Tennis**. Changing hand resets calibration. Hand mode remains available as an explicit lobby choice. Calibration is session-only and must be repeated after leaving the active game/setup; the selected controller preference persists.

### Implementation

- `racket-vision.ts`: color sampling, connected components, size/shape/hand association, ambiguity rejection and calibration profile.
- `racket.worker.ts`: processes downscaled 320×180 frames off the main thread; closes transferred bitmaps.
- `racket-tracker.ts`: reuses the existing camera element, one frame in flight, adaptive spacing (at most 20 Hz), duplicate/stale rejection, worker watchdog and cleanup. It never calls getUserMedia or uploads frames. Results use main-thread capture/receipt timestamps.
- `racket-input.ts`: camera coordinates mirrored once, calibrated reach mapping, duplicate observation rejection, zero velocity on first lock/reacquisition.
- `table-tennis-tool.ts`: V2-owned variant of the established tool rig, accepts object input without mutating shared pose landmarks or importing legacy table-tennis rules. Wrist input does not provide fallback coordinates in racket mode.
- `racket-preview.tsx`: mirrored live camera preview with actual detected bounds and center.
- Game adapter: freezes clock, ball and scoring whenever required object input is invalid; resets swept history across loss, pause, resize/fullscreen and reacquisition. Compact recovery names the racket. Off-hand toss continues to use the existing hand tracker.

### Evidence and outstanding work

Synthetic pixel tests cover red/blue calibration, no racket, muted clothing, black face, edge-on face, rectangular patches, large regions, distant/missing selected wrist, ambiguous candidates, capture/receipt freshness, mirroring, dedupe and safe reacquisition. Browser fixtures feed actual canvas-camera frames through the **real racket worker**, while only the body pose worker is stubbed. They verify independent object movement with a stationary wrist, a scored physical-input serve, missing-object clock freeze/no fallback, reacquisition, both hands, mobile landscape, calibration reset, worker cleanup and saved controller preference. The established hand-mode gameplay suite remains a separate regression check.

These fixtures establish software behavior, not real-world precision/recall, lighting tolerance, blur handling, end-to-end physical latency or warm tablet performance. Real MacBook + tablet/TV acceptance from the target list above is still required. The mode is opt-in and labeled experimental until that evidence exists.
