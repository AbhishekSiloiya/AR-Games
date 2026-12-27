# Table Tennis V2 — Fair Play / Rally Feel

## Scope
A focused release against the public Racket Games Table Tennis V2, not the legacy Table Tennis prototype or Lawn Tennis. Prior production revision: `207b3ca1e9f1839889a921ec385ab2c739fca3f4`.

## Changes
- Match points require a simulated legal far-court bounce. A long shot, wrong-side bounce, invalid serve, missing flight state or net fault cannot be counted as a winner. Arcade shot credit is pending until legal landing.
- Shared blade geometry supplies a bounded swept collision envelope: 0.426 blade radius + 0.14 ball radius + 0.045 tolerance. The launch begins at swept contact, not the frame end. The model remains a bounded sphere approximation, not an oriented slab.
- Camera reuse does not repeat a swept displacement. Lost/reacquired tracking and hand/racket source changes rebase the collider. A measured swing can persist briefly (at most 50 ms) at its actual centre, not as an extrapolated paddle. The match clock stops while the tracked player is invalid.
- Rival returns originate at the actual ball position after a legal bounce; the opposing shot still follows an authored inbound arc. Easy/practice launch assistance tries slower legal trajectories instead of rewarding invalid balls.
- Quick Play is the primary lobby action. The optional warm-up requires three legal returns from the rival, with an explicit skip. The score distinguishes match points from skill score. Unsupported WebGL startup produces a clear recovery message.

## Verification
`npm ci`, `npm run check:racket-games`, `npm run check`, `npm run build:racket-games`. With the built site served, run the existing `tools/test-racket-games-smoke.mjs` using a configured Playwright/Chromium driver. This now verifies warm-up, legal-vs-illegal rally score, HUD consistency and no-WebGL recovery in the browser, in addition to catalog, first input and pause. Unit regressions cover 30/60/120 Hz, legal winners, no-bounce faults, wrong-side bounce, invalid serve, duplicate scoring, and tracking rebase.

## Remaining physical release gates
- Real camera gameplay: both hands, children/adults, distance, occlusion, physical racket, 30/60Hz input and lighting.
- Real TV/controller latency and frame pacing; judge rally feel, narrow contact tolerance and hit audio physically.
- Fully unified inbound/outbound physics, precise oriented face contact, more deliberate blocks, and expressive character animation are later work. No claim of Wii parity from synthetic tests.
