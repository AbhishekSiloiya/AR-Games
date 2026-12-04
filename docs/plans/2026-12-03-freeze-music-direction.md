# Freeze music direction and audition shortlist

Research date: 3 December 2026. The user approved this recommendation and the music pass is now implemented for local preview. Baseline/research findings below predate implementation; implementation evidence is recorded in docs/qa/2026-12-03-freeze-music-validation.md. Musical preference remains for user audition.

## Baseline before this music pass

- src/club-groove.ts fixes the original dance mix at126 BPM.
- src/dance-music.ts starts it at.9 intensity; the present Freeze game gates it by dance/freeze but never increases tempo by cycle.
- Three choices exist: original MOON Afterglow, Fupi's Funky Disco and wipics' City Loop. The two recordings loop at their natural rate; decoded buffers are cached and session-owned.

## Recommended experience

Five dance sections at128 /134 /140 /146 /152 BPM, as a provisional household-playtest target. Change tempo at each dance return; maintain a stable beat within a short dance section. Add percussion density, syncopated bass and short fills as rounds progress. Keep volume stable and preserve the abrupt silence that signals Freeze. Scoring duration and movement tolerance stay independent of musical tempo.

For a more contemporary direction, audition playful UK garage, Jersey club and bright future-bass instrumentals. These are creative directions, not a verified claim about current youth popularity. Keep hooks immediate enough for6–9 second dance sections; a long atmospheric intro is unsuitable.

## Concrete candidates

| Candidate | Listed tempo | Source/licensing evidence | Status |
| --- | --- | --- | --- |
| Ascend — Tricks & Traps |130 BPM | Creator's Free Rhythm Game Music Pack1 lists CC0 | Audition candidate |
| The Lab — Tricks & Traps |144 BPM | Same CC0 pack | Audition candidate |
| Vessel of Eternity — Tricks & Traps |150 BPM | Same CC0 pack | Audition candidate |
| Jersey Club — Envato item SSKE8WH | Not verified | Paid catalogue candidate; acquire and retain applicable game-project license before integration | Audition candidate |
| Contribute — Alex-Productions | Not verified | OnSound explicitly lists Apps/Video Games under BUSINESS license; free social/video permission does not cover embedding in this game | Audition candidate |

Sources:
- https://opengameart.org/content/free-rhythm-game-music-pack-1 — creator-listed names, BPM and CC0 (verified from indexed creator-page content; direct page fetch unavailable).
- https://creativecommons.org/publicdomain/zero/1.0/ — CC0 permits copying, adaptation and commercial distribution; retain creator/source evidence with any imported file.
- https://elements.envato.com/jersey-club-SSKE8WH — paid Jersey club candidate.
- https://onsound.eu/track/contribute/ — future bass track and explicit game/app BUSINESS license scope.

## Implementation implications for the next music pass

1. Original sequencer can change tempo cleanly without changing pitch. Preserve an incremental next-note timestamp: changing BPM in the existing start + step*stepLength calculation would rebase already elapsed time and could skip/catch up notes. Scope runtime tempo to the round-owned dance session; shared beat-chart games must stay unchanged.
2. Recorded-track acceleration needs either pitch-preserving processing or authored tempo versions. Simply increasing AudioBufferSourceNode.playbackRate changes pitch. Select a natural-tempo loop or tempo-labelled pre-rendered variants for the first production pass.
3. Audition short representative sections for bass, hook, vocals/samples, loop seams and repeated hard stops. Do not infer musical suitability or family suitability from catalogue tags alone.
4. Verify beat continuity, each dance return, pause/fullscreen, optional recording fallback, stale-session cleanup, equalizer response, household preference and tablet audio performance before promoting music changes.

## Approved implementation

User approved the recommendation. Implement the original five-round build with an isolated incremental dance clock, richer late-round percussion and a downbeat at each dance return. Preserve other game clocks and old soundtrack selections. Import three CC0 short loops as opt-in choices and provide a compact native-audio comparison page. Record source URLs, hashes and exact edits in music credits. Verify incremental tempo and no catch-up in pure tests, actual audio scheduling/recording lifecycle in the browser, full Freeze scores/pause/fullscreen and comparison-page playback/layout; independent read-only review before handoff. No paid purchase or deployment.
