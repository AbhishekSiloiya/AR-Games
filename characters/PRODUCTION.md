# From character design to a playable character

## Current state — 11 December 2026

| Character | Current design reference | 3D readiness |
| --- | --- | --- |
| Rizzquake | `rizzquake/art/personality-v1.png`; original identity in the same folder | Existing skinned GLB at `public/assets/moon/jab/rizzquake.glb`, used by several games. Audit the actual rig before adding new motions. |
| Kip | `kip/art/personality-v1.png` | Concept only. Model, rig, textures and clips need authoring. |
| Sway | `sway/art/personality-v2.png`; this revised design direction was accepted by the user | Concept only. Model, rig, textures and clips need authoring. v1 is historical. |

The library is the central character-development source. It is not yet a runtime registry. Current profile choices in `src/moon-profile.ts` are image badges; choosing one is not currently a promise that the game loads a corresponding playable model.

## Do we need individual frames?

For the intended moving 3D cast, no. Use a mesh with a joint skeleton and skin weights, materials/textures, facial controls, and reusable animation clips. A mesh supplies the surface; joints deform it; a clip supplies timed joint changes; the runtime blends or updates those changes continuously.

A concept-sheet pose is a reference for motion, not an animation frame. Separately generated images can drift in anatomy, face, lighting and clothing; they should not be strung together as the live body animation.

2D spritesheets are an alternative for deliberately 2D effects or simple menu loops. The current legacy puppet in `src/mascot-puppet.ts` uses cropped body parts from an atlas. It is a different rendering approach from the 3D characters, and it is not the chosen production route for court travel, overhead serves and turning bodies.

## Production package per character

Keep each character's authoring files and exports in its existing character folder. Create the following files only as they are actually authored; these paths are a target layout, not a claim that assets exist.

```text
characters/<id>/
  character.json
  movements.json
  art/
    personality-v*.png
    turnaround-v1.png       # front / side / back reference, still to create
    expressions-v1.png      # consistent facial-control reference, still to create
    portrait-v1.png         # isolated transparent menu artwork, still to create
  model/
    source/                # editable model + rig authoring source
    character.glb          # validated game export, still to create
    textures/              # texture maps if not embedded in GLB
  accessories/
    catalog.json
    <item>.glb             # separate mesh where needed, still to create
  props/
    catalog.json
    <item>.glb             # held equipment variant, still to create
```

A GLB can bundle the model, skeleton, skin weights, materials and animation clips. Whether to embed texture data or keep it beside the GLB is an export decision; do not require duplicate assets merely to match this layout.

The existing Rizzquake GLB remains referenced from his profile until a deliberate migration updates every caller. Its presence does not mean the newly described motions have already been authored or that the concept sheet and runtime model match perfectly.

## Build in this order

1. **Production references.** For each character, create a consistent neutral front/side/back turnaround, expression reference and isolated portrait. For Sway use v2, including her left-ear single hoop, revised face, bob and romper. These are modelling guides and menu assets, not frame animation.
2. **Mesh, materials and rig.** Author the 3D form, efficient felt-look materials, skeleton and deformation weights. Validate elbows, shoulders, knees, overhead reach and torso rotation. Keep recognisable proportions, and create facial controls for eyelids, brows and smile/expression changes.
3. **Attachment points.** Validate left/right hand grips and head/wrist/foot attachment transforms. Separate props and removable accessories. Sway's hoop follows the head/left ear with optional tiny secondary motion. Shared game geometry and physics stay game-owned.
4. **Small first animation set.** Start with idle, introduction, confirm, run, jump/take-off, land, celebrate and recover. Add controlled serve/turn sequences and further personality actions as their games need them. Existing `movements.json` files are briefs, not finished clips.
5. **Shared runtime loader/controller.** Introduce a character registry by ID that resolves profiles, model URLs, rig mappings, materials and accessory options. New games request a character by ID instead of each hardcoding the Jab Rizzquake asset. Use rig mappings and each character's bind pose/limb lengths; do not assume that matching bone names alone makes one animation fit all bodies.
6. **One-character proof.** Use Sway in a small development scene to validate neutral pose, intro, expression, live arm response, feet, earring and a detachable prop. Compare the model against the accepted design before building every game integration. Reuse Rizzquake to prove the shared loader while Sway's mesh is being authored.
7. **Selection and game integration.** Load portraits/profile text for the chooser, preview a selected model lazily, and persist the character ID and chosen accessories. Route menu clips, tracked movement, opponent actions and confirmed gameplay feedback separately. Decide compatibility for existing saved badge IDs.
8. **Device validation.** Verify performance, scale, handedness, attachment placement, feet, take-off/landing, tracking loss and reduced motion on the target device.

## How live movement differs from clips

Menu introductions and celebrations use authored clips. A player-controlled character follows measured body pose and supported calibrated travel; clips alone cannot capture a player's jump or serve. Opponents use game/AI state and their own animations. Effects such as Slipstream or Afterbeat react to game-confirmed events.

The existing `src/freeze-dancer.ts` already shows a code-driven joint approach using tracked pose data. `src/jab-actor.ts` moves Rizzquake's arm joints toward targets. These provide implementation references; they do not yet supply a general character controller or complete travel/jump/serve tracking.

## One library, deployable exports

`characters/` remains the central editable source for the cast. Under the current Vite setup, model URLs and menu images need build-visible assets; a future export step should copy only validated production files into `public/assets/characters/<id>/`. That deployed folder is a generated distribution of the same library, not a second place to independently edit identity or metadata.

Do not put artwork under an unserved root path and assume the browser can load it. Conversely, do not publish source models, giant concept boards or prompt documents just to show a menu portrait. The export step, runtime registry and viewer described here are future implementation work.

