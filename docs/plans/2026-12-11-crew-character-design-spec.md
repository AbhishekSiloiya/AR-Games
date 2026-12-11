# MOON Crew — 3-Character Starter Lineup & Design Spec

Goal: Build **one cohesive, kinetic 3D character universe** anchored by **Rizzquake**, launching with **3 distinct, playable Crew characters** tailored to MOON's full-body spatial mechanics (power/table play, running/jumping/court tennis, and dancing/rhythm timing) — replacing the older mismatched styles cleanly once artwork is ready.

---

## Visual World Standard (Shared Across All 3 Characters)
- **Art Style:** Stylized 3D tactile toybox aesthetic (matte soft-touch vinyl + subtle woven/plush knit texture, chunky readable hands/feet, oversized expressive eyes, bright daylight studio rim lighting).
- **Anatomy Rules:** Clearly articulated shoulders, elbows, wrists, hips, knees, and ankles so both **2D menu cards** and **future 3D rigged GLB avatars** map cleanly to camera pose tracking (arms never clipped into the torso, clear silhouette spacing between legs).
- **Zero Baked Text:** Do NOT include character names, logos, borders, or UI badges inside generated images. Clean isolated studio background or transparent canvas only.

---

## Starter Roster Specs (3 Distinct Characters)

### 1. Rizzquake *(Keep — Core Anchor & Powerhouse)*
- **Role / Fantasy:** Confident friendly heavyweight — built for **Power Swings, Goalie Saves & Table Tennis Smashes**.
- **Silhouette & Build:** Pear-shaped chunky plush torso (~3.5 heads tall), oversized mitts, sturdy stance.
- **Signature Look:** Lime-green plush body, dark tufted curls, royal purple sporty shorts, gold utility belt with lightning emblem.
- **Colors:** Primary `#84cc16` / Accent `#ffd23f` (`--tone: #deff75`).
- **Kinetic Trait:** Heavyweight anchor, planted base, explosive upper-body follow-through.
- **Juice Signature:** Electric gold impact sparks + deep woody/brass power chime.
- **Current Asset:** `public/assets/moon/crew/rizzquake.webp` *(keep visual style; optionally re-export clean crop without `"RIZZQUAKE"` footer text)*.

---

### 2. Stride *(New — Leaner Agile Runner, Jumper & Tennis Server)*
*(Covers Running, Lateral Sprints, Vertical Jumps & Overhead Jump-Serves in Tennis / Badminton)*
- **Role / Fantasy:** Sleek, springy court athlete — built for **Full-Space Court Coverage, Jumping Serves, Running & Quick Lateral Lunges**.
- **Silhouette & Build:** **Leaner, taller athletic proportion** (~4.5–5 heads tall), slender aerodynamic torso, long expressive arms and springy legs with visible knee/ankle silhouette so jumping & mid-air serve arches read dramatically in 3D space.
- **Signature Look:**
  - Sleek matte-vinyl + breathable sporty mesh look (NO anime human face; friendly stylized 3D toy-creature/sprout athlete with a subtle visor/headband or aerodynamic crest).
  - Crisp cyan/cobalt track jacket or sleeveless sporty jersey, bright tangerine spring-sole sneakers, rolled sweatband on dominant wrist.
  - Optional dynamic prop for key art: mid-air overhead tennis serve or explosive sprint push-off.
- **Colors:** Primary `#0ea5e9` (Sky Electric) + `#fb923c` (Citrus Tangerine) · Accent glow `#38bdf8`.
- **Kinetic Trait:** High agility, clean mid-air jump silhouette, extended overhead reach for jump-serves & sprints.
- **Juice Signature:** Cyan sonic speed-lines & upward air-burst particles + crisp rising whoosh/synth chirp.

---

### 3. Groovi *(New — Rhythm, Dance & Freeze Specialist)*
*(Covers Freeze Party, Beat Timing, Expressive Upper-Body & Fluid Groove Combos)*
- **Role / Fantasy:** Expressive music-first groove buddy — built for **Freeze Dance, Multi-Directional Flow & High-Energy Combo Streaks**.
- **Silhouette & Build:** Compact, super-bouncy vinyl-and-plush performer (~4 heads tall), flexible articulated shoulders, tapered waist, chunky studio headphones around neck or ears, chunky high-top dance sneakers that pop cleanly on-beat.
- **Signature Look:**
  - Smooth soft-touch coral/violet vinyl & fuzzy accents, playful rounded silhouette (clean toy charm — think smooth glossy/matte vinyl surfaces paired with bouncy plush cuffs/hair), bright star or equalizer motif on chest/jacket.
  - Pose in portrait: mid-groove one-hand freeze or playful heel-pop with confetti sparks.
