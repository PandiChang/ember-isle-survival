// Ember Isle — crafting: build recipes, placement rules and what each building does.
// A build spends resources, plants the building on the island, and scores the objective.
import { RECIPES, SCORE, TILE } from './config.js';
import { hitsWater, nearestNode, addFloater } from './world.js';

export { RECIPES };

/** The recipe for `id`, or null. */
export function recipeById(id) {
  return RECIPES.find((r) => r.id === id) || null;
}

/** True when the inventory can pay the recipe's cost. */
export function canAfford(inventory, recipe) {
  return Object.entries(recipe.cost).every(([k, v]) => (inventory[k] || 0) >= v);
}

/** Pay a recipe's cost out of the inventory (assumes canAfford passed). */
export function payCost(inventory, recipe) {
  for (const [k, v] of Object.entries(recipe.cost)) inventory[k] -= v;
}

/** Human-readable cost line, e.g. "2 Wood + 1 Stone". */
export function costText(recipe) {
  const parts = [];
  if (recipe.cost.wood) parts.push(`${recipe.cost.wood} Wood`);
  if (recipe.cost.stone) parts.push(`${recipe.cost.stone} Stone`);
  return parts.length ? parts.join(' + ') : 'Free';
}

/**
 * Why a building cannot go at (x, y): water, too close to another building, or on top
 * of a resource node. Returns a reason string, or null when the spot is fine.
 */
export function placementProblem(state, recipe, x, y) {
  if (hitsWater(state.world, x, y, 24)) return 'Too close to water';
  for (const f of state.world.campfires) {
    if (Math.hypot(f.x - x, f.y - y) < 56) return 'Too close to another building';
  }
  for (const s of state.world.shelters) {
    if (Math.hypot(s.x - x, s.y - y) < 84) return 'Too close to another building';
  }
  for (const w of state.world.walls) {
    if (Math.hypot(w.x - x, w.y - y) < 40) return 'Too close to another building';
  }
  const node = nearestNode(state.world, x, y, 30);
  if (node) return 'A resource is in the way';
  if (Math.hypot(state.player.x - x, state.player.y - y) > 130) return 'Too far away — walk closer';
  return null;
}

/**
 * Place the building: spend the cost, plant it, mark the objective, score it.
 * Returns true on success, false with a toast explaining why not.
 */
export function buildAt(state, recipe, x, y) {
  if (!canAfford(state.inventory, recipe)) {
    const missing = Object.entries(recipe.cost)
      .filter(([k, v]) => (state.inventory[k] || 0) < v)
      .map(([k, v]) => `${v - (state.inventory[k] || 0)} more ${k === 'wood' ? 'Wood' : 'Stone'}`)
      .join(', ');
    state.message(`Not enough materials: need ${missing}.`, 2.5);
    state.audio.deny();
    return false;
  }
  const problem = placementProblem(state, recipe, x, y);
  if (problem) {
    state.message(problem, 2.2);
    state.audio.deny();
    return false;
  }
  payCost(state.inventory, recipe);
  if (recipe.id === 'campfire') {
    state.world.campfires.push({ x, y, lit: true, flame: 0 });
    addFloater(state.world, x, y - 40, 'Campfire built!', '#ffb36b');
    state.objectives.fire = true;
  } else if (recipe.id === 'shelter') {
    state.world.shelters.push({ x, y });
    addFloater(state.world, x, y - 52, 'Shelter built!', '#9be28a');
    state.objectives.shelter = true;
  } else if (recipe.id === 'wall') {
    // Walls snap to the tile grid so a fence line stays tidy.
    const wx = Math.floor(x / TILE) * TILE + TILE / 2;
    const wy = Math.floor(y / TILE) * TILE + TILE / 2;
    state.world.walls.push({ x: wx, y: wy });
    addFloater(state.world, wx, wy - 30, 'Wall raised!', '#e8d9a0');
  }
  state.stats.built += 1;
  state.score += SCORE.perBuild;
  state.audio.build();
  state.message(`${recipe.name} built!`, 2.2);
  return true;
}

/**
 * Rest at a shelter through the night: jump to dawn, heal, spend hunger.
 * Only at night and only standing near a shelter.
 */
export function restAtShelter(state) {
  const s = state.world.shelters.find((sh) => Math.hypot(sh.x - state.player.x, sh.y - state.player.y) < 90);
  if (!s) {
    state.message('No shelter nearby. Build one first (B).', 2.5);
    return false;
  }
  if (!state.isNight) {
    state.message('You can only rest at night.', 2.2);
    return false;
  }
  state.player.hunger = Math.max(0, state.player.hunger - 25);
  state.player.hp = Math.min(100, state.player.hp + 20);
  state.timeOfDay = 0.04;
  state.day += 1;
  state.night += 1;
  state.wolves = [];
  state.message(`You rest until dawn — Day ${state.day}. +20 HP, -25 Hunger.`, 4);
  state.audio.rest();
  return true;
}
