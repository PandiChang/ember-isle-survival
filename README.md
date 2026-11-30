# Ember Isle — a day-night survival game

[![make.fun bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200/)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/PandiChang/ember-isle-survival/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200/)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/PandiChang/ember-isle-survival/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200/)

An original 2D canvas survival game built for make.fun's
[Make the best survival game](https://make.fun/c/best-survival-game-20261130-2200/)
bounty ([bounty page](https://make.fun/bounty/best-survival-game-20261130-2200)). You wash up on Ember Isle, a procedurally generated island. Gather by day,
build before dark, and keep the wolves out of the firelight at night.

## How to play

Serve `game/` with any static server (`node serve.ts`, then open
http://localhost:8080) and press Enter.

| Input | Action |
| --- | --- |
| WASD / Arrows | Move (Shift to run, costs Stamina) |
| Mouse click | Gather a tree / rock / berry bush, attack a creature, or walk to a spot |
| Space | Swing your axe |
| E | Eat Berries (+15 Hunger) |
| Q | Eat Cooked Meat (+42 Hunger) |
| C | Cook Raw Meat at a Campfire |
| B, then 1 / 2 / 3, then click | Build: Campfire / Shelter / Wood Wall |
| R | Rest at a Shelter at night (skip to dawn, +20 HP, −25 Hunger) |
| P | Pause · M — Mute |

## Surviving

- **Meters:** Health, Hunger and Stamina. Hunger drains over time; at zero you
  starve. Running and swinging cost Stamina.
- **Gather:** chop trees for Wood, mine rocks for Stone, pick Berries to eat.
  Boars wander by day — drive one off and it drops Raw Meat.
- **Build:** a **Campfire** (2 Wood + 1 Stone) lights the night and wolves will
  not enter its glow; a **Shelter** (6 Wood + 4 Stone) heals you at night and lets
  you rest until dawn; **Wood Walls** (1 Wood) block wolves.
- **Night:** at dusk a wolf pack spawns at the dark edges of the island and hunts
  you. Stay in the firelight, or swing your axe — each hit knocks a wolf back.
- **Goal:** build a Campfire, build a Shelter, survive 3 nights. Score =
  days × 100 + gathering + kills + buildings.

## Structure

- `game/src/config.js` — tuning numbers (speeds, costs, day length)
- `game/src/random.js` — seeded RNG (one seed builds one island, deterministically)
- `game/src/world.js` — island generation: terrain, trees, rocks, berry bushes
- `game/src/player.js` — movement, gathering, eating, hunger / health / stamina
- `game/src/creatures.js` — wolf packs and boars, their AI and the axe swing
- `game/src/crafting.js` — build recipes, placement rules, resting at a shelter
- `game/src/render.js` — canvas drawing, day-night light, HUD and menus
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — WebAudio synthesized sound effects, no audio files
- `game/src/shots.js` — screenshot scenes (`?shot=1..4&seed=7`)
- `game/src/main.js` — state, main loop, day-night clock

Everything is static files under `game/` — no network requests, no libraries.
Sound is synthesized with WebAudio; art is drawn in code. Screenshots are real
renders of the game, staged with `?shot=N&seed=7`.

## License

MIT — see `LICENSE`.