- **Colors:** Primary `#f43f5e` (Vibrant Coral Pink) + `#a855f7` (Neon Violet) · Accent glow `#fde047`.
- **Kinetic Trait:** Snappy torso lean, expressive open-palm arms, crisp full-stop "Freeze" readability.
- **Juice Signature:** Confetti/disco star bursts + melodic marimba/synth-bell hit chimes.

---

## Copy-Paste Generation Prompts (To Use Outside / Re-ID Yourself)

> **Shared Master Style Suffix (append to all prompts):**  
> `Stylized 3D animated toybox mascot character, tactile matte vinyl and soft felt plush fabric surfaces, clean studio rim lighting, soft warm gradient studio backdrop, centered full-body front three-quarter view with feet clearly separated, readable arm silhouette away from torso, joyful all-age energy, Pixar/Nintendo toy polish. Strictly NO text, NO letters, NO logos, NO watermark, NO borders, NO human teens or anime.`

### Prompt A — Stride (Leaner Sprinter & Jump-Server)
`Full-body 3D render of "Stride", a leaner athletic tall toybox sports creature in the same universe as a green pear plush mascot, slender agile build (~5 heads tall) with long arms and springy athletic legs clearly visible for running and jumping. Matte sky-blue vinyl skin with subtle cream chest stripe, tangerine athletic sneakers with thick spring soles, cobalt sleeveless jersey, and sleek glowing cyan sweatband and forehead visor. Captured in an energetic mid-bounce ready stance leaning slightly forward ready to sprint or leap for an overhead tennis jump-serve. Square 1:1 studio portrait composition.` + **[Shared Master Style Suffix]**

### Prompt B — Groovi (Dancer & Freeze Specialist)
`Full-body 3D render of "Groovi", a lively music-loving toybox mascot in the same stylized 3D plush-vinyl universe, compact balanced athletic build (~4 heads tall) with flexible long arms and chunky oversized coral-pink dance high-top sneakers. Warm coral-and-plum tactile matte vinyl body with fuzzy violet hair tufts, chunky retro cream-and-gold studio headphones, yellow lightning/music-note belt accent, striking an expressive one-arm freeze dance pose with a huge joyful smile. Square 1:1 studio portrait composition.` + **[Shared Master Style Suffix]**

---

## Required Deliverable Formats

### 1. For 2D UI (Home Hero, Crew Picker, Briefings, Results)
- **Format:** `.png` (preferred lossless, clean or transparent background) OR `.webp` (high quality)
- **Aspect / Resolution:**
  - **Crew Portrait:** `1:1` square (`1024×1024` px ideal; min `512×512`) — full body inside 80% safe frame with bottom padding so circular/rounded crops never clip head or shoes.
  - **Optional Wide Key Art (if featured solo):** `16:9` (`1920×1080` or `1280×720`) with character slightly right/center-aligned.
- **Where to save in repo:**
  - `public/assets/moon/crew/stride.png` (or `.webp`)
  - `public/assets/moon/crew/groovi.png` (or `.webp`)
  - `public/assets/moon/crew/rizzquake.webp` (clean no-text version if updated)

### 2. For Future 3D In-Game Playable Avatars (Running, Jumping, Jump-Serve, Freeze)
When bringing custom 3D models into the PlayCanvas engine (matching `tools/build-rizzquake.py`):
- **Format:** `.glb` (glTF 2.0 binary, Y-up, meters scale ~`1.6–2.0m` tall standing on `y = 0`, facing `+Z` or `-Z` consistently, under `15k` triangles / `<= 2 MB` per GLB for 60fps tablet budget).
- **Required Bone Naming (Exact Hierarchy for Real-Time Camera Retargeting):**
  - Core: `Root` → `Pelvis` → `Spine` → `Head`
  - Left Arm: `UpperArm.L` → `LowerArm.L` → `Hand.L`
  - Right Arm: `UpperArm.R` → `LowerArm.R` → `Hand.R`
  - Left Leg: `Thigh.L` → `Shin.L` → `Foot.L`
  - Right Leg: `Thigh.R` → `Shin.R` → `Foot.R`
- **Optional Baked Clips:** `Idle`, `Run`, `Jump`, `Serve`, `Dance`, `Celebrate` (PlayCanvas blends these when not purely procedural).
