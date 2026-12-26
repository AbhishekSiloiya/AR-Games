# Lawn Tennis — UX, Visual Concept & Game Plan

Complete design, architecture, audio, full-body mapping, scoring, and phased build plan for **Game 2** of **Air Racket Games** (`src/racket-games/tennis/`).

> **Key product direction:** Unlike Table Tennis V2 (which supports a physical paddle), **Lawn Tennis is full-body arcade tennis (Wii Sports / Mario Tennis feel)** — **no physical racket needed**. Players see **full rigged 3D characters** on both sides (never floating rackets), mapped to the player's **hands, arms, torso, and legs**, with automatic **kid-to-adult scaling**, **Singles & Doubles**, **real 3-set / 5-set scoring**, **adaptive music**, **selectable courts**, and a **Pro mode**.

---

## 1. Visual Concept & Selectable Courts

Four distinct venues change **lighting, atmosphere, ball-bounce VFX/SFX, AND real physics** (`SPORT_PHYSICS.tennis` + surface modifier):

| Court | Visual Inspiration | Speed | Bounce Height | Spin Grip | VFX & Audio Flavor |
| --- | --- | --- | --- | --- | --- |
| **Championship Grass** | Sunlit Wimbledon-style striped emerald lawn, royal purple & forest-green walls, timber clubhouse | **Fast** (`drag 0.24`) | **Low & skidding** (`restitution 0.68`) | Medium (`0.85×`) | Soft grass thud, faint chalk/turf puff, polite crowd gasps |
| **Parisian Red Clay** | Terracotta clay court, deep green curved walls, climbing ivy, golden-hour light | **Slow–Medium** (`drag 0.34`) | **High & kicking** (`restitution 0.80`) | **High** (`1.30×`) | Gritty slide bounce, terracotta dust puff, warm acoustic-guitar energy |
| **Blue Hard Court** | Royal-blue inner court, slate-teal apron, sleek daylight wood-and-glass stadium | **Medium–Fast** (`drag 0.28`) | **True & even** (`restitution 0.76`) | Balanced (`1.00×`) | Crisp hollow smack, cyan impact ring, bright arcade synth groove |
| **Night Finals Arena** | Floodlit cobalt court, twilight sky, sweeping stadium towers, strong character rim lights | **Fast** (`drag 0.26`) | **True & snappy** (`restitution 0.78`) | High (`1.12×`) | Punchy stadium echo, golden serve ribbons, high-intensity finals beat |

Concept renders generated in this session:
- Grass (Singles): `/Users/abhisheksiloiya/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/2824dffc-c337-499a-8c50-fd89a7aff9cb/lawn_tennis_championship_concept_v2_1798240731260.jpg`
- Red Clay (Doubles 2v2): `/Users/abhisheksiloiya/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/2824dffc-c337-499a-8c50-fd89a7aff9cb/tennis_doubles_clay_court_1798240684572.jpg`
- Blue Hard Court (Singles): `/Users/abhisheksiloiya/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/2824dffc-c337-499a-8c50-fd89a7aff9cb/arcade_lawn_tennis_concept_1798240684490.jpg`
- Night Finals Stadium (Pro Serve): `/Users/abhisheksiloiya/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/2824dffc-c337-499a-8c50-fd89a7aff9cb/lawn_tennis_pro_finals_stadium_1798240683857.jpg`

---

## 2. Characters (Both Sides — Full 3D, No Floating Rackets)

Reuses our **3 verified, sole-grounded, rigged 3D characters** from `src/character-registry.ts` (attached virtual tennis racket mesh on existing `hand_r` / `hand_l` sockets + court outfit tinting):

| Character | Play Style Flair (Visual Only — Fair Balance) | Palette | Verified GLB & Clips |
| --- | --- | --- | --- |
| **Rizzquake** | Power server / big reach stance, golden *Spark Stomp* ace ring | Lime `#78A627` / Purple `#55297A` / Gold `#F2C033` | `rizzquake.glb` (`2.54 MB`, 6 clips, 9 sockets) |
| **Kip** | Quick mover / crisp cyan *Slipstream* sprint ribbon | Teal `#219F9B` / Deep Teal `#125D62` / Orange `#E98943` | `kip/character.glb` (`2.60 MB`, 7 clips, 9 sockets) |
| **Sway** | Stylish groove / coral-lilac *Afterbeat* rally celebration | Coral `#EA927C` / Lilac `#A58BC4` / Cream `#F6E4C5` | `sway/character.glb` (`3.15 MB`, 7 clips, 9 sockets) |

