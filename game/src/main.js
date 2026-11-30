// Ember Isle — the game itself: state, the main loop, day-night rhythm, and every
// keyboard / mouse action. Wires the modules together; holds no drawing or AI itself.
import { DAY_LENGTH, NIGHT_START, NIGHT_END, PLAYER, SCORE, VIEW_W, VIEW_H } from './config.js';
import { mulberry32 } from './random.js';
import { createWorld, nearestNode, addFloater } from './world.js';
import { createPlayer, updatePlayer, eatFood, cookMeat } from './player.js';
import { createBoar, spawnNightWolves, updateCreatures, applyAxeSwing } from './creatures.js';
import { buildAt, recipeById, restAtShelter, RECIPES } from './crafting.js';
import { createInput, takePressed, takeClicks } from './input.js';
import { createAudio } from './audio.js';
import { render, cameraFor } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

/** Build a brand-new run: island, player, creatures, meters, objectives. */
export function createState(seed) {
  const world = createWorld(seed);
  const rng = mulberry32(seed + 999);
  const state = {
    seed,
    rng,
    world,
    player: createPlayer(world.spawn.x, world.spawn.y),
    inventory: { wood: 0, stone: 0, berries: 2, meat: 0, cooked: 0 },
    stats: { gathered: 0, kills: 0, built: 0 },
    objectives: { fire: false, shelter: false, nights: false },
    wolves: [],
    boars: [],
    toasts: [],
    time: 0,
    timeOfDay: 0.08,
    day: 1,
    night: 0,
    isNight: false,
    screen: 'title',
    paused: false,
    buildMode: false,
    buildSel: 0,
    score: 0,
    mouseWorld: null,
    audio: createAudio(),
    message(text, ttl) {
      this.toasts.push({ text, ttl: ttl || 3, age: 0 });
      if (this.toasts.length > 4) this.toasts.shift();
    },
  };
  // Three boars graze the island from the first morning.
  for (let i = 0; i < 3; i += 1) {
    const x = 300 + rng() * 1400;
    const y = 250 + rng() * 900;
    state.boars.push(createBoar(x, y));
  }
  return state;
}

let state = createState(7);
const input = createInput(canvas);

/** Screen position -> world position, through the camera. */
function screenToWorld(sx, sy) {
  const cam = cameraFor(state);
  return { x: sx + cam.x, y: sy + cam.y };
}

/** Start a swing toward a world point (costs stamina, hits creatures in the arc). */
function swingAt(wx, wy) {
  const p = state.player;
  if (p.swingT > 0 || p.stamina < PLAYER.staminaDrainSwing || p.dead) return;
  p.swingT = 0.28;
  p.swingAngle = Math.atan2(wy - p.y, wx - p.x);
  p.facing = wx >= p.x ? 1 : -1;
  p.stamina -= PLAYER.staminaDrainSwing;
  applyAxeSwing(state);
}

/** One click in the world: build, chop, attack, or walk there. */
function handleClick(sx, sy) {
  if (state.screen !== 'play' || state.paused) return;
  const w = screenToWorld(sx, sy);
  const p = state.player;
  if (state.buildMode) {
    const recipe = RECIPES[state.buildSel];
    buildAt(state, recipe, w.x, w.y);
    return;
  }
  // A wolf or boar under the cursor: walk up and swing.
  const creature = [...state.wolves, ...state.boars].find((c) => Math.hypot(c.x - w.x, c.y - w.y) < 40);
  if (creature) {
    const d = Math.hypot(creature.x - p.x, creature.y - p.y);
    if (d < PLAYER.axeRange + 20) swingAt(creature.x, creature.y);
    else {
      p.moveTarget = { x: creature.x, y: creature.y };
      p.chopTarget = null;
    }
    return;
  }
  // A resource node under the cursor: walk up and gather it.
  const node = nearestNode(state.world, w.x, w.y, 40);
  if (node) {
    p.chopTarget = node;
    p.chopProgress = 0;
    p.moveTarget = null;
    return;
  }
  // Empty ground: walk there.
  p.moveTarget = { x: w.x, y: w.y };
  p.chopTarget = null;
}

