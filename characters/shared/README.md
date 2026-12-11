# Shared movement and equipment contract

Status: production requirements for future rigs and runtime integration.

Characters share a two-arm/two-leg body plan with shoulders, elbows, wrists, hips, knees and ankles. Keep faces visible and silhouettes distinct. Name rig sockets consistently when authoring new assets; adapt existing Rizzquake bone names through a mapping rather than renaming a live model.

## Four movement drivers

- **menu:** short authored personality performances, no scoring.
- **tracked:** measured player pose and supported calibrated travel. Expression and hair may follow through; decorative motion must not invent a jump, serve, hit or step.
- **opponent:** AI/game-controlled actions in the actual court. Animation timing must agree with contact and ball flight.
- **feedback:** brief reactions to game-confirmed events. Reactions must yield to active tracked contact and stop when the round ends.

A serve is a sequence: setup → toss/coil → overhead strike → follow-through → landing if airborne → recovery. A jump is load → take-off → airborne → land → recover. Do not infer a physical jump from hands raised alone. Measurement, thresholds, confidence and fallbacks need device validation; this library supplies no working detector.

Foot contact, racket grip, lateral room travel, vertical lift, torso rotation and contact timing need separate verification. Calibrate travel to available space. Never use character proportions or a cosmetic item to silently extend a scoring hitbox. Offer game-supported stationary/seated alternatives where appropriate.

## Equipment ownership

Shared definitions in `equipment.json` describe tennis rackets, table-tennis bats, gloves and a presentation-only microphone. Per-character prop catalogues specify materials and cosmetics. Games own balls, courts/tables/nets, physics, collision/contact envelopes and opponent behaviour. Theme/set props stay in their game set; character folders reference them.

Accessories use explicit sockets. Keep hands/eyes readable and limbs free. Accessory secondary motion can be expressive but must not lag a gameplay-critical hand. Support left/right handed equipment. An optional microphone never appears in a hands-free dance round.

## Readiness

A concept illustration is not a GLB, texture atlas, animation clip or production accessory. All nullable model/clip references mean unavailable. Before runtime integration, author mesh/rig, validate attachment sockets and range of motion, then validate on the target device. New library motions do not claim to exist in the legacy Rizzquake model.

