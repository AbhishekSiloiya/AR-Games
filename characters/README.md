# MOON character library

Start here to browse the cast. These are original character concepts and production briefs, not a newly integrated selection screen.

| Character | Personality | Signature | Folder |
| --- | --- | --- | --- |
| Rizzquake | A huge entrance, then a tiny shy wave | Spark Stomp | [Rizzquake](rizzquake/README.md) |
| Kip (working name) | Already running; overshoots and shuffles back | Slipstream | [Kip](kip/README.md) |
| Sway (working name) | Every moment becomes a performance | Afterbeat | [Sway](sway/README.md) |

All three can play across games. The skills describe character expression, not exclusive game access or numerical advantages. Signature powers are proposed visual/audio celebrations; scoring effects remain undecided.

## One home per character

Each character folder contains:

- `README.md`: personality, recognisable quirk, silhouette and acting direction.
- `character.json`: structured profile, skills, signature power and asset status.
- `movements.json`: authored-motion briefs, triggers, transitions and movement drivers.
- `art/`: identity/personality study, exact generation prompt and provenance.
- `accessories/catalog.json`: optional looks and attachment requirements.
- `props/catalog.json`: character-specific looks for shared game equipment.

[Opening and selection](OPENING.md) defines the proposed introduction flow.
[Shared contract](shared/README.md) defines movement, equipment and tracking requirements.
[Production checklist](PRODUCTION.md) explains the central asset package, 3D animation approach, current readiness and coding integration.

## Source and runtime boundaries

This is the central **character development** library. Existing originals under `output/characters/` and current runtime assets under `public/assets/` are preserved. Rizzquake's existing GLB/texture are referenced from his profile; they are not silently moved or duplicated. Kip and Sway currently have visual concepts only.

A personality sheet is an illustration, not an animation clip, an isolated production sprite, or a rigged model. All new movement and accessory records are explicitly marked as briefs. Nothing in this folder is imported by the current app. Current profile badges still use `src/moon-profile.ts`.

New characters should follow this structure. Create approved production assets inside their own folder and update the profile reference when available. Reusable tables, balls, nets, stage dressing and gameplay geometry belong to the shared/game set; character folders hold their equipment variants rather than duplicate full worlds.

