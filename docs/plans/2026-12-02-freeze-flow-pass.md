# Freeze — movement powers the party

User direction: full-width bottom equalizer; no blocking stop/recovery panel for ordinary movement; reduced earnings for poor freezes; remove ill-fitting hat and improve hands; movement should drive overhead spotlights and a visibly moving disco ball.

## Chosen design

- Keep the real camera and actual hands visible. Replace bulky imitation gloves with small wrist lights and short luminous ribbons. Remove hats and their setting entirely.
- A real-audio64-bar equalizer spans the entire bottom edge. Personal coins/meter sit above the strip. Shared disco progress stays compact. The scene receives motion before any text does: faster hand/body movement sweeps overhead beams, lifts their brightness, spins the mirror ball faster and releases a bounded sparkle burst.
- During music stops, keep the camera unobstructed. Each player starts with a potential2-coin freeze bonus. Sustained confirmed movement drains its light smoothly: full/partial/depleted yields2/1/0 coins. Never subtract banked coins. Dance still earns at most1; five cycles still cap each person at15.
- Initial provisional quality rule: loss=1.75×confirmed movement fraction of the judged hold. Effective quality≥.8 earns2, ≥.35 earns1, otherwise0. Missing observation time cannot count as stillness. Settling grace remains.6s. The next dance gives a fresh bonus.
- Partial tracking gaps affect that person's earning potential, not everybody's music or clock. Valid visible upper-body movement can power dance lights/earnings even if a foot briefly leaves view; a full freeze still needs the judged body in view. In co-op, the tracked partner continues independently.
- Only sustained loss of every body pauses the party after1.2s, with a small edge prompt. Return after.35s of valid framing. No central panel/countdown. Manual pause remains explicit. Fullscreen gaps discard time and preserve prior penalties.
- Settlement waits for final samples but is bounded to.3s beyond the hold end; an absent player cannot stall the partner or earn an unobserved bonus.
- Store new partial-coin facts under `freeze-flow-coins-v2`, preserve v1/legacy history and badges, and retain comparable5/10/15 goals for both coin variants.

## Build and evidence

1. Add failing rule tests for2/1/0 rewards, jitter/grace, delayed samples, invalid-seat independence, bounded absence settlement, pause fairness and legacy/v2 persistence.
2. Implement sample-time exposure/quality and phase-specific validity; distinguish tracked torso presence from full-freeze confidence. Keep stale-input fences and no catch-up rewards.
3. Replace the scene/overlay with motion-powered light rigs, wrist ribbons and the edge-to-edge equalizer. Cache HUD nodes, bound shader/mesh/particle work, respect reduced motion and low graphics.
4. Run pure checks/build and actual runtime solo/co-op tests: ordinary waving/partial occlusion never opens a central blocker; progressively smaller freeze bonuses; body-loss safe pause; independent partner; fullscreen/manual pause; results/replay/history. Inspect screenshots and consecutive motion frames. Reuse recorded-audio and current-release scene regression checks where affected.

This is an iteration for household review, not a claim of higher child engagement or physical-device FPS. No deployment/production changes.
