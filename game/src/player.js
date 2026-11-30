// Ember Isle — the survivor: movement, gathering, eating, swinging the axe and the
// survival meters (health, hunger, stamina) that tick down over the day.
import { PLAYER, GATHER, FOOD, WORLD_PX_W, WORLD_PX_H } from './config.js';
import { tileAtPx, T_WATER, nearestNode, addFloater, addDrop } from './world.js';

/** Fresh player state at the island's spawn point. */
export function createPlayer(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    facing: 1,
    moving: false,
    running: false,
    hp: PLAYER.maxHp,
    hunger: PLAYER.maxHunger,
    stamina: PLAYER.maxStamina,
    swingT: 0,
    swingAngle: 0,
    swingHitDone: false,
    chopTarget: null,
    chopProgress: 0,
    moveTarget: null,
    hurtT: 0,
    dead: false,
  };
}

/** Circle-vs-node collision: keep the player out of trees, rocks and bushes. */
function collideNodes(player, world) {
  for (const node of [...world.trees, ...world.rocks, ...world.bushes]) {
    if (node.hp <= 0) continue;
    const dx = player.x - node.x;
    const dy = player.y - node.y;
    const r = PLAYER.radius + 13;
    const d2 = dx * dx + dy * dy;
    if (d2 < r * r && d2 > 0.01) {
      const d = Math.sqrt(d2);
      const push = (r - d) / d;
      player.x += dx * push;
      player.y += dy * push;
    }
  }
}

function collideWalls(player, world) {
  for (const w of world.walls) {
    const dx = player.x - w.x;
    const dy = player.y - w.y;
    const r = PLAYER.radius + 13;
    const d2 = dx * dx + dy * dy;
    if (d2 < r * r && d2 > 0.01) {
      const d = Math.sqrt(d2);
      const push = (r - d) / d;
      player.x += dx * push;
      player.y += dy * push;
    }
  }
}

/** Walk the player toward a point, stopping at `stopDist`. Returns true when arrived. */
export function walkToward(player, world, tx, ty, dt, stopDist) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d <= stopDist) return true;
  const speed = PLAYER.walkSpeed;
  const step = Math.min(d - stopDist, speed * dt);
  player.x += (dx / d) * step;
  player.y += (dy / d) * step;
  player.facing = dx >= 0 ? 1 : -1;
  player.moving = true;
  collideNodes(player, world);
  collideWalls(player, world);
  return false;
}

/** One chop hit on the current target: progress, yield, node depletion, drops. */
export function applyChopHit(state) {
  const target = state.player.chopTarget;
  if (!target || target.hp <= 0) {
    state.player.chopTarget = null;
    state.player.chopProgress = 0;
    return;
  }
  const spec = GATHER[target.kind];
  target.hp -= 1;
  state.player.chopProgress = 0;
  state.audio.chop();
  state.stats.gathered += 1;
  const key = Object.keys(spec.yield)[0];
  const amount = spec.yield[key];
  state.inventory[key] = (state.inventory[key] || 0) + amount;
  addFloater(state.world, target.x, target.y - 24, `+${amount} ${spec.label}`, '#ffe9a8');
  if (target.hp <= 0) {
    addFloater(state.world, target.x, target.y - 44, `${spec.label} cleared!`, '#ffffff');
    // A felled tree drops one bonus log nearby; a spent bush drops one last berry.
    if (target.kind === 'tree') addDrop(state.world, target.x + 18, target.y + 10, 'wood', 1);
    if (target.kind === 'bush') addDrop(state.world, target.x - 16, target.y + 12, 'berries', 2);
    state.player.chopTarget = null;
    state.audio.pickup();
  }
}

/** Eat one unit of `kind` from the inventory (berries / meat / cooked). */
export function eatFood(state, kind) {
  if ((state.inventory[kind] || 0) <= 0) return false;
  const food = FOOD[kind];
  if (!food) return false;
  state.inventory[kind] -= 1;
  state.player.hunger = Math.min(PLAYER.maxHunger, state.player.hunger + food.hunger);
  state.player.hp = Math.max(0, Math.min(PLAYER.maxHp, state.player.hp + food.hp));
  const label = kind === 'berries' ? 'Berries' : kind === 'meat' ? 'Raw Meat' : 'Cooked Meat';
  addFloater(state.world, state.player.x, state.player.y - 30, `Ate ${label} +${food.hunger} Hunger`, '#9be28a');
  state.audio.eat();
  state.message(`Ate ${label}. Hunger ${Math.round(state.player.hunger)}.`, 2.2);
  return true;
}

