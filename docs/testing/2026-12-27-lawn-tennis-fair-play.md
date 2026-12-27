# Lawn Tennis — 7.5/10 experience candidate
**Date:** 27 December 2026 · **Baseline:** `021f1ad29440cf09c00e67a419ea85d15b35aa8b` · **Scope:** Racket Games Lawn Tennis V2. User-rated objective is 7.5/10; this is a release candidate, not a measured human experience rating.

## What changes in play

- **Fair points:** actual first ground contact decides in/out and diagonal service box legality, at every difficulty; outer doubles alleys are legal only in doubles and not for serves. Both net directions work. An airborne out or wrong-side first landing cannot earn the hitter a winner. A legal unreturned ball earns the point; normal rally volleys are possible. First service fault retries, second awards a point to the receiver. Arcade simplifications: net-clipped serves are faults (not full ITF let handling); a premature receive gesture is ignored while a serve is airborne. Direct serve is an optional arcade shortcut.
- **Racket control:** measured current/previous world-space rendered racket-head coordinates are used in the browser; bounded relative swept sphere (`0.275m` hoop radius + `0.16m` ball radius + `0.12/0.32/0.48m` Pro/Club/Chill assist); no user contact from the old 3–5m body envelope. This is a spherical approximation, not an oriented string-bed solver. Strokes expire by wall clock, missing tracking freezes the rally, and implausible head jumps rebase rather than collide. An accepted hit starts at the swept contact position; post-contact animation starts in the through-swing.
- **Continuous ball:** the launch solver uses the same drag and spin integrator as actual play, iteratively targets landing and lengthens arcs for net clearance. The rival moves toward the projected landing/contact and returns the existing ball from its rendered racket envelope. AI and player use the same basic ballistic path. Speed display reports simulated launch velocity rather than a fabricated gesture-speed formula. Player power and practice credit occur on legal landing.
- **First minute:** prominent mobile-visible Quick Play, Chill singles, three legal warm-up returns with real rival feeds and optional Skip, then first-to-seven win-by-two numeric scoring. Traditional 4-game set, BO3/BO5 and practice modes remain. Warm-up progress is separate from match points. The HUD signals real contact proximity with a ring, has labelled score columns, and a readable WebGL fallback. Simulator no longer shows an empty camera preview.
- **Doubles:** human slots are looked up by slot ID, separate per-player handedness, only assigned human can serve, both players must remain visible in distinct lanes; lost pose/source changes rebase. Both rivals can intercept. Two-human doubles remains explicitly experimental pending a physical two-person playtest. Identity through crossing/occlusion is not guaranteed.

## Release gates and tests

- `npm run check:racket-games`: existing sport and isolated-storage checks + **369** indexed deterministic fair-play cases at 30/60/120 Hz. Includes both directions, 4 surfaces, 3 difficulties, wide/long out, service boxes/deuce-ad, first/double faults, legal doubles alley, ghost contacts, legal volley vs blocked service volley, continuation from actual contact, co-op slot isolation, measured landing trajectory and quick seven-point deuce.
- `npm run check`: existing broader project regression checks and TypeScript.
- `npm run build:racket-games`: locked project build.
- `tools/test-racket-games-smoke.mjs`: Table Tennis V2 built browser smoke/regressions.
- `tools/test-lawn-tennis.mjs`: four courts/four athletes, singles and AI doubles, Pro, pause/resume, persistence, mobile viewport and zero browser errors.
- `tools/test-lawn-tennis-fair-play.mjs`: browser input driver reads snapshots and sends simulator pointer movements; no state mutation during the real three-return warm-up, with a rival return required. Separate deliberate deterministic flight injections test invalid point, legal point, 7–1 final score and actual HUD. Synthetic camera stream checks loss freeze and reacquisition, plus a pose-controlled serve. Mobile CTA remains above fold; denied WebGL produces readable fallback. Added to build CI. The synthetic source is not a physical camera; injected ball flights are not evidence of winning a human match.

## What remains before we can honestly claim 7.5/10

On the user's real camera / TV, test two right-handed and two left-handed players of different heights, Chill and Club first; 10 minutes each. Target >=95% of deliberately aligned strokes, <2% false positives, p95 capture-to-visible-contact feedback <120ms, 20/20 no bad points or phantom tracking shots, 3 legal warm-up returns with minimal coaching, stable gameplay without tracking-loss score changes. Test supported target hardware/lighting and 2-person co-op independently. Review camera placement, ball/readability, audio and handheld control feel. No human performance score, physical camera results, device latency or Wii parity claim is made here.

## Rollback

Release-only changes are scoped to this game's UI/controller/tracking, test tools, and opt-in `CourtBounds.fullCourtGround` behavior in shared ballistics. Old Table Tennis and other sports keep existing bounds and net behavior. Revert this merge if regression found; previous stable deployment is Table Tennis release `021f1ad`.
