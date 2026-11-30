// Ember Isle — the island itself: terrain grid, resource nodes, buildings, drops and
// floating combat text. Everything placed here comes from the world's seed.
import { TILE, WORLD_W, WORLD_H, WORLD_PX_W, WORLD_PX_H, GATHER } from './config.js';
import { mulberry32, randInt, hash2 } from './random.js';

// Terrain ids.
export const T_GRASS = 0;
export const T_FOREST = 1;
export const T_SAND = 2;
export const T_WATER = 3;
export const T_ROCKGROUND = 4;

/** Build a fresh island for `seed`. Returns the world object the rest of the game shares. */
export function createWorld(seed) {
  const rng = mulberry32(seed);
  const tiles = new Uint8Array(WORLD_W * WORLD_H);
  for (let y = 0; y < WORLD_H; y += 1) {
    for (let x = 0; x < WORLD_W; x += 1) {
      tiles[y * WORLD_W + x] = T_GRASS;
    }
  }

  // A lake in the north-west and a sea edge along the south, both ringed with sand.
  const lake = { cx: 13, cy: 9, rx: 9, ry: 6 };
  const paintWater = (cx, cy, rx, ry) => {
    for (let y = Math.max(0, cy - ry - 1); y <= Math.min(WORLD_H - 1, cy + ry + 1); y += 1) {
      for (let x = Math.max(0, cx - rx - 1); x <= Math.min(WORLD_W - 1, cx + rx + 1); x += 1) {
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        const d = dx * dx + dy * dy;
        if (d <= 1) tiles[y * WORLD_W + x] = T_WATER;
        else if (d <= 1.35) tiles[y * WORLD_W + x] = T_SAND;
      }
    }
  };
  paintWater(lake.cx, lake.cy, lake.rx, lake.ry);
  for (let y = WORLD_H - 4; y < WORLD_H; y += 1) {
    for (let x = 0; x < WORLD_W; x += 1) tiles[y * WORLD_W + x] = T_WATER;
  }
  for (let x = 0; x < WORLD_W; x += 1) tiles[(WORLD_H - 5) * WORLD_W + x] = T_SAND;

  // Forest patches and rocky ground, scattered by the seed.
  const patches = [];
  for (let i = 0; i < 7; i += 1) {
    patches.push({ cx: randInt(rng, 6, WORLD_W - 7), cy: randInt(rng, 5, WORLD_H - 9), r: randInt(rng, 4, 7) });
  }
  for (const p of patches) {
    for (let y = p.cy - p.r; y <= p.cy + p.r; y += 1) {
      for (let x = p.cx - p.r; x <= p.cx + p.r; x += 1) {
        if (x < 1 || y < 1 || x >= WORLD_W - 1 || y >= WORLD_H - 1) continue;
        const dx = x - p.cx;
        const dy = y - p.cy;
        if (dx * dx + dy * dy <= p.r * p.r && tiles[y * WORLD_W + x] === T_GRASS) {
          tiles[y * WORLD_W + x] = T_FOREST;
        }
      }
    }
  }
  for (let i = 0; i < 4; i += 1) {
    const cx = randInt(rng, 6, WORLD_W - 7);
    const cy = randInt(rng, 5, WORLD_H - 9);
    const r = randInt(rng, 3, 5);
    for (let y = cy - r; y <= cy + r; y += 1) {
      for (let x = cx - r; x <= cx + r; x += 1) {
        if (x < 1 || y < 1 || x >= WORLD_W - 1 || y >= WORLD_H - 1) continue;
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r * r && tiles[y * WORLD_W + x] === T_GRASS) {
          tiles[y * WORLD_W + x] = T_ROCKGROUND;
        }
      }
    }
  }

  const world = {
    seed,
    tiles,
    trees: [],
    rocks: [],
    bushes: [],
    campfires: [],
    shelters: [],
    walls: [],
    drops: [],
    floaters: [],
    spawn: { x: WORLD_PX_W / 2, y: WORLD_PX_H / 2 },
  };

  const isLand = (x, y) => {
    if (x < 1 || y < 1 || x >= WORLD_W - 1 || y >= WORLD_H - 1) return false;
    const t = tiles[y * WORLD_W + x];
    return t !== T_WATER;
  };
  const farFromSpawn = (x, y) => {
    const dx = x * TILE + TILE / 2 - world.spawn.x;
    const dy = y * TILE + TILE / 2 - world.spawn.y;
    return dx * dx + dy * dy > 220 * 220;
  };
  const scatter = (count, kind, terrainOk) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 40) {
      guard += 1;
      const x = randInt(rng, 2, WORLD_W - 3);
      const y = randInt(rng, 2, WORLD_H - 3);
      if (!isLand(x, y) || !farFromSpawn(x, y)) continue;
      const t = tiles[y * WORLD_W + x];
      if (!terrainOk(t)) continue;
      const px = x * TILE + TILE / 2 + randInt(rng, -6, 6);
      const py = y * TILE + TILE / 2 + randInt(rng, -6, 6);
      const node = { kind, x: px, y: py, hp: GATHER[kind].hits, maxHp: GATHER[kind].hits, sway: rng() * Math.PI * 2 };
      if (kind === 'tree') world.trees.push(node);
      else if (kind === 'rock') world.rocks.push(node);
      else world.bushes.push(node);
      placed += 1;
    }
  };
  scatter(96, 'tree', (t) => t === T_GRASS || t === T_FOREST);
  scatter(42, 'rock', (t) => t === T_ROCKGROUND || t === T_GRASS);
  scatter(26, 'bush', (t) => t === T_GRASS || t === T_FOREST);
  return world;
}

