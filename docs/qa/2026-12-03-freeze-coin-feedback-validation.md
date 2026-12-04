# Freeze coin feedback — 3 December 2026

## Requested outcome

Make collection larger and make the consequence of moving during Freeze unmistakable, while retaining the approved nonblocking game, personal scoring and earned wallet.

## Delivered behavior

- Larger banked wallet and two42–62px desktop pending coins, with an explicit FREEZE BONUS +2/+1/+0. Smaller landscape coins are34px.
- A large gold +1/+2 coin, COIN(S) BANKED caption and wallet pulse show actual awards. Amount-bearing events keep their visual priority when a badge is earned in the same step.
- Actual judged wobble immediately shows HOLD STILL · BONUS MELTING before the first whole coin is lost. Every downward threshold produces a local −1 BONUS, a falling/fading pending coin and a save-the-rest/fresh-chance caption. No banked balance is deducted.
- Tracking uncertainty gets STAY IN VIEW rather than movement blame. Only actual rule-quality reduction starts the movement warning and classifies motion loss; delayed grace samples and retained display warnings cannot invent penalties.
- Zero possible coins produces an empty earning meter. Countdown, settling grace, thresholds, score caps, stored results and detection tolerances are unchanged.
- Each player has separate state/cues. Small two-player landscape cues sit above/inside their own side, clear of pending coins. Pausing clears old movement warnings and pauses bounded animations; reuse/disposal cancels animations. Reduced motion keeps static readable messages.

## Verification

- RED/GREEN feedback regression: confirmed wobble before the integer threshold, no dance-level-motion blame, settling grace, separate seats, explicit zero/one/two copy and empty zero-coin meter.
- Focused browser suite PASS from actual fixture pose observations through motion/rules/HUD: immediate warning while2 remain;2→1→0; a banked coin stays safe; settling/noise; pause/resume without stale warning; +1 dance and +2 freeze collections; independent second-player bonus;640x360 non-overlap; tracking-specific copy; reduced motion and cleanup. No page errors. Latest screenshots/text inspected.
- Independent review identified two causal edges (delayed grace samples; retained warning incorrectly explaining an uncertainty-driven drop) and stale warning on resumed grace. Quality-drop guards and clearing only the transient display timer resolve these; reviewer recheck found no remaining actionable finding.
- Full repository check/TypeScript and Vite production build PASS. Existing worker externalization/large-bundle notices remain.614 source/tool/public/package files match the isolated runtime. Whitespace check passes.
- Full authored real-time solo/co-op flow suite PASS:14 solo coins and12/14 independent co-op results, partial freeze bonus, missing partner, camera recovery, manual/fullscreen return, saved v2 facts/badges, replay and complete cleanup with no page errors.
- Native fullscreen lifecycle PASS: actual entry/exit/F toggle, manual pause, moving return, frame-upload budget and cleanup;14 texture uploads for14 fresh fixture camera frames.
- Standard web-game action client PASS against the built preview; home screenshot/text reviewed separately from gameplay coverage.

## Test setup and limits

Canonical source remains in the AR Games workspace; dependencies and build runtime are in /private/tmp/freeze-party-dev. Camera/landmark scenes in screenshots are synthetic test fixtures and are not replacement character art. Initial browser attempts exposed a false settling warning and a zero-coin partially full meter, both fixed with regressions. Test-selector/timing issues were corrected; browser suites run sequentially after software-GPU contention disturbed one concurrent test. This is not evidence of physical-device performance.

Actual child movement sensitivity, camera accuracy, TV-distance readability, casting delay and warm tablet responsiveness still require household play. No commit, merge or deployment.

Built preview responds HTTP200: http://127.0.0.1:5184/?review=freeze-coins-dec03 .