/** Cook one raw meat at a nearby lit campfire into cooked meat. */
export function cookMeat(state) {
  if ((state.inventory.meat || 0) <= 0) return false;
  state.inventory.meat -= 1;
  state.inventory.cooked = (state.inventory.cooked || 0) + 1;
  addFloater(state.world, state.player.x, state.player.y - 30, 'Cooked Meat +1', '#ffb36b');
  state.audio.cook();
  state.message('Cooked meat over the campfire. +42 Hunger when eaten.', 2.5);
  return true;
}

/**
 * Advance the player one tick: keyboard movement, click-to-move, auto-walk to a chop
 * target, chopping, stamina and hunger drains, starvation damage, shelter healing.
 * Returns nothing; mutates state.
 */
export function updatePlayer(state, input, dt) {
  const p = state.player;
  if (p.dead) return;
  if (p.hurtT > 0) p.hurtT -= dt;
  if (p.swingT > 0) p.swingT -= dt;

  // --- movement -----------------------------------------------------------
  let mx = 0;
  let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  const wantRun = input.run && p.stamina > 1 && (mx !== 0 || my !== 0);
  const speed = wantRun ? PLAYER.runSpeed : PLAYER.walkSpeed;
  p.moving = mx !== 0 || my !== 0;
  p.running = wantRun;
  if (p.moving) {
    const len = Math.hypot(mx, my);
    const nx = p.x + (mx / len) * speed * dt;
    const ny = p.y + (my / len) * speed * dt;
    // Water blocks the player; try each axis separately so hugging a shore slides.
    if (tileAtPx(state.world, nx, p.y) !== T_WATER) p.x = nx;
    if (tileAtPx(state.world, p.x, ny) !== T_WATER) p.y = ny;
    p.x = Math.max(PLAYER.radius, Math.min(WORLD_PX_W - PLAYER.radius, p.x));
    p.y = Math.max(PLAYER.radius, Math.min(WORLD_PX_H - PLAYER.radius, p.y));
    if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
    p.moveTarget = null;
    p.chopTarget = null;
    p.chopProgress = 0;
    collideNodes(p, state.world);
    collideWalls(p, state.world);
    if (wantRun) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrainRun * dt);
  } else if (p.moveTarget) {
    // Click-to-move: walk to the clicked ground point.
    const arrived = walkToward(p, state.world, p.moveTarget.x, p.moveTarget.y, dt, 4);
    if (arrived) p.moveTarget = null;
  } else if (p.chopTarget) {
    // Auto-walk to the node, then chop it hit by hit.
    const t = p.chopTarget;
    if (t.hp <= 0) {
      p.chopTarget = null;
      p.chopProgress = 0;
    } else {
      const arrived = walkToward(p, state.world, t.x, t.y, dt, 46);
      if (arrived) {
        p.moving = false;
        p.chopProgress += dt;
        if (p.chopProgress >= GATHER[t.kind].hitTime) applyChopHit(state);
      }
    }
  }

  // --- stamina ------------------------------------------------------------
  if (!wantRun && p.stamina < PLAYER.maxStamina) {
    p.stamina = Math.min(PLAYER.maxStamina, p.stamina + PLAYER.staminaRegen * dt);
  }

  // --- hunger, starvation, shelter healing --------------------------------
  p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * dt);
  if (p.hunger <= 0) {
    p.hp -= PLAYER.starveDps * dt;
    if (Math.floor(state.time * 2) !== Math.floor((state.time - dt) * 2)) {
      addFloater(state.world, p.x, p.y - 30, 'Starving!', '#ff7a7a');
    }
  }
  const nearShelter = state.world.shelters.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < 90);
  if (nearShelter && state.isNight && p.hp < PLAYER.maxHp) {
    p.hp = Math.min(PLAYER.maxHp, p.hp + PLAYER.shelterHeal * dt);
  }

  // --- pickups ------------------------------------------------------------
  for (const drop of state.world.drops) {
    drop.age += dt;
    if (Math.hypot(drop.x - p.x, drop.y - p.y) < 30) {
      state.inventory[drop.kind] = (state.inventory[drop.kind] || 0) + drop.amount;
      addFloater(state.world, drop.x, drop.y - 18, `+${drop.amount} ${drop.kind}`, '#ffe9a8');
      state.audio.pickup();
      drop.taken = true;
    }
  }
  state.world.drops = state.world.drops.filter((d) => !d.taken && d.age < 120);

  // --- death --------------------------------------------------------------
  if (p.hp <= 0) {
    p.hp = 0;
    p.dead = true;
    state.screen = 'over';
    state.audio.gameover();
  }
}
