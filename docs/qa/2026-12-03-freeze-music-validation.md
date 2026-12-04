# Freeze music build — validation, 3 December 2026

## Implemented

User approved faster original music and three audition candidates. MOON Afterglow now uses128/134/140/146/152 BPM in the five dance sections, with increasing percussion density and later fills. Round durations and scoring are unchanged. Existing explicit soundtrack preferences are retained; choose MOON Afterglow to hear the build.

The dance-only incremental scheduler preserves the next unscheduled note when tempo changes and skips missed time without a catch-up burst. Each dance opening queues its downbeat synchronously. Quick pause/fullscreen returns use a fresh synth segment bus so old queued voices remain disconnected. Other themes keep their original scheduler and beat charts.

Three optional Tricks & Traps CC0 excerpts are selectable at their natural tempo: Ascend130, The Lab144 and Vessel of Eternity150 BPM. The original remains the default for users without a saved choice. No recording playback-rate changes. The short loops total about1.25MiB; they decode only when selected. Comparison is available at /music-review.html with native controls, one playing sample at a time and explicit Use in Freeze actions.

## Asset evidence

Direct creator listing and original WAV downloads succeeded after the search browser could not fetch the page. The listing explicitly links CC0. Source text and SHA256/cut metadata are saved under output/freeze-music-review/. Exact edits and links are in public/assets/music/CREDITS.md.16-bar excerpts begin32 bars into each source; they are level-adjusted with12ms edge fades and encoded stereo44.1kHz128kbps MP3. Pitch/tempo unchanged. No paid catalogue asset included.

## Checks

- RED/GREEN pure dance clock tests: five tempos, bounded/invalid round handling, incremental next-note timing, no burst after a long stall, downbeat reset and unchanged paused audio time. Existing groove/clock tests and full repository check/TypeScript pass.
- Independent review found15ms downbeat lead could be skipped by the25ms scheduler, and short gate reopen could expose queued old voices. Browser RED reproduced the missing immediate downbeat. Synchronous scheduling plus old-segment disconnect and applying tempo before gate resolve both; reviewer recheck found no remaining actionable finding.
- Browser music suite PASS: all three native samples decode/play and exclude one another; selecting The Lab persists its ID. Actual Web Audio kick-start calls verify an immediate opening beat at each of128/134/140/146/152 BPM. No frozen-phase kick scheduling; old segment buses disconnected; suspended clock held; old controller cannot alter/stop replacement cosmic session at132 BPM.
- Full authored five-cycle music round PASS with15 earned coins. Per-cycle diagnostic tempos saved; scoring unchanged. No page errors. Desktop/small comparison and actual fixture game screenshots/text inspected.
- Existing recorded-audio lifecycle suite expanded to all five recordings PASS: decoded duration, playbackRate1 even after round changes, Freeze silence, dance return, native audio suspend/resume, Stage teardown and superseded-session cleanup.
- Full solo/co-op flow suite PASS with14 solo coins and12/14 independent co-op scores, missing-partner continuity, partial bonuses, saved history/badges and replay; no page errors. Native fullscreen/F/manual pause/quick return lifecycle PASS;16 camera uploads for16 fresh fixture frames.
- Final Vite production build passes with existing worker externalization/large-chunk notices.621 source/tool/public/package files match /private/tmp/freeze-party-dev; whitespace check passes.

- Final built comparison page check PASS: all three desktop players fit the first screen; small landscape audio access and optional soundtrack selection work. Layout fixture disables automatic fullscreen; native fullscreen is covered separately above. Final comparison/settings screenshots inspected. Standard web-game action client PASS; home screenshot and text state inspected.

Built preview: http://127.0.0.1:5184/?review=freeze-music-dec03 . Compare: http://127.0.0.1:5184/music-review.html .

## Limits

Browser game camera/landmarks are synthetic fixtures, not physical-camera accuracy tests. Automated audio scheduling/decoding is not a musical taste or listening-quality verdict. User audition is required to choose the preferred new recording; final tablet/TV audio latency, comfort and music preference remain household checks. No commit, merge or deployment.
