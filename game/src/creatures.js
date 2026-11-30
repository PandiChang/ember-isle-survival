// Ember Isle — creatures: night wolves that hunt the player but fear campfire light,
// and day boars that wander, flee when struck, and drop meat.
import { WOLF, BOAR, PLAYER } from './config.js';
import { nearestCampfire, addFloater, addDrop, hitsWater } from './world.js';

/** Fresh wolf, spawned at (x, y). */
export function createWolf(x, y, hp) {
  return {
    kind: 'wolf',
    x,
    y,
    hp: hp || WOLF.hp,
    maxHp: WOLF.hp,
    attackT: 0,
    wanderA: 0,
    hurtT: 0,
    facing: 1,
  };
}

/** Fresh boar, spawned at (x, y). */
export function createBoar(x, y) {
  return {
    kind: 'boar',
    x,
    y,
    hp: BOAR.hp,
    maxHp: BOAR.hp,
    attackT: 0,
    wanderA: 0,
    wanderT: 0,
    fleeT: 0,
    hurtT: 0,
    facing: 1,
  };
}

/** How many wolves the coming night sends: more each night the player survives. */
export function wolvesForNight(night) {
  return 2 + night;
}

/**
 * Spawn the night's wolf pack at the dark edges of the world, at least 260px from the
 * player so they arrive as a threat on the horizon, never on top of the player.
 */
export function spawnNightWolves(state, rng) {
  const count = wolvesForNight(state.night);
  const p = state.player;
  let placed = 0;
  let guard = 0;
  while (placed < count && guard < 200) {
    guard += 1;
    const edge = Math.floor(rng() * 4);
    let x;
    let y;
    if (edge === 0) { x = rng() * 1800 + 100; y = 60; }
    else if (edge === 1) { x = rng() * 1800 + 100; y = 1420; }
    else if (edge === 2) { x = 60; y = rng() * 1300 + 100; }
    else { x = 1980; y = rng() * 1300 + 100; }
    if (Math.hypot(x - p.x, y - p.y) < 280) continue;
    if (hitsWater(state.world, x, y, 20)) continue;
    state.wolves.push(createWolf(x, y));
    placed += 1;
  }
  if (placed > 0) {
    state.message(`Night ${state.night}: ${placed} wolves stalk the dark…`, 4);
    state.audio.howl();
  }
  return placed;
}

/** Push a creature out of wall circles and water (wolves and boars walk the land). */
function collideWorld(state, c, radius) {
  for (const w of state.world.walls) {
    const dx = c.x - w.x;
    const dy = c.y - w.y;
    const r = radius + 13;
    const d2 = dx * dx + dy * dy;
    if (d2 < r * r && d2 > 0.01) {
      const d = Math.sqrt(d2);
      const push = (r - d) / d;
      c.x += dx * push;
      c.y += dy * push;
    }
  }
  if (hitsWater(state.world, c.x, c.y, 10)) {
    // Nudge back toward the island centre when it blunders into water.
    const cx = 1024;
    const cy = 768;
    const dx = cx - c.x;
    const dy = cy - c.y;
    const d = Math.hypot(dx, dy) || 1;
    c.x += (dx / d) * 4;
    c.y += (dy / d) * 4;
  }
}

/** One wolf tick: stalk the player, keep out of campfire glow, attack in range. */
function updateWolf(state, wolf, dt) {
  const p = state.player;
  if (wolf.hurtT > 0) wolf.hurtT -= dt;
  if (wolf.attackT > 0) wolf.attackT -= dt;
  const dx = p.x - wolf.x;
  const dy = p.y - wolf.y;
  const dist = Math.hypot(dx, dy) || 1;
  wolf.facing = dx >= 0 ? 1 : -1;

  // Campfire glow is a wall of light: a wolf paces its edge instead of crossing it.
  const fire = nearestCampfire(state.world, wolf.x, wolf.y, WOLF.fireKeepOut + 40);
  let tx = p.x;
  let ty = p.y;
  if (fire) {
    const fd = Math.hypot(wolf.x - fire.x, wolf.y - fire.y);
    if (fd < WOLF.fireKeepOut) {
      // Circle the fire at its edge, waiting for the player to step out.
      const ang = Math.atan2(wolf.y - fire.y, wolf.x - fire.x) + dt * 0.55;
      tx = fire.x + Math.cos(ang) * WOLF.fireKeepOut;
      ty = fire.y + Math.sin(ang) * WOLF.fireKeepOut;
    }
  }
  const tdx = tx - wolf.x;
  const tdy = ty - wolf.y;
  const td = Math.hypot(tdx, tdy) || 1;
  if (td > 4) {
    const step = Math.min(td, WOLF.speed * dt);
    wolf.x += (tdx / td) * step;
    wolf.y += (tdy / td) * step;
  }
  collideWorld(state, wolf, WOLF.radius);

  // Attack when close enough to the player (and not held back by firelight).
  if (dist < WOLF.radius + PLAYER.radius + 8 && wolf.attackT <= 0 && !p.dead) {
    const inGlow = state.world.campfires.some(
      (f) => Math.hypot(p.x - f.x, p.y - f.y) < WOLF.fireKeepOut,
    );
    if (!inGlow) {
      wolf.attackT = WOLF.attackCooldown;
      p.hp = Math.max(0, p.hp - WOLF.damage);
      p.hurtT = 0.35;
      addFloater(state.world, p.x, p.y - 30, `-${WOLF.damage} HP`, '#ff6b6b');
      state.audio.hurt();
      if (p.hp <= 0) {
        p.dead = true;
        state.screen = 'over';
        state.audio.gameover();
      }
    }
  }
}