/** One key press (not a held key): menus, eating, cooking, resting, swinging. */
function handleKey(code) {
  state.audio.resume();
  if (state.screen === 'title') {
    if (code === 'Enter' || code === 'Space') {
      state.screen = 'play';
      state.message('Day 1 — gather Wood and Stone, build a Campfire before dark!', 5);
      announce();
    }
    return;
  }
  if (state.screen === 'over') {
    if (code === 'KeyR' || code === 'Enter') {
      const seed = state.seed;
      state = createState(seed);
      state.screen = 'play';
      window.__ember = state;
      announce();
    }
    return;
  }
  if (code === 'KeyM') {
    state.audio.muted = !state.audio.muted;
    state.message(state.audio.muted ? 'Sound muted (M to unmute).' : 'Sound on.', 2);
    return;
  }
  if (code === 'KeyP') {
    if (state.screen === 'play') {
      state.paused = !state.paused;
      state.screen = state.paused ? 'pause' : 'play';
      announce();
    } else if (state.screen === 'pause') {
      state.paused = false;
      state.screen = 'play';
      announce();
    }
    return;
  }
  if (state.screen !== 'play' || state.paused) return;
  if (code === 'KeyB') {
    state.buildMode = !state.buildMode;
    return;
  }
  if (code === 'Escape') {
    state.buildMode = false;
    return;
  }
  if (state.buildMode && (code === 'Digit1' || code === 'Digit2' || code === 'Digit3')) {
    state.buildSel = Number(code.slice(-1)) - 1;
    return;
  }
  if (code === 'KeyE') eatFood(state, 'berries');
  if (code === 'KeyQ') eatFood(state, 'cooked');
  if (code === 'KeyC') {
    const nearFire = state.world.campfires.some((f) => Math.hypot(f.x - state.player.x, f.y - state.player.y) < 110);
    if (!nearFire) state.message('Stand near a Campfire to cook.', 2.2);
    else if (!cookMeat(state)) state.message('No Raw Meat to cook — hunt a boar.', 2.2);
  }
  if (code === 'KeyR') restAtShelter(state);
  if (code === 'Space') {
    const w = state.mouseWorld || { x: state.player.x + state.player.facing * 60, y: state.player.y };
    swingAt(w.x, w.y);
  }
}

/** Keep the screen-reader status line in step with the screen. */
function announce() {
  const p = state.player;
  const text = state.screen === 'title'
    ? 'Ember Isle. Press Enter to begin.'
    : state.screen === 'over'
      ? `Game over. You survived ${state.day} days. Score ${state.score}. Press R to try again.`
      : state.screen === 'pause'
        ? 'Paused. Press P to resume.'
        : `Day ${state.day}, ${state.isNight ? 'night' : 'day'}. Health ${Math.ceil(p.hp)}, hunger ${Math.ceil(p.hunger)}.`;
  statusEl.textContent = text;
}

/** Advance the day-night clock; spawn the wolf pack as night falls. */
function updateClock(dt) {
  const prevNight = state.isNight;
  const prevTod = state.timeOfDay;
  state.timeOfDay += dt / DAY_LENGTH;
  if (state.timeOfDay >= 1) {
    state.timeOfDay -= 1;
    state.day += 1;
    state.score += SCORE.perDay;
    state.message(`Day ${state.day} — +${SCORE.perDay} score.`, 3);
  }
  state.isNight = state.timeOfDay >= NIGHT_START && state.timeOfDay <= NIGHT_END;
  if (state.isNight && !prevNight) {
    state.night += 1;
    spawnNightWolves(state, state.rng);
  }
  if (!state.isNight && prevNight && state.night >= 3 && !state.objectives.nights) {
    state.objectives.nights = true;
    state.score += SCORE.perDay;
    state.message('You survived 3 nights! The island is yours — keep going for score.', 5);
    state.audio.rest();
  }
  void prevTod;
}

/** One simulation tick. */
function update(dt) {
  state.time += dt;
  updateClock(dt);
  updatePlayer(state, input, dt);
  updateCreatures(state, dt);
  // Toasts and floating labels age out.
  for (const t of state.toasts) t.ttl -= dt;
  state.toasts = state.toasts.filter((t) => t.ttl > 0);
  for (const f of state.world.floaters) f.age += dt;
  state.world.floaters = state.world.floaters.filter((f) => f.age < f.ttl);
  // Mouse world position, for the build ghost and the axe aim.
  if (input.mouse.inside) state.mouseWorld = screenToWorld(input.mouse.x, input.mouse.y);
}

/** One frame: consume input, simulate, draw. */
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;
  for (const code of takePressed(input)) handleKey(code);
  for (const c of takeClicks(input)) handleClick(c.x, c.y);
  if (state.screen === 'play' && !state.paused) update(dt);
  else if (state.screen === 'title') state.time += dt;
  else if (state.screen === 'over') state.time += dt;
  render(state, ctx);
}

// --- boot -------------------------------------------------------------------
const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? Math.floor(seedParam) : 7;
const shot = params.get('shot');
if (shot) {
  // Screenshot mode: stage the scene from the real game and render one frozen frame.
  state = createState(seed);
  stageShot(shot, state);
  render(state, ctx);
  window.__shotReady = true;
  window.__ember = state;
} else {
  state = createState(seed);
  window.__ember = state;
  announce();
  requestAnimationFrame(frame);
}
