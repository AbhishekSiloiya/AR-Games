# GAME_VISUALS.md — Adaptive Visual & Rendering Rules for Air Racket Games

Adapted from the root `game_visual_guide.md` for **Air Games · Racket Club** (PlayCanvas `2.22` WebGL2, camera-controlled living-room/TV sports).

**Global Lock:** On every styling/rendering pass, preserve game logic, state, hitboxes, physics, routes, storage namespaces (`air.racket.*`), and data. Modify the visual/rendering layer only unless explicitly asked otherwise.

---

## 0. Mandatory Pre-Flight (Run Before Editing)
Before writing UI or shader/scene code, output 4 lines:
1. **Archetype:** Pick one primary row from the Routing Matrix (Section 1).
2. **Target:** `Mobile/Web` | `Desktop / TV (1.5–3 m)` | `Engine/DCC` | `Image/Video Prompt`
3. **Active Modules:** List only modules marked `ON` or `LITE`. Ignore `OFF`.
4. **Focal Point:** Name the #1 gameplay signal that must read in `<0.5s` (e.g., ball + player silhouette, scoreboard/cue, primary CTA).

*Conflict Priority (highest wins):* Gameplay readability > Frame-rate budget > Contrast/touch safety > Structural grid > Atmosphere & effects.

---

## 1. Game-Type Routing Matrix
Legend: `ON` = full spec | `LITE` = cheap/minimal version | `OFF` = do not apply

| Game Type | UI-1 Hier. | UI-2 8pt Grid | UI-3 4-Size | UI-4 Bleed | UI-5 Glass | UI-6 Ambient | 3D-1 Inst. | 3D-2 PBR | 3D-3 Refl. | 3D-4 Bloom | 3D-5 Volum. | 3D-6 Grade |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **A. 2D UI / Launcher / Card / Puzzle** *(Racket Club Catalog)* | ON | ON | ON | ON | LITE | ON | OFF | OFF | OFF | LITE* | OFF | OFF |
| **B. Fast Action / Arcade / Shooter** | ON | ON | ON | OFF | OFF | OFF | ON | LITE | OFF | ON | LITE | ON |
| **B+. Camera-Controlled Sports** *(Table Tennis, Lawn Tennis, Squash)* | ON | ON | ON | OFF† | OFF† | OFF | ON | LITE | OFF | LITE* | LITE | ON |
| **C. Stylized / Isometric / Cozy 3D** *(Golf)* | ON | ON | ON | LITE | LITE | ON | ON | LITE | OFF | LITE | LITE | ON |
| **D. Realistic / Atmospheric / Horror 3D** | ON | ON | ON | ON | LITE | LITE | ON | ON | ON | ON | ON | ON |
| **E. Strategy / Sim / Management / HUD-Heavy** | ON | ON | ON | OFF | LITE | OFF | ON | LITE | OFF | OFF | LITE | LITE |

*Notes:*
- *`UI-4/5/6` apply primarily to menus, lobbies, modals, and pause overlays (`†` = ON/LITE on lobby/setup/results screens, strictly OFF during active play so sightlines and FPS stay clean).*
- *During active play (`B`, `B+`, `D`, `E`), drop HUD backdrops to high-opacity matte (`≥0.88–0.92`) edge-docked bars with zero `backdrop-filter` blur.*
- *`A` and `B+` use `3D-4 LITE` only as additive trail/glow on ball streaks, hits, combos, or winning cards—never fullscreen bloom.*

---

## 2. UI Layer Modules (`UI-1` → `UI-6`)
Run in sequence for menus, HUDs, cards, and overlays. Never install extra UI libraries unless instructed.

- **UI-1 · Visual Hierarchy:** Elevate the #1 gameplay signal (score, rally cue, primary CTA) above all peers. Demote secondary stats to 40–50% visual weight; mute metadata. Reserve a clean, unobstructed zone for the camera feed / `player-inset` preview (`bottom-right`). **Never** wrap equal-sized KPIs in identical heavy boxes.
- **UI-2 · 8-Point Spatial Grid:** All padding, margin, and gap strictly multiples of `8px` (`4px` only for icon-to-label or tight inner micro-gaps). Outer margins: `16–24px` mobile, `32–48px` desktop. Respect device safe-area insets (`env(safe-area-inset-*)`). Primary touch targets: minimum **`44×44px`** (`48×48px` recommended on mobile, min `8px` gap). **Never** use arbitrary px gaps (`7px`, `13px`, `19px`).
- **UI-3 · 4-Size Type Scale:** Restrict UI text to strictly 4 sizes per surface:
  - **Hero:** `44–64px` (scale down to `32–40px` on narrow phones so lines never wrap clumsily)
  - **Heading:** `20–24px`
  - **Body:** `15–16px`
  - **Micro:** `12px` *(hard floor — never drop below `12px` for readable cues on laptop/TV)*
  Differentiate via weight, case, and opacity only. Enforce `tabular-nums` on every counter, timer, and score. **Never** introduce a 5th font size.
- **UI-4 · Full-Bleed Hero (Menus/Titles/End Screens):** Span background art/scene 100% viewport edge-to-edge. Place focal title/score directly on open canvas over a smooth gradient scrim maintaining `≥4.5:1` contrast for body text and `≥3:1` for large display text/UI icons. **Never** trap a menu inside a centered card floating on blank gray.
- **UI-5 · Layered Glass (`ON` or `LITE`):**
  - `ON` (menus/drawers): Translucent fill (`rgba(255,255,255,0.06–0.10)` dark | `0.55–0.72` light), `backdrop-filter: blur(16–24px) saturate(140%)`, `1px` rim border, one soft shadow. Max 2 stacked layers.
  - `LITE` (HUD/mobile Web): Replace `backdrop-filter` with higher-opacity matte tint + `1px` crisp rim when framerate drops or busy gameplay scrolls behind text.
  - **Never** use glass blur directly behind high-frequency combat, timers, active rallies, or dense numbers.
