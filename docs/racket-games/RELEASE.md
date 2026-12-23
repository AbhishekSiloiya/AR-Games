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
