# Freeze coin feedback refinement

Goal: make the existing approved dance-coin and fading Freeze bonus legible from a TV, independently for two players.

Design: enlarge the banked wallet and two pending bonus coins. Label pending coins “FREEZE BONUS” with a large +2/+1/+0. Confirmed, fresh wobble immediately turns that seat amber and says “HOLD STILL · BONUS MELTING”, even before crossing a whole-coin threshold. At each downward threshold, that player's coin drops/fades and a large local “−1 BONUS” cue explains the consequence. Tracking uncertainty instead says “STAY IN VIEW”; it never accuses a player of moving. Coin gains use a larger, longer local +1/+2 coin celebration plus wallet pulse. No central blocking panel, flashing strobe, banked-coin deduction, scoring threshold change or new currency. Reduced motion keeps static readable messages; paused feedback freezes with game time.

Implementation and checks:
1. RED/GREEN feedback tests for immediate confirmed wobble after grace, truthful zero/one/two bonus copy, tracking-vs-motion and independent player state. Keep score rules/history unchanged.
2. Update freeze-feedback.ts, freeze-hud.ts/css, and pass actual judged wobble from games/freeze.ts. Use pooled/cached nodes and bounded animations; cancel prior animations on reuse/disposal.
3. Browser regression from synthetic camera input: immediate warning before a lost coin, 2→1→0 with actual rules, clear earned coin animation, wallet unchanged while bonus melts, tracking uncertainty, independent second player, pause/resume/replay. Inspect desktop,640x360 and reduced-motion screenshots and error logs.
4. Run repository check, build, existing real-time flow/lifecycle tests and standard game action client. Record evidence in progress.md and QA notes; reopen fresh local preview. Physical-camera sensitivity/TV readability remain household acceptance.

Work stays in the existing authorized checkout; no commit, merge or deployment.
