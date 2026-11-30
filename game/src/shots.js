// Ember Isle — screenshot scenes behind ?shot=1..4&seed=7. Each scene builds its frame
// from the real game state (real world generation, real build rules, real creatures)
// and freezes the deterministic clock, so the same command always takes the same shot.
import { createWolf, createBoar } from './creatures.js';
import { buildAt, recipeById } from './crafting.js';
import { addFloater, tileAt, T_GRASS, T_WATER } from './world.js';

/**
 * Put the player on open grass near the spawn: scan outward ring by ring for a
 * grass tile with no water nearby and no resource node on top of it. Deterministic
 * for a given seed, so the shot framing never depends on luck.
 */
function pickClearing(state) {
  const spawn = state.world.spawn;
  const stx = Math.floor(spawn.x / 32);
  const sty = Math.floor(spawn.y / 32);
  for (let r = 0; r <= 16; r += 1) {
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const tx = stx + dx;
        const ty = sty + dy;
        if (tileAt(state.world, tx, ty) !== T_GRASS) continue;
        let ok = true;
        for (let oy = -2; oy <= 2 && ok; oy += 1) {
          for (let ox = -2; ox <= 2 && ok; ox += 1) {
            if (tileAt(state.world, tx + ox, ty + oy) === T_WATER) ok = false;
          }
        }
        if (!ok) continue;
        const cx = tx * 32 + 16;
        const cy = ty * 32 + 16;
        const nodes = [...state.world.trees, ...state.world.rocks, ...state.world.bushes];
        if (nodes.some((n) => Math.hypot(n.x - cx, n.y - cy) < 55)) continue;
        state.player.x = cx;
        state.player.y = cy;
        return { x: cx, y: cy };
      }
    }
  }
  state.player.x = spawn.x;
  state.player.y = spawn.y;
  return { x: spawn.x, y: spawn.y };
}

/** Stock the inventory the way a mid-game player would carry it. */
function stockInventory(state, wood, stone, berries, meat, cooked) {
  state.inventory.wood = wood;
  state.inventory.stone = stone;
  state.inventory.berries = berries;
  state.inventory.meat = meat;
  state.inventory.cooked = cooked;
}

/**
 * Build with the real rules at a fixed offset from the player. The player walks
 * beside the spot first, exactly as a real player would — so distance and
 * placement rules are honoured, not bypassed.
 */
function buildNear(state, id, dx, dy) {
  const recipe = recipeById(id);
  const x = state.player.x + dx;
  const y = state.player.y + dy;
  // Clear any node that would block placement, the way a player would chop it first.
  for (const list of [state.world.trees, state.world.rocks, state.world.bushes]) {
    for (const n of list) {
      if (Math.hypot(n.x - x, n.y - y) < 60) n.hp = 0;
    }
  }
  const saveX = state.player.x;
  const saveY = state.player.y;
  state.player.x = x + 60;
  state.player.y = y + 10;
  buildAt(state, recipe, x, y);
  state.player.x = saveX;
  state.player.y = saveY;
}

/** Place wolves at fixed offsets around the player, facing them. */
function placeWolves(state, offsets) {
  state.wolves = offsets.map(([dx, dy]) => {
    const w = createWolf(state.player.x + dx, state.player.y + dy);
    w.facing = dx >= 0 ? -1 : 1;
    return w;
  });
}

/**
 * Stage scene `name` on a fresh seeded state and return the screen to draw.
 * The clock is frozen at a fixed time so flames, water and bobbing never vary.
 */
export function stageShot(name, state) {
  state.screen = 'play';
  state.time = 12.5;
  state.paused = false;
  state.buildMode = false;
  const centre = pickClearing(state);

  if (name === '2') {
    // Daytime gathering: chopping a tree, progress bar showing, a boar wandering by.
    state.timeOfDay = 0.3;
    state.day = 1;
    state.isNight = false;
    stockInventory(state, 7, 3, 5, 0, 1);
    const tree = state.world.trees.find((n) => n.hp > 0 && Math.hypot(n.x - centre.x, n.y - centre.y) < 420);
    if (tree) {
      tree.x = centre.x - 70;
      tree.y = centre.y - 40;
      tree.hp = 2;
      state.player.chopTarget = tree;
      state.player.chopProgress = 0.28;
      state.player.x = centre.x;
      state.player.y = centre.y + 10;
      state.player.facing = -1;
      addFloater(state.world, tree.x, tree.y - 30, '+3 Wood', '#ffe9a8');
    }
    const boar = createBoar(centre.x + 260, centre.y - 130);
    boar.facing = -1;
    state.boars = [boar];
    state.message('Chop the tree — Wood +3 per tree.', 99);
    return;
  }

  if (name === '3') {
    // Building: the build menu open, a fresh campfire burning beside the player.
    state.timeOfDay = 0.45;
    state.day = 1;
    state.isNight = false;
    stockInventory(state, 9, 6, 4, 2, 0);
    state.player.x = centre.x;
    state.player.y = centre.y + 40;
    state.buildMode = true;
    state.buildSel = 0;
    buildNear(state, 'campfire', -120, -20);
    state.message('Build menu open — pick a recipe, click to place.', 99);
    return;
  }

  if (name === '4') {
    // Deep night: firelight, the shelter behind, wolves closing in, axe mid-swing.
    state.timeOfDay = 0.82;
    state.day = 2;
    state.night = 2;
    state.isNight = true;
    stockInventory(state, 14, 9, 6, 1, 2);
    state.player.hp = 74;
    state.player.hunger = 58;
    state.player.stamina = 81;
    state.player.x = centre.x;
    state.player.y = centre.y + 30;
    buildNear(state, 'campfire', -70, -10);
    buildNear(state, 'shelter', -260, -90);
    buildNear(state, 'wall', 60, 90);
    buildNear(state, 'wall', 110, 60);
    placeWolves(state, [[-190, 60], [150, -90], [230, 90], [-60, 170]]);
    state.player.swingT = 0.14;
    state.player.swingAngle = 0.5;
    const w = state.wolves[1];
    if (w) {
      w.hp = 18;
      addFloater(state.world, w.x, w.y - 30, '-12', '#ffd23e');
    }
    state.message('Night 2: wolves attack — stay in the firelight!', 99);
    return;
  }

  // Default (shot 1, the cover): dusk at the camp — fire, shelter, walls, wolves at
  // the edge of the light, full HUD, berries and ore scattered in the grass.
  state.timeOfDay = 0.56;
  state.day = 2;
  state.night = 1;
  state.isNight = false;
  stockInventory(state, 12, 8, 6, 2, 1);
  state.player.hp = 82;
  state.player.hunger = 64;
  state.player.stamina = 90;
  state.player.x = centre.x;
  state.player.y = centre.y + 20;
  state.player.facing = -1;
  buildNear(state, 'campfire', -40, -50);
  buildNear(state, 'shelter', -280, -110);
  buildNear(state, 'wall', 90, 80);
  buildNear(state, 'wall', 140, 40);
  buildNear(state, 'wall', 40, 120);
  placeWolves(state, [[-210, 30], [190, -70], [250, 110]]);
  const boar = createBoar(centre.x + 300, centre.y + 150);
  boar.facing = -1;
  state.boars = [boar];
  // A few berries and a stone lying in the grass, as if just gathered.
  state.world.drops.push(
    { x: centre.x + 60, y: centre.y + 90, kind: 'berries', amount: 2, age: 0, bob: 0 },
    { x: centre.x - 120, y: centre.y + 100, kind: 'stone', amount: 1, age: 0, bob: 0 },
  );
  state.message('Dusk — Day 2. The wolves come out at night.', 99);
}