- **UI-6 · Directional Ambient Light:** One soft light origin (1–2 oversized radial gradients, opacity `0.08–0.18`, blur `80–140px`) in a single cohesive accent hue; brighten top/left card borders slightly to catch it. **Never** use neon rainbow glows or blinking distractions.

---

## 3. World & 3D Rendering Modules (`3D-1` → `3D-6`)
Run in sequence after blocking geometry and camera framing are locked.

- **3D-1 · Procedural Instancing:** Repeat recurring props/environment pieces via single-draw-call instancing/batching with deterministic seeded jitter (`±1–2°` rotation, `±2–4%` scale, subtle tint shift) snapped flush to ground. **Never** spawn hundreds of individual unbatched meshes or robotic zero-jitter clones.
- **3D-2 · PBR & Weathering:**
  - `ON`: Full sRGB albedo + linear roughness, normal/bump, metalness (`0.85–1.0` bare metal, `0.0` non-metal), and AO. Contrast dry matte (`0.82–0.95`) against wet/gloss seams (`0.05–0.18`).
  - `LITE`: Matte-vs-gloss roughness contrast + palette/rim separation + baked stadium backplates / vertex AO; skip heavy procedural noise maps when using cel/stylized/baked art.
  - **Never** leave textures in wrong color space or depend on broken external image URLs (use self-hosted `/assets/racket-games/*` and `/fonts/moon/*`).
- **3D-3 · Planar Reflections:** `OFF` by default for mobile Web and `B+` camera sports. Only budget half-res planar reflections (`512–1024px`) on desktop showcase scenes if FPS stays locked at `60`.
- **3D-4 · Emissive Bloom:** For `LITE` (stylized/arcade/baked-plate sports), use additive ribbon trails, surface bounce puffs, and hit-flash sprites on active gameplay feedback only (`scene.postFx(false)`). **Never** apply fullscreen blur that washes out stadium art or sky.
- **3D-5 · Volumetric Light & Atmosphere:** Keep the first `15–20%` (foreground player + ball zone) razor-sharp. `LITE`: clean silhouette separation + subtle horizon/depth cue. **Never** cloud the ball, paddle, or player target.
- **3D-6 · Filmic Color Grading:** Preserve bold hue saturation for arcade readability so the ball and athletes achieve `≥3:1` silhouette contrast against every surface (Grass, Clay, Hard, Night). Dial night vs. daylight mood via balanced directional key + cool fill lights and backplate exposure rather than crushing shadows.

---

## 4. Platform & Engine Overrides

### PlayCanvas `2.22` (Air Racket Games — Current Stack)
- Keep `scene.postFx(false)` during active play on tablet/mobile/TV WebGL2.
- Prefer **camera-anchored baked stadium plates** + crisp unlit (`flat`) regulation court lines + **1 key + 1 fill directional light with `castShadows: false`**.
- **Rigged GLB athletes (CC0-1.0, `≤5 MB`, `≤30k` tris):** Never parent held rackets/paddles under `100×`-scaled Mixamo/Quaternius armature bones; attach props under `scene.root` and sync world position/rotation to the hand bone in meters.
- Use `twoSided: true` on thin nets, racket rims, and flat ribbon trails so near-side camera views never back-face cull.
- Dispose textures, meshes, and listeners cleanly in `scene.cleanup(...)`.

### Living-Room / TV Distance (`1.5–3 m`)
- Enforce `12px` hard floor (`Micro`) and ensure **active rally/serve cues** use `Heading` (`20–24px`) and `Body` (`15–16px`) for legibility from sofa distance.
- Keep `player-inset` camera preview docked cleanly in a corner (`bottom-right`) with high-contrast frame and zero overlap on the player's near-side character or baseline.
- Test every screen at **`1280×720`** (desktop/TV) and **`375×812`** (mobile portrait) with zero page-level horizontal overflow.

### Mobile / Low-End Web & Accessibility
- Target solid `60fps` (min `30fps` on weak hardware). Cap DPR (`Math.min(devicePixelRatio, 2)`), default `3D-3` to `OFF`, drop `UI-5` to `OFF`/`LITE`.
- **Colorblind safety:** Never encode win/loss, fault, team, or ready state solely by red/green hue—always pair with icon, border, shape, or text label.
- **Reduced motion:** Honor `@media (prefers-reduced-motion: reduce)`—swap transitions, shake, parallax, and ambient loops for instant/crisp state changes.
- **Three.js (future standalone experiments only):** If a separate prototype ever uses Three.js, prefer `WebGPURenderer` (WebGL2 fallback) with node-based `RenderPipeline` + TSL and dispose resources on unmount.

---

## 5. Execution Workflow & Pre-Ship Audit
Run **one pass at a time** when refactoring an existing screen/scene (Structure `UI-1..3` / `3D-1..3` before Atmosphere `UI-4..6` / `3D-4..6`). After applying active modules, verify and report Pass/Fail:
1. Primary gameplay signal readable at a glance (squint test at arm's length)?
2. Text `≥4.5:1` contrast (`≥3:1` large/icons) and interactive touch targets `≥44×44px`?
3. Zero stray font sizes (strict 4-size scale), arbitrary spacing (8pt grid), or unbatched duplicate geometry?
4. Zero washed-out bloom, foggy foregrounds, or muddy blur over active play?
5. Color/lighting holds shadow detail and ball-vs-court contrast across all surfaces (day & night)?
6. Clean `60fps` target profile with zero console/shader warnings, and visual screenshots inspected?
