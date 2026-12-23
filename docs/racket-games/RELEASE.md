# Foundation release · 23 December 2026

Baseline: `ae299a0`. Branch: `feature/racket-games`. Separate Vercel project: `air-racket-games` (`prj_mNuQH2aa6vkoFRbnxMriAVWGgCnv`). Original MOON production is not promoted or reconfigured.

## Verified locally

- Existing `npm run check` passes, including TypeScript.
- `npm run check:racket-games` passes copied motion, recovery, settings, stage, progression and physics tests plus import/storage isolation checks.
- `npm run build:racket-games` passes. Existing PlayCanvas worker externalization and large-chunk warnings remain.
- `tools/test-racket-games.mjs` passes catalog desktop/mobile, unset handedness, left hand-raise setup, dominant/non-dominant mapping, off-hand toss and serve, stationary-paddle rejection, right-hand switching, compact loss/recovery, mobile landscape, First-to-5 victory, visible feedback, Stage 2 backhand/Ace and unlock persistence. Synthetic camera/landmarks are used.
- Screenshots of catalog, lobby, gameplay, compact recovery, mobile landscape and results inspected under `output/playwright/racket-games/` (not committed).
- Standard develop-web-game client runs successfully on the V2 simulator lobby. Used a temporary copy with the installed Playwright import and existing Chrome executable because the skill client's default module/browser paths are unavailable.
- Diff against baseline confirms original table-tennis source, shared engine and main suite source unchanged.

## Still required

Physical-racket detector and observation adapter are not implemented. Real-camera MacBook/tablet/TV acceptance, latency and warm performance measurements remain. Lawn tennis, squash and golf are planned only. Public deployment status is recorded after publication, separately from local proof.

## Rollback

This is a new independent site. Roll back later changes to this foundation release's deployment/commit; the original MOON table tennis remains available throughout. No server data migration exists. V2 preferences use their own local-storage namespace.

## Drive

AR Games / Racket Games: https://drive.google.com/drive/folders/1lRX_mt6u6cKa2ti9pBXsrI3UG29KgnAe
Contains guidelines, plan, catalog, physical-racket roadmap and per-game folders. Code remains authoritative in Git; the source ZIP is a point-in-time snapshot, not an independently maintained checkout.

## Publication

Initial source `37112f6` reached Vercel READY at `dpl_H7keZAnD6zA2VTcvoXZGeRbG7kS7` with public alias https://air-racket-games.vercel.app . The unauthenticated smoke check loaded the catalog, game lobby and all scene assets, then caught an inherited standalone simulator initialization omission. V2 now calls the shared simulator initializer on mount in `?sim`; the legacy prototype stays unchanged. Local mouse movement and pause smoke then passed. The corrected deployment and public smoke result are recorded in the follow-up publication note.

Reusable smoke command: `RACKET_GAMES_URL=https://air-racket-games.vercel.app node tools/test-racket-games-smoke.mjs`. It loads the catalog without authentication, follows the game link, starts the simulator, verifies paddle movement, pauses and checks browser errors. Default target is a local preview at port 4190. This does not validate real camera inference or physical-racket recognition.

Corrected source: `fab426c6c1ef572e5f98f71cf891ed57d02e3f85`. Deployment `dpl_64dXpjndGYzV4FmN1EJHGpuKydbP` is READY and assigned to https://air-racket-games.vercel.app . Its immutable URL is https://air-racket-games-kx9q7j4ze-abhishek-siloiyas-projects.vercel.app . Unauthenticated public smoke passed catalog/navigation, V2 asset load, actual simulator paddle movement, pause and console health. The full fixture gameplay suite and focused rules passed again after the simulator correction. This final note changes documentation only; the deployed application source is `fab426c`.

Drive source snapshot updated to `air-racket-games-fab426c.zip` and verified by returned metadata (82,468,179 bytes). Temporary QA servers and browser sessions closed. Real-camera recognition and physical-racket acceptance remain future work.

## Experimental physical-racket input · 23 December 2026

New branch `feature/racket-detection` from `0a5a813`. V2 now has an explicit physical-racket mode, three-second colored-face calibration, a mirrored tracking box, object-driven paddle coordinates and safe tracking-loss recovery. Hand controls and original MOON source are preserved. The tracker is a constrained appearance algorithm, not semantic recognition of arbitrary paddles. Hardware accuracy, black/edge-on faces, blur tolerance and warm tablet pacing remain unvalidated; see RACKET-DETECTION.md for the exact supported flow and limitations.

Validation: copied and new pixel/input rules, original full `npm run check` including TypeScript, V2 production build, existing hand-mode gameplay suite, real pixel-worker racket browser suite (including scored serve, missing-object freeze, both hands and cleanup), and simulator smoke pass. Develop-web-game client ran against the physical-mode lobby using the installed Playwright/Chrome paths in a temporary copy. Screenshots inspected at 1280×720 and 640×360. Existing PlayCanvas worker and chunk-size warnings remain. No model weights or extra ML dependencies were added. Public deployment evidence is recorded after publication.

Rollback application: `fab426c6c1ef572e5f98f71cf891ed57d02e3f85`, deployment `dpl_64dXpjndGYzV4FmN1EJHGpuKydbP`. Controller preference defaults to hand mode for existing users; no saved progress or legacy settings are migrated or cleared.

Physical-input application source `8e473698f499890f5dfb954b900b522c3d9d9a3e` deployed READY as `dpl_364HxHXRkyVgNMVHmmmLK1F9gyRr`, with public alias https://air-racket-games.vercel.app . Immutable deployment: https://air-racket-games-1f0f2bkd7-abhishek-siloiyas-projects.vercel.app . The deployed worker passed the same complete synthetic-camera physical-input fixture without authentication: calibration/no-face rejection, independent object movement, scored serve, missing-object freeze with sustained recovery, reacquisition, both hands, landscape, cleanup and preference persistence. Public screenshots inspected. This still does not establish real-racket recognition accuracy or tablet performance.

Drive plan/catalog/readme/release updated; source snapshot `air-racket-games-physical-8e47369.zip` verified by returned metadata (82,489,621 bytes). Original MOON source and production site remain unchanged. Final follow-up commit only records this publication evidence.
