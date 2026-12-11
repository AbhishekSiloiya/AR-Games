# MOON Character Library Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Give Rizzquake, Kip, and Sway one browsable home each for personality, artwork, movement briefs, optional accessories, and game prop variants.

**Architecture:** A source library under `characters/` keeps creative definitions separate from the current runtime. JSON records identify existing assets, missing production assets, and proposed motions explicitly. Existing game paths remain valid; runtime adoption is a later implementation.

**Tech Stack:** Markdown, JSON, PNG concept artwork; existing runtime is TypeScript/React/PlayCanvas.

## Approved direction and scope

User retained Rizzquake, accepted the lean plush athlete/dancer exploration, and requested lovable personalities, opening introductions, powers/skills, selection/movement, accessories, and per-character storage. Kip and Sway remain working names. Powers in this pass are proposed visual signatures; gameplay advantages are undecided.

## Tasks

1. Create `characters/README.md`, `catalog.json`, `OPENING.md`, and shared movement/equipment contracts.
2. Create a `character.json`, readable biography, movement briefs, accessory catalogue, and prop catalogue for each of the three characters.
3. Preserve Rizzquake's original identity reference; reference the existing model without moving it. Add one generated personality/accessory sheet per character and preserve its exact prompt and provenance.
4. Verify JSON parses, character/movement/equipment IDs resolve, all non-null file references exist, and proposed assets are labelled unbuilt. Inspect all three images.
5. Report the library and boundaries: image sheets are concepts; new 3D assets, tracking, and the opening UI are not implemented by this work.

## Verification

Run a local Python or Node audit of all JSON records and references. Inspect generated sheets against the retained identity and the two approved concept designs. No game code is changed, so this task does not require a game build or full regression suite.

## Later runtime work (not part of this library pass)

- Author and validate Kip/Sway GLBs, facial controls, skeletons and attachment sockets against the movement contract.
- Build the opening/selection flow from `characters/OPENING.md`, with reduced-motion and skip controls.
- Decide and implement selectable playable avatars separately from existing profile badges; preserve historical profile IDs.
- Connect actual player movement, opponent AI, and menu clips to distinct motion drivers. Verify occlusion recovery, true airborne motion, hand equipment, handedness and per-game contact envelopes.
- Run relevant unit, lifecycle, browser and device checks when runtime code changes.