/** Terrain id at a tile coordinate (out of bounds reads as water). */
export function tileAt(world, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return T_WATER;
  return world.tiles[ty * WORLD_W + tx];
}

/** Terrain id at a pixel position. */
export function tileAtPx(world, px, py) {
  return tileAt(world, Math.floor(px / TILE), Math.floor(py / TILE));
}

/** True when a circle of `radius` at (x, y) overlaps water. */
export function hitsWater(world, x, y, radius) {
  const x0 = Math.floor((x - radius) / TILE);
  const x1 = Math.floor((x + radius) / TILE);
  const y0 = Math.floor((y - radius) / TILE);
  const y1 = Math.floor((y + radius) / TILE);
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      if (tileAt(world, tx, ty) === T_WATER) return true;
    }
  }
  return false;
}

/** All resource nodes in one list, for gather targeting and rendering. */
export function allNodes(world) {
  return [...world.trees, ...world.rocks, ...world.bushes];
}

/** Nearest living node of any kind within `maxDist` of (x, y), or null. */
export function nearestNode(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist * maxDist;
  for (const node of allNodes(world)) {
    if (node.hp <= 0) continue;
    const dx = node.x - x;
    const dy = node.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

/** Nearest lit campfire to (x, y) within `maxDist`, or null. */
export function nearestCampfire(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist * maxDist;
  for (const fire of world.campfires) {
    const dx = fire.x - x;
    const dy = fire.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = fire;
    }
  }
  return best;
}

/** Nearest shelter to (x, y) within `maxDist`, or null. */
export function nearestShelter(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist * maxDist;
  for (const s of world.shelters) {
    const dx = s.x - x;
    const dy = s.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

/** Add a floating "+N Wood" style label that drifts up and fades. */
export function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color: color || '#ffffff', ttl: 1.1, age: 0 });
}

/** Drop a pickup (kind: berries/meat/cooked/wood/stone) that the player collects by walking over. */
export function addDrop(world, x, y, kind, amount) {
  world.drops.push({ x, y, kind, amount, age: 0, bob: 0 });
}

/** Per-tile colour jitter, deterministic from the seed. */
export function tileJitter(seed, tx, ty) {
  return hash2(tx, ty, seed);
}
