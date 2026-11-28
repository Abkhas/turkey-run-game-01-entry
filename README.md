# DINNER AT FOUR — Turkey Escape (turkey-run-game-01)

A turkey escapes Thanksgiving dinner. Outrun Farmer Bram and his dog Biscuit
through 5 zones (Farmyard → Barn → Pantry → Kitchen → Freedom Woods) before
dinner at 4:00 PM — and lure Bram into his own oven blast.

## How to play

- **A / D** — run left / right (3 lanes)
- **SPACE** — jump; hold to feather-glide over ovens and gaps
- **SHIFT** — dash (drains stamina, raises noise — Bram hears you)
- **C** — throw a corn decoy (LURE: Bram diverts to it; if an oven blasts
  while he is on it, he is staggered +600 "OVEN TRAP!")
- **1 / 2** — gate choice at each zone gate (OVEN SHORTCUT vs WOODS DETOUR)
- **P** — pause · **R** — restart

## Systems

- Two chasers with different behaviour: Farmer Bram (vision cone, FSM
  PATROL → SUSPICIOUS → CHASING → SEARCHING → CORNERING, telegraphed knife
  throws) and Biscuit the dog (fast, cuts corners, cannot be hidden from).
- Deadline clock: DINNER 4:00 PM. When it expires Bram sprints 30% faster
  and the oven preheat goes to MAX.
- Stamina + Noise trade-off: sprint is fast but loud; walking is quiet.
- Close-call scoring with streaks (x2–x4), goals with points, 3 feathers
  (lives), 4-phase logarithmic difficulty curve.
- 3D Three.js over-the-shoulder chase camera; the world is built from
  high-contrast patterns (checkered kitchen floor, red barn, autumn trees)
  so it reads as textured at contact-sheet size.

## Run

Open `game/index.html` in a desktop browser. The entry program is `main.ts`
(Node 22): it copies `game/` + `screenshots/` to the output dir and writes
`dossier.json` via the kit's `buildDossier`.

## Flown record

See `record.json` (deterministic autopilot run) and `checks.json`.