- **Opponent choice:** Player picks **their own avatar** AND picks **who plays across the net** (or random rival ladder in Championship mode).
- **Doubles note (honest asset status):** Until a 4th unique rigged GLB is authored, a 2v2 match with 4 characters reuses one cast member with a clearly distinct **team kit / jersey tint** (e.g. crisp white/navy or gold/emerald alternate) so every player on court is unmistakable at TV distance.
- **Keep gameplay fair:** In competitive & Pro modes, character flair/particles are visual celebration only (no unfair hidden speed buffs). Optional later arcade power-ups can be a toggle.

---

## 3. Scenes & Player Engagement Loop

1. **Scene 1 — Arcade Lobby & Court Showcase**
   - Full-bleed live animated court background switching immediately as you click **Grass / Clay / Hard / Night**.
   - Quick toggles: **Singles / Doubles**, **Speed (Chill / Club / Pro)**, **Format (Quick Tiebreak / 1 Set / Best of 3 / Best of 5)**, **Music track**.
2. **Scene 2 — Character & Matchup Picker**
   - Pick **You** (and **Partner** in Doubles) vs. **Opponent(s)**.
   - Separate preview vs. equipped state (reusing Phase 4 `selectedId` / `confirmedId` pattern) with live character idle/entrance waves and racket twirls!
3. **Scene 3 — Full-Body Camera Setup & Kid/Adult Auto-Calibration**
   - Live mirrored preview with simple floor/torso silhouette guide.
   - **One-time 2-second ready pose:** detects standing height, shoulder span, hip center, and ankle line automatically — works seamlessly for a **7-year-old kid** or a **tall adult** without menus or height sliders!
   - Select **Left / Right hand** (tap or raise paddle hand for 1 s).
   - **Safety check banner:** quick reminder to keep arm's-length clearance around walls, lamps, and TVs.
4. **Scene 4 — Pre-Serve Walk-In & Match Card**
   - Broadcast fly-in camera pan (skippable / shortened on replay), short crowd swell, scoreboard intro (*"Rizzquake vs Kip · Best of 3 · Centre Grass"*).
   - Clear serve-side indicator (`DEUCE COURT` / `AD COURT`) and target service box highlight on the ground!
5. **Scene 5 — Live Rally Gameplay (Core Loop)**
   - **Serve:** Raise off-hand to toss ball → swing dominant arm at peak for flat, topspin, or slice serve (golden flash for perfect-timing power serve!).
   - **Footwork & Positioning:** Lean/side-step moves your 3D character laterally along the baseline; knee-bend + quick step triggers a crisp **split-step / dive-reach** animation.
   - **Groundstrokes & Volleys:** Forehand, Backhand (cross-body swing), Slice (downward chop), Topspin (upward whip), Lob (high arc lift), and **Overhead Smash** (high incoming ball!).
   - **Charge & Highlights:** 3 clean rally hits charge a **Championship Power Shot** (golden trail + dramatic hit-stop + crowd roar — disabled visually when `prefers-reduced-motion` is on).
6. **Scene 6 — Point Call, Changeover & Set Break**
   - Umpire call + crisp top-center toast (`"15 – 0!"`, `"DEUCE"`, `"BREAK POINT!"`, `"GAME & FIRST SET!"`).
   - Brief animated **character reaction** (`Celebrate` vs `Recover`) — zero long unskippable cutscenes!
   - Quick water/breath breather between sets with stats snapshot (winners, aces, max rally, return %).
7. **Scene 7 — Trophy Ceremony, Stats & Instant Rematch**
   - Winning character(s) celebrate on the court podium with confetti bursts.
   - Full match scorecard (sets, games, aces, winners, unforced errors, longest rally, kid/adult reach grade).
   - Unlocks new **Racket Skins, Team Kits & Courts** (`air.racket.tennis.progress.v1`).
   - One-tap **Rematch**, **Switch Court**, **Next Rival**, or **Back to Hub**.

---

## 4. Doubles Mode Design (2v2)