/** One boar tick: graze and wander; flee when hurt; charge only when cornered. */
function updateBoar(state, boar, dt) {
  const p = state.player;
  if (boar.hurtT > 0) boar.hurtT -= dt;
  if (boar.attackT > 0) boar.attackT -= dt;
  boar.wanderT -= dt;
  if (boar.wanderT <= 0) {
    boar.wanderT = 2 + state.rng() * 3;
    boar.wanderA = state.rng() * Math.PI * 2;
  }
  let mx = Math.cos(boar.wanderA);
  let my = Math.sin(boar.wanderA);
  let speed = BOAR.speed * 0.45;
  const dist = Math.hypot(p.x - boar.x, p.y - boar.y);
  if (boar.fleeT > 0) {
    boar.fleeT -= dt;
    mx = (boar.x - p.x) / (dist || 1);
    my = (boar.y - p.y) / (dist || 1);
    speed = BOAR.speed * 1.5;
  } else if (dist < 46 && boar.attackT <= 0 && !p.dead) {
    // A cornered boar shoves the player, then backs off.
    boar.attackT = BOAR.attackCooldown;
    p.hp = Math.max(0, p.hp - BOAR.damage);
    p.hurtT = 0.3;
    addFloater(state.world, p.x, p.y - 30, `-${BOAR.damage} HP`, '#ff9a7a');
    state.audio.hurt();
    boar.fleeT = 1.2;
    if (p.hp <= 0) {
      p.dead = true;
      state.screen = 'over';
      state.audio.gameover();
    }
  }
  boar.x += mx * speed * dt;
  boar.y += my * speed * dt;
  if (mx !== 0) boar.facing = mx > 0 ? 1 : -1;
  collideWorld(state, boar, BOAR.radius);
}

/**
 * The player's axe swing: hits every wolf and boar inside range and in front of the
 * swing, with knockback, damage numbers and a kill reward (boars drop meat).
 */
export function applyAxeSwing(state) {
  const p = state.player;
  const angle = p.swingAngle;
  const hitOne = (c, radius) => {
    const dx = c.x - p.x;
    const dy = c.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > PLAYER.axeRange + radius) return;
    const a = Math.atan2(dy, dx);
    let diff = a - angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > PLAYER.axeArc) return;
    c.hp -= PLAYER.axeDamage;
    c.hurtT = 0.25;
    const kb = 26;
    c.x += (dx / (d || 1)) * kb;
    c.y += (dy / (d || 1)) * kb;
    addFloater(state.world, c.x, c.y - 26, `-${PLAYER.axeDamage}`, '#ffd23e');
    state.audio.swing();
    if (c.hp <= 0) {
      state.stats.kills += 1;
      addFloater(state.world, c.x, c.y - 46, c.kind === 'wolf' ? 'Wolf driven off!' : 'Boar down! +2 Meat', '#9be28a');
      if (c.kind === 'boar') {
        addDrop(state.world, c.x + 10, c.y, 'meat', BOAR.meatDrop);
      }
      c.gone = true;
    }
  };
  for (const w of state.wolves) hitOne(w, WOLF.radius);
  for (const b of state.boars) hitOne(b, BOAR.radius);
  state.wolves = state.wolves.filter((w) => !w.gone);
  state.boars = state.boars.filter((b) => !b.gone);
}

/** Advance all creatures one tick; returns nothing. */
export function updateCreatures(state, dt) {
  for (const w of state.wolves) updateWolf(state, w, dt);
  for (const b of state.boars) updateBoar(state, b, dt);
  state.wolves = state.wolves.filter((w) => w.hp > 0);
  state.boars = state.boars.filter((b) => b.hp > 0);
}
