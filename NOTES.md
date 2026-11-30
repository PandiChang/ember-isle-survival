# Ember Isle — build notes (process log, 2026-12-01)

## What it is
Original 2D canvas survival game for make.fun "Make the best survival game"
(slug best-survival-game-20261130-2200, $100 pool, free entry).
Seeded island, day-night cycle, HP/Hunger/Stamina, gather (wood/stone/berries),
build (campfire/shelter/wall), night wolf packs repelled by firelight, boars,
cooking, rest-at-shelter, score = days x 100 + gathering + kills + builds.

## Build order
1. Read kit competition.yaml + RULES.txt; ran `makefun init` in this fresh repo
   (anchor 78fca25a..., drand round 34424513, MIT license).
2. Wrote all game code by hand in game/src (11 modules); vendor/makefun-game.ts
   copied from the kit unchanged (sha256 dc671875... matches kit.json).
3. main.ts / serve.ts written by hand; README with the three make.fun badges;
   .makefun/owner.json = auto wallet 2oH9Rr6CdhxjCJXsD76Nb755LQHndV5oDjKjaUYE6XJR.
4. Wrote tests/logic-test.mjs (18 Node tests) and shot-driver.mjs (kept OUTSIDE
   this repo, in ~/workspace/bounty/survival-game/).

## Verification (all green)
- 18/18 Node logic tests pass (determinism, recipes, placement, food, wolves,
  fire repel, rest rules).
- Playwright live play: move, click-gather (wood 0 -> 10), build campfire via
  menu click (cost deducted), dusk wolf spawn (3 wolves), starve to death,
  R restart. Zero console errors, zero external requests (12 local requests).
- Screenshots: 4 x 1280x720 JPG, each < 256 KiB, re-shot twice — all four
  byte-identical across runs (seeded, frozen clock).
- main.ts twice -> diff -r clean (byte-identical outputs, dossier 547,556 bytes).
- No http(s) references in game/; no Math.random / Date.now in game code.
- Kit CLI check: 5 passed (competition_open, snapshot, license_osi,
  entrypoint, repo_created_after_open); 1 failed = transcripts_present (no
  transcripts supplied at check time — bundling happens at submit time by the
  top-level agent); the rest skipped / at-submission only.

## Bugs found and fixed
1. render.js used NIGHT_START/NIGHT_END without importing them -> ReferenceError
   on every frame (caught by first Playwright run).
2. Day/time dial overlapped the SCORE text ("DAYSCORE 75") -> redesigned panel
   (320px, phase word DAWN/DAY/DUSK/NIGHT, score right-aligned with a gap).
3. Hotbar overlapped the bottom help line -> hotbar raised, help line to y-10.
4. Build menu recipe blurbs clipped at the panel edge -> shortened all three.
5. Shot staging: shelter/wall builds failed "Too far away" (distance rule) so
   the cover/night shots had no shelter -> buildNear now walks the player
   beside the spot first (real rules, no bypass).
6. Shot scenes sat on grey rockground -> pickClearing now scans for open grass.
7. Restart left window.__ember pointing at the dead state -> reassign on restart.
8. audio.js noise used Math.random -> replaced with deterministic xorshift.
9. Deep-test build click missed because of camera clamping (test bug, not game).

## Known issues / limits
- Toasts stack up to 4 lines; in the cover shot three "Wood Wall built!" toasts
  repeat (honest build feedback, slightly noisy).
- The island's south sea edge and NW lake are fixed shapes; only node placement
  and patches vary by seed.
- Wolves circle firelight rather than pathing around walls; walls block by
  collision only.
- No save/continue; R restarts a fresh run. No mobile/touch controls (desktop
  keyboard + mouse per the bounty).

## Not done here (top-level agent's job)
- Create the GitHub repo PandiChang/ember-isle-survival and push this commit.
- Bundle transcripts, submit (free entry — never pay), check stage/receipt.
- Post the completion sync to the team board.