MediaPipe `pose.worker.ts` already supports **`numPoses: 2`**. We offer **3 seamless ways to play**:
1. **Singles (1v1):** You vs. AI Rival (full baseline coverage).
2. **Solo Doubles (1 Human + AI Partner vs. 2 AI Rivals):** Your AI partner automatically covers the **net/opposite lane** (poaches high balls, gives you a crisp high-five animation after big points!).
3. **Local Co-op Doubles (2 Humans vs. 2 AI Rivals):** Two players stand **side-by-side** in the living room camera view (`Player 1` = left half, `Player 2` = right half, with a subtle floor zone check so they don't accidentally swap IDs mid-rally!).
   - **Anti-swap tracking:** Sort detected players strictly by smoothed hip-X lane + minimum separation margin.
   - **Shared safety:** Wider camera check ensures both players' upper bodies and legs stay visible with shoulder-space warning.
   - **Adaptive camera pullback:** In Doubles, widen the broadcast FOV slightly so both near players, the net doubles alleys, and all 4 avatars stay crisp and readable on TV.

---

## 5. Full-Body Mapping & Kid-to-Adult Scaling (No Physical Racket!)

Unlike Table Tennis V2 (upper-body + optional physical paddle), Lawn Tennis maps **Hands + Arms + Torso + Legs**:

| Body Signal | MediaPipe Landmarks | In-Game Action | Kid-to-Adult Fairness |
| --- | --- | --- | --- |
| **Dominant wrist/elbow** | `11/12`, `13/14`, `15/16` | Forehand, backhand, slice, topspin, serve swing, smash | Swing speed normalized by **arm length / shoulder span** so smaller arms generate full power cleanly! |
| **Off-hand wrist** | Opposite `15/16` | Ball toss for serve + optional balance pose | Relative to own shoulder height (not fixed screen Y!) |
| **Torso / hip center** | Midpoint of `23/24` | Lateral baseline/net character movement | Step travel normalized by **hip-to-shoulder height** (`scaleFactor`) — a small step for a kid moves just as far on court as an adult's stride! |
| **Shoulder twist** | Depth/angle of `11` vs `12` | Cross-court vs. down-the-line shot direction | Direction bias + gentle arcade assist (tighter in Pro!) |
| **Knees & ankles** | `25/26`, `27/28` | Athletic crouch / split-step readiness + jump serve / overhead smash | Jump trigger checks **relative vertical rise vs. calibrated hip baseline** (works if a kid hops 10 cm or an adult hops 25 cm!) |
| **Graceful fallback** | If knees/ankles clip in a tight room | Playable **Upper-Body Assist** activates smoothly (auto-footwork toward the ball + warning pill) instead of hard-blocking play! | Critical for smaller living rooms & laptop webcams! |

---

## 6. Match Scoring, Formats & Difficulty (Including Pro Mode)

### Match Formats
| Format | Scoring Rules | Approx. Length | Best For |
| --- | --- | --- | --- |
| **Practice Rally** | Endless cooperative rallies + target zones (no faults) | Open-ended | Warm-up & learning spin |
| **Quick Match (Arcade)** | First to **4 games** (or 1st-to-7 tiebreak at 3–3) | 3–5 min | Families & fast sessions |
| **Championship (Best of 3)** | Real tennis: `0 / 15 / 30 / 40 / Deuce / Ad`, 6 games/set, **7-pt tiebreak at 6–6**, optional 10-pt Match Tiebreak for Set 3 | 10–18 min | Real match drama |
| **Grand Slam (Best of 5)** | Full real scoring, 6 games/set, 7-pt tiebreak (or 10-pt final set tiebreak), set-break breathers | 20–35 min | Serious TV sessions & tournaments |

### Speed & Complexity Modes (including Table-Tennis-Style Pro!)
| Setting | Chill (Kids / New) | Club (Standard Arcade) | **Pro Mode (Fast & Tactical)** |
| --- | --- | --- | --- |
| Ball speed multiplier | `0.80×` | `1.00×` | **`1.28×`** (faster rallies & scorching serves!) |
| Timing window (`startup / active / recovery`) | `60 / 240 / 220 ms` | `70 / 190 / 260 ms` | **`65 / 135 / 240 ms`** (rewards clean timing!) |
| Minimum swing speed | `0.65` | `0.90` | **`1.15`** (no lazy wrist bumps!) |
| Spin & slice complexity | Gentle auto-arc | Full topspin / slice | **Heavy Magnus dip, kick serves, tight net-cord faults, real out-of-bounds lines!** |
| Footwork & aim assist | Strong lateral assist | Balanced assist | **Low assist — real leg movement & shoulder angle steer shots!** |
| Faults & 2nd Serve | Forgiving (1st bounce stays in) | Net faults + 2nd serve | **Strict 2-serve faults, real double faults, challenge-worthy close lines!** |
| AI Rival Intelligence | Plays center, readable lobs | Alternates corners | **Serves wide, mixes slice/drop shots, rushes net on short balls, defends lobs!** |

---

## 7. Music & Dynamic Sound Design

Reusing our verified **CC0 audio assets** (`public/assets/music/*.mp3` + Kenney SFX) and **procedural music engine** (`src/audio.ts` + **`MAX_SFX_VOICES = 8`** priority cap):

- **Court-matched soundtrack picker** (with toggle for **Procedural Dynamic Mix / Looping MP3 / Crowd Only / Off**):
  - **Grass:** Bright crisp synth-pop procedural mix (`118 BPM`) — classy daytime energy.
  - **Red Clay:** Warm groovy `funky-disco.mp3` (or relaxed Latin-inspired procedural groove).
  - **Blue Hard Court:** High-energy `city-loop.mp3` / upbeat arcade drive.
  - **Night Finals:** Electric `ascend-loop.mp3` (`130 BPM`) → steps up intensity on Deuce / Break Point / Set Point!
- **Dynamic intensity scaling:** `music.intensity()` rises with rally count (layers enter at 4 hits, 8 hits, and **Match Point!**), and ducks cleanly under chair umpire calls (`say(...)`).
- **Distinct court SFX:**
  - Grass bounce (soft low thud), Clay bounce (gritty filtered crunch), Hard bounce (crisp pop), Night stadium (subtle slap echo).
  - Distinct string hits: clean drive, topspin whip, slice hiss, overhead smash boom, golden power crack, net cord twang.
  - Crowd swell after long rallies (`6+` hits), gasps on net faults, roaring cheer on Aces & Set wins.
- **Audio safety:** Unlocks only on user gesture, pauses cleanly on tab hide / pause, `stopAllSfx()` clears lingering voices on exit, every sound has a crisp visual cue equivalent.

---

## 8. Phased Implementation Roadmap (6 Safe PRs → `release/racket-games`)

| Phase | Scope | Key Files | Exit Gate |
| --- | --- | --- | --- |
| **Phase 0 — Shared Core Sync** | Port `sport-contract.ts`, `audio-voices.ts`, upgraded `sport-juice.ts`, `CHARACTER_BUDGET`, `?perf=1`, `mergeBoxes()`, and Phase 3 HUD rules from `origin/master` into `release/racket-games`. | `src/racket-games/shared/*` | Existing Table Tennis V2 passes all unit, pixel-worker & smoke checks |
| **Phase 1 — Tennis Rules & Scoring Engine** | Pure TS module: `0/15/30/40/Deuce/Ad`, tiebreaks, 1/3/5-set formats, doubles server rotation, **4 surface physics profiles**, Chill/Club/**Pro** multipliers, `createSweptContactGate()`. | `src/racket-games/tennis/tennis-rules.ts` + `.test.ts` | 100% deterministic unit tests covering deuce, tiebreaks, faults, surfaces & doubles rotation |
| **Phase 2 — Full-Body Kid-to-Adult Mapping** | Upper + lower body mapper (`sport-input.ts` + leg stride / hip baseline / jump-serve / auto-height normalizer + tight-room upper-body fallback) + 2-player lane anti-swap tracking (`numPoses: 2`). | `src/racket-games/tennis/tennis-motion.ts` + `.test.ts` | Synthetic kid-scale vs adult-scale tests + 2-player lane separation + 1.1 s recovery |
| **Phase 3 — 3D Characters & 4 Courts** | Load `Rizzquake` / `Kip` / `Sway` rigged GLBs via `character-actor.ts`, attach virtual tennis racket mesh to `hand_r` / `hand_l`, build Grass / Clay / Hard / Night arenas with `scene.postFx?.(false)` and merged static crowd/stands. | `tennis-arena.ts`, `tennis-actor.ts`, `tennis-tool.ts` | Draw calls `≤ 90`, `0` late shader compiles, sole grounding `±0.01 m`, smooth animations |
| **Phase 4 — HUD, Lobby, Music & Doubles UX** | Scene 1–7 flow, live court & character selector, Phase 3 HUD (`≥ 4.5:1` contrast, `0` blur, `≥ 75%` clear center on 4 viewports), dynamic music + umpire cues + 8-voice SFX cap, `air.racket.tennis.*` locker & progression. | `tennis-hud.ts/.css`, `tennis-proof.tsx`, `tennis-audio.ts`, `tennis-progression.ts` | 4-viewport responsive & contrast audit PASS + reduced-motion PASS + `0` lingering SFX |
| **Phase 5 — E2E QA, Security & Hardware Playtest** | Playwright singles + doubles + Pro mode + court switching + set completion tests, CI/Vercel deploy to `air-racket-games.vercel.app`, `?perf=1` 10-min tablet → TV run, real kid + adult playtest! | `tools/test-lawn-tennis.mjs` | CI green, `/commit.txt` matched, `≥ 30 fps` warm tablet, sofa-distance check |

### Guardrails Carried Over From `NEXT-GAMES-PLAYBOOK.md`
- **Performance:** `scene.postFx?.(false)`, `mergeBoxes()`/`mergeColoredBoxes()`, `≤ 90` draw calls, `≤ 50 ms` worst frame spike, `0` orphan nodes across 3 consecutive matches, lazy dynamic `import()`.
- **Security & Privacy:** camera strictly on explicit setup click, **100% on-device** pose processing, zero uploaded footage, guaranteed track/worker teardown, defensive `localStorage` validation (`air.racket.tennis.*`), no `innerHTML` injection with untrusted data, least-privilege CI/Vercel pipeline.
- **Honest scope:** no fake claims of 3D character clothes we haven't modeled; kit tints keep 2v2 distinct while maintaining our `≤ 5 MB` GLB budget; keep **Pro** mode fun and fair with zero pay-to-win stats.
