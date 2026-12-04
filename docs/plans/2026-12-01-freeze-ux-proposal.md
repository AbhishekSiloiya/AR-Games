# Freeze UX review proposal

Status: low-fidelity review concept, not implemented gameplay. Builds on the family engagement plan and five annotated screenshot requirements.

## Layouts

- Solo: one nearly full-screen live AR view; compact phase cue and timer above the action; disco ball inside the view; player fully framed; earned party lights below. No large title panel or separate character sidebar.
- Two-player: one shared wide camera image with players side by side. P1 has star gloves, P2 diamond gloves, with different accent colors and explicit labels. Each has compact personal credit at their own bottom corner; the shared party lights sit in the middle. Camera framing must fit both complete bodies. Avoid duplicating the camera image into two smaller panes.
- Review moments: dance, freeze, wobble, stop ends after a wobble, clean-freeze reward, tracking recovery. These can be selected locally in the review preview and do not exercise a camera or scoring engine.

## Proposed scoring

Use five authored dance/freeze cycles. The revised reward name is **Star Coins**, replacing the earlier abstract beats without changing the arithmetic. Per player, per cycle:
- Dance during at least half of the valid dance phase: **+1 Star Coin**, awarded once. Valid movement threshold must be tuned to child-sized motion. Faster or more forceful movement earns no extra credit.
- Hold the entire judged freeze after a short transition grace: **+2 Star Coins**, awarded once at the end. A wobble earns no freeze bonus; already earned dance coins remain.
- Maximum **3 Star Coins per cycle**, **15 per player per round**.

Solo: every **3 Star Coins** lights one of five disco-glow segments. Co-op: every **6 combined Star Coins** lights a segment, for the same five-segment target; partial progress carries forward. Each player keeps their own earned coins even if the other moves. Fill the next segment proportionally so contributions below a whole light are visible. Unfilled segments stay available throughout the five cycles; reaching fewer than five gives a smaller party finale rather than eliminating anyone. No streak multiplier or point deductions in this first proposal.

### Movement during freeze

1. Music and dance trails stop. A thin ice aura forms around each player; two outlined Star Coins indicate a pending bonus. Allow a provisional 0.6-second settling grace before judging. Child-sized sway and camera jitter need a tuned tolerance, rather than requiring pixel-perfect immobility.
2. Confirmed movement beyond tolerance cracks only that player's aura, briefly tints it amber and shows WOBBLE with a soft crack sound once. Color is paired with the crack and text. The pending +2 is marked missed, with no deduction from earned coins.
3. Keep the freeze running until its scheduled end. The affected player can settle again but does not regain that stop's clean-hold bonus. The next stop starts fresh. No repeated error loop or elimination.
4. In co-op, the other player's aura and eligibility remain intact. Example: both enter a stop with 7 coins; if P2 moves and P1 holds, the result is P1 9, P2 7. Those 16 combined coins fill two disco segments and four-sixths of the third. The preview's Stop ends state shows this result.
5. Tracking loss triggers recovery rather than a wobble; preserve scores and avoid judging stale input. The preview uses fixed sample states, not real motion detection.

### Reward presentation

Star Coins have a star-stamped token treatment. In production, awarded coins would briefly appear near the successful player and travel into the shared disco glow; the preview illustrates the outcome only. These are score tokens, with no shop, real-money value or spending system proposed.

The **Ice Cold** sticker recognizes three clean freezes during a round, cumulative rather than necessarily consecutive. Award at most once per player per round; the clean-freeze preview assumes two previous clean holds and shows the third. Keep the sticker moment brief, with a small collection summary on results if this direction is selected. A badge is recognition, not a second points currency.

Alternative: a stylized heart could pulse with the music as a party-energy motif. It should not imply measured heart rate or introduce a lives mechanic. Do not add coins, hearts, gems and multiple competing score meters together.

Tracking loss pauses the whole round and retains each player's score, current phase and valid-time progress. Do not judge stale samples as a wobble or award a bonus during absence. Resume after all required players are visible and steady, followed by a clear 3–2–1 restart. A freeze interrupted by recovery should restart its hold requirement without an additional award or penalty.

## Glitter-glove direction

Yes: stylized open-hand glitter gloves anchored to wrist/palm orientation, not round hand markers. Short trails respond to motion during dance; planted feet can make brief floor ripples. Stop trails during freeze. A confirmed clean hold triggers one small starburst and an earned-light response. Keep the player, phase cue and tracking recovery readable; optional low-effects mode removes decorative particles while preserving essential feedback.

The wireframe illustrates glove placement and phase behavior only. It does not prove glove alignment, true finger tracking, occlusion, real-time glitter animation or tablet performance. Use the existing pose wrists/forearms for a simple glove first; test any additional hand landmark model against its tracking cost before promising detailed finger articulation. Distinct glove symbols and labels preserve player identity when color is hard to distinguish.

## Review files

- `output/freeze-ux-review/freeze-solo-duo.html`: in-conversation review source with solo and co-op layouts and six state selectors.
- `output/freeze-ux-review/inspect.mjs`: local preview inspection, separate from game code.

Open decisions: layout approval, glitter versus ribbon intensity, whether co-op alone suffices for the first two-player pass, scoring generosity, and character role. A versus mode is not included in this initial proposal.
