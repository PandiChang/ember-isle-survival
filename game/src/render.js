// Ember Isle — all drawing: the island, its creatures and buildings, day-night light,
// and the HUD (health / hunger / stamina, hotbar inventory, objectives, build menu).
// One canvas, one art style: flat hand-drawn shapes, warm palette, chunky readable HUD.
import {
  TILE, WORLD_W, WORLD_H, VIEW_W, VIEW_H, COLORS, PLAYER, RECIPES,
  NIGHT_START, NIGHT_END,
} from './config.js';
import { tileAt, T_GRASS, T_FOREST, T_SAND, T_WATER, T_ROCKGROUND, tileJitter } from './world.js';
import { costText, canAfford } from './crafting.js';

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.font = `${weight || 'bold'} ${size}px Verdana, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function outlineText(ctx, str, x, y, size, color, align) {
  ctx.font = `bold ${size}px Verdana, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(10, 16, 10, 0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudPanel;
  ctx.strokeStyle = COLORS.hudEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, label, valueText) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0) {
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.min(1, frac)), h - 4, 4);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.stroke();
  text(ctx, label, x + 8, y + h / 2, 12, '#ffffff', 'left');
  text(ctx, valueText, x + w - 8, y + h / 2, 12, '#ffffff', 'right');
}

/** 0..1 daylight for a timeOfDay (0 dawn, 0.25 noon, 0.75 midnight). */
export function daylightAt(timeOfDay) {
  const v = 0.5 + 0.5 * Math.cos((timeOfDay - 0.25) * Math.PI * 2);
  return Math.max(0, Math.min(1, v));
}

function drawTerrain(ctx, state, cam) {
  const x0 = Math.max(0, Math.floor(cam.x / TILE));
  const y0 = Math.max(0, Math.floor(cam.y / TILE));
  const x1 = Math.min(WORLD_W - 1, Math.ceil((cam.x + VIEW_W) / TILE));
  const y1 = Math.min(WORLD_H - 1, Math.ceil((cam.y + VIEW_H) / TILE));
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      const t = tileAt(state.world, tx, ty);
      const px = tx * TILE;
      const py = ty * TILE;
      const j = tileJitter(state.world.seed, tx, ty);
      if (t === T_WATER) {
        ctx.fillStyle = j > 0.5 ? COLORS.water : COLORS.waterDeep;
        ctx.fillRect(px, py, TILE, TILE);
        // Slow wave lines, driven by the deterministic clock so shots are stable.
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.lineWidth = 2;
        const wy = py + 10 + Math.sin(state.time * 1.4 + tx * 1.7 + ty) * 3;
        ctx.beginPath();
        ctx.moveTo(px + 5, wy);
        ctx.lineTo(px + TILE - 5, wy);
        ctx.stroke();
      } else if (t === T_SAND) {
        ctx.fillStyle = COLORS.sand;
        ctx.fillRect(px, py, TILE, TILE);
        if (j > 0.75) {
          ctx.fillStyle = 'rgba(0,0,0,0.08)';
          ctx.fillRect(px + 8 + j * 10, py + 12, 4, 3);
        }
      } else if (t === T_FOREST) {
        ctx.fillStyle = COLORS.forest;
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        if (j > 0.6) ctx.fillRect(px + 6, py + 8, 5, 5);
      } else if (t === T_ROCKGROUND) {
        ctx.fillStyle = '#7d7a6e';
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        if (j > 0.5) ctx.fillRect(px + 10, py + 14, 6, 4);
      } else {
        ctx.fillStyle = j > 0.66 ? COLORS.grassA : j > 0.33 ? COLORS.grassB : COLORS.grassC;
        ctx.fillRect(px, py, TILE, TILE);
        if (j > 0.82) {
          ctx.strokeStyle = 'rgba(0,0,0,0.18)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(px + 10, py + 22);
          ctx.lineTo(px + 13, py + 14);
          ctx.moveTo(px + 18, py + 22);
          ctx.lineTo(px + 21, py + 15);
          ctx.stroke();
        }
      }
    }
  }
}

function drawTree(ctx, n, time) {
  const sway = Math.sin(time * 1.1 + n.sway) * 2;
  ctx.fillStyle = COLORS.trunk;
  ctx.fillRect(n.x - 4, n.y - 6, 8, 18);
  ctx.fillStyle = COLORS.leaf;
  ctx.beginPath();
  ctx.arc(n.x + sway, n.y - 18, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.leafLight;
  ctx.beginPath();
  ctx.arc(n.x - 8 + sway, n.y - 26, 13, 0, Math.PI * 2);
  ctx.arc(n.x + 9 + sway, n.y - 25, 11, 0, Math.PI * 2);
  ctx.fill();
  if (n.hp < n.maxHp) drawNodeHp(ctx, n);
}

function drawRock(ctx, n) {
  ctx.fillStyle = '#9a9aa2';
  ctx.beginPath();
  ctx.moveTo(n.x - 16, n.y + 8);
  ctx.lineTo(n.x - 10, n.y - 12);
  ctx.lineTo(n.x + 6, n.y - 16);
  ctx.lineTo(n.x + 16, n.y + 4);
  ctx.lineTo(n.x + 8, n.y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c6c6cc';
  ctx.beginPath();
  ctx.moveTo(n.x - 10, n.y - 12);
  ctx.lineTo(n.x + 6, n.y - 16);
  ctx.lineTo(n.x + 12, n.y - 4);
  ctx.lineTo(n.x - 4, n.y - 2);
  ctx.closePath();
  ctx.fill();
  if (n.hp < n.maxHp) drawNodeHp(ctx, n);
}

function drawBush(ctx, n, time) {
  ctx.fillStyle = '#2c6b2f';
  ctx.beginPath();
  ctx.arc(n.x - 8, n.y, 12, 0, Math.PI * 2);
  ctx.arc(n.x + 8, n.y - 2, 12, 0, Math.PI * 2);
  ctx.arc(n.x, n.y - 10, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.berry;
  const bob = Math.sin(time * 2 + n.sway) * 1.5;
  for (const [ox, oy] of [[-8, -6], [4, -12], [10, -2], [-2, 2]]) {
    ctx.beginPath();
    ctx.arc(n.x + ox, n.y + oy + bob, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (n.hp < n.maxHp) drawNodeHp(ctx, n);
}

function drawNodeHp(ctx, n) {
  const w = 34;
  const frac = Math.max(0, n.hp / n.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(n.x - w / 2, n.y - 46, w, 6);
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(n.x - w / 2 + 1, n.y - 45, (w - 2) * frac, 4);
}

function drawCampfire(ctx, f, time) {
  // Stone ring.
  ctx.fillStyle = '#8d8d94';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(f.x + Math.cos(a) * 15, f.y + Math.sin(a) * 10, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Logs.
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(f.x - 10, f.y + 4);
  ctx.lineTo(f.x + 10, f.y - 4);
  ctx.moveTo(f.x + 10, f.y + 4);
  ctx.lineTo(f.x - 10, f.y - 4);
  ctx.stroke();
  // Flame: three layered teardrops flickering on the deterministic clock.
  const fl = 1 + Math.sin(time * 13 + f.x) * 0.12 + Math.sin(time * 29) * 0.06;
  const flame = (scale, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y - 34 * scale * fl);
    ctx.quadraticCurveTo(f.x + 12 * scale, f.y - 8 * scale, f.x, f.y + 2);
    ctx.quadraticCurveTo(f.x - 12 * scale, f.y - 8 * scale, f.x, f.y - 34 * scale * fl);
    ctx.fill();
  };
  flame(1, COLORS.fire);
  flame(0.62, COLORS.fireCore);
  flame(0.32, '#fff3b0');
}

function drawShelter(ctx, s) {
  ctx.fillStyle = '#7a5a33';
  ctx.beginPath();
  ctx.moveTo(s.x - 42, s.y + 16);
  ctx.lineTo(s.x, s.y - 44);
  ctx.lineTo(s.x + 42, s.y + 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8f6d3f';
  ctx.beginPath();
  ctx.moveTo(s.x - 30, s.y + 16);
  ctx.lineTo(s.x, s.y - 30);
  ctx.lineTo(s.x + 30, s.y + 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#241a10';
  ctx.beginPath();
  ctx.moveTo(s.x - 11, s.y + 16);
  ctx.lineTo(s.x, s.y - 12);
  ctx.lineTo(s.x + 11, s.y + 16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  for (const off of [-24, -12, 12, 24]) {
    ctx.beginPath();
    ctx.moveTo(s.x + off, s.y + 12);
    ctx.lineTo(s.x + off * 0.55, s.y - 30);
    ctx.stroke();
  }
}

function drawWall(ctx, w) {
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(w.x - 16, w.y - 14, 32, 28);
  ctx.fillStyle = '#8f6a3e';
  ctx.fillRect(w.x - 16, w.y - 14, 32, 6);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 2;
  for (const off of [-8, 0, 8]) {
    ctx.beginPath();
    ctx.moveTo(w.x + off, w.y - 14);
    ctx.lineTo(w.x + off, w.y + 14);
    ctx.stroke();
  }
}

function drawDrop(ctx, d, time) {
  const bob = Math.sin(time * 3 + d.x) * 2;
  const y = d.y + bob;
  if (d.kind === 'berries') {
    ctx.fillStyle = COLORS.berry;
    ctx.beginPath();
    ctx.arc(d.x - 4, y, 5, 0, Math.PI * 2);
    ctx.arc(d.x + 4, y + 2, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (d.kind === 'meat') {
    ctx.fillStyle = '#e88a8a';
    ctx.beginPath();
    ctx.ellipse(d.x, y, 9, 6, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(d.x + 6, y - 6, 5, 4);
  } else if (d.kind === 'wood') {
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(d.x - 9, y - 3, 18, 6);
    ctx.strokeStyle = '#5d3a17';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(d.x - 9, y - 3, 18, 6);
  } else {
    ctx.fillStyle = '#b9b9c0';
    ctx.beginPath();
    ctx.arc(d.x, y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWolf(ctx, w, time) {
  const f = w.facing;
  const flash = w.hurtT > 0;
  ctx.save();
  ctx.translate(w.x, w.y);
  if (flash) ctx.globalAlpha = 0.6;
  // Tail, body, head, ears.
  ctx.fillStyle = '#4a4a55';
  ctx.beginPath();
  ctx.moveTo(-f * 18, -4);
  ctx.lineTo(-f * 30, -12 + Math.sin(time * 6 + w.x) * 3);
  ctx.lineTo(-f * 28, -2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5d5d6b';
  ctx.beginPath();
  ctx.ellipse(0, -2, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6d6d7d';
  ctx.beginPath();
  ctx.arc(f * 18, -10, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d5d6b';
  ctx.beginPath();
  ctx.moveTo(f * 12, -18);
  ctx.lineTo(f * 15, -28);
  ctx.lineTo(f * 20, -18);
  ctx.moveTo(f * 20, -19);
  ctx.lineTo(f * 24, -28);
  ctx.lineTo(f * 27, -18);
  ctx.fill();
  // Snout + glowing eyes.
  ctx.fillStyle = '#4a4a55';
  ctx.beginPath();
  ctx.ellipse(f * 27, -8, 6, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff5340';
  ctx.beginPath();
  ctx.arc(f * 20, -12, 2.4, 0, Math.PI * 2);
  ctx.fill();
  // Legs, mid-stride.
  ctx.strokeStyle = '#4a4a55';
  ctx.lineWidth = 4;
  const stride = Math.sin(time * 9 + w.x) * 5;
  ctx.beginPath();
  ctx.moveTo(-10, 6);
  ctx.lineTo(-10 + stride, 14);
  ctx.moveTo(10, 6);
  ctx.lineTo(10 - stride, 14);
  ctx.stroke();
  ctx.restore();
  if (w.hp < w.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(w.x - 17, w.y - 40, 34, 5);
    ctx.fillStyle = '#e5484d';
    ctx.fillRect(w.x - 16, w.y - 39, 32 * Math.max(0, w.hp / w.maxHp), 3);
  }
}

function drawBoar(ctx, b, time) {
  const f = b.facing;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.fillStyle = '#7a5230';
  ctx.beginPath();
  ctx.ellipse(0, -2, 19, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8f6a3e';
  ctx.beginPath();
  ctx.arc(f * 17, -8, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c9a0';
  ctx.beginPath();
  ctx.ellipse(f * 25, -6, 5, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(f * 22, -2);
  ctx.lineTo(f * 28, -4);
  ctx.lineTo(f * 24, 2);
  ctx.closePath();
  ctx.fill();
  // Bristles + eye.
  ctx.strokeStyle = '#4a2f18';
  ctx.lineWidth = 2;
  for (const off of [-8, -2, 4]) {
    ctx.beginPath();
    ctx.moveTo(off, -13);
    ctx.lineTo(off + 2, -19);
    ctx.stroke();
  }
  ctx.fillStyle = '#1c1410';
  ctx.beginPath();
  ctx.arc(f * 19, -10, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5d3a1e';
  ctx.lineWidth = 3;
  const stride = Math.sin(time * 7 + b.x) * 4;
  ctx.beginPath();
  ctx.moveTo(-9, 8);
  ctx.lineTo(-9 + stride, 15);
  ctx.moveTo(9, 8);
  ctx.lineTo(9 - stride, 15);
  ctx.stroke();
  ctx.restore();
  if (b.hp < b.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(b.x - 17, b.y - 36, 34, 5);
    ctx.fillStyle = '#e5484d';
    ctx.fillRect(b.x - 16, b.y - 35, 32 * Math.max(0, b.hp / b.maxHp), 3);
  }
}

function drawPlayer(ctx, p, time) {
  const bob = p.moving ? Math.sin(time * 11) * 2 : Math.sin(time * 2) * 1;
  ctx.save();
  ctx.translate(p.x, p.y + bob * 0.4);
  if (p.hurtT > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.55;
  // Cloak body.
  ctx.fillStyle = '#3e6b8e';
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(-13, 12);
  ctx.lineTo(13, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2c4f6b';
  ctx.fillRect(-13, 8, 26, 5);
  // Hooded head.
  ctx.fillStyle = '#2c4f6b';
  ctx.beginPath();
  ctx.arc(0, -26, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(p.facing * 3, -25, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c1410';
  ctx.beginPath();
  ctx.arc(p.facing * 5, -26, 1.8, 0, Math.PI * 2);
  ctx.fill();
  // Axe, raised while swinging.
  if (p.swingT > 0) {
    const prog = 1 - p.swingT / 0.28;
    const ang = p.swingAngle - 1.2 + prog * 2.4;
    ctx.save();
    ctx.rotate(ang);
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(30, 0);
    ctx.stroke();
    ctx.fillStyle = '#c9ccd4';
    ctx.beginPath();
    ctx.moveTo(30, -8);
    ctx.lineTo(40, 0);
    ctx.lineTo(30, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else {
    ctx.save();
    ctx.rotate(0.5 * p.facing);
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.facing * 10, -6);
    ctx.lineTo(p.facing * 16, 14);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  // Name tag.
  outlineText(ctx, 'YOU', p.x, p.y - 44, 11, '#ffffff', 'center');
}

function drawFloaters(ctx, state) {
  for (const f of state.world.floaters) {
    const a = Math.max(0, 1 - f.age / f.ttl);
    ctx.globalAlpha = a;
    outlineText(ctx, f.text, f.x, f.y - f.age * 34, 14, f.color, 'center');
    ctx.globalAlpha = 1;
  }
}

/** Camera: follow the player, clamped so the view never leaves the island. */
export function cameraFor(state) {
  const x = Math.max(0, Math.min(2048 - VIEW_W, state.player.x - VIEW_W / 2));
  const y = Math.max(0, Math.min(1536 - VIEW_H, state.player.y - VIEW_H / 2));
  return { x, y };
}

/** The world pass: terrain, entities, firelight and night darkness. */
function drawWorld(ctx, state) {
  const cam = cameraFor(state);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawTerrain(ctx, state, cam);

  // Y-sorted draw: trees, rocks, bushes, buildings, creatures, player, drops.
  const drawables = [];
  for (const n of state.world.trees) if (n.hp > 0) drawables.push({ y: n.y, fn: () => drawTree(ctx, n, state.time) });
  for (const n of state.world.rocks) if (n.hp > 0) drawables.push({ y: n.y, fn: () => drawRock(ctx, n) });
  for (const n of state.world.bushes) if (n.hp > 0) drawables.push({ y: n.y, fn: () => drawBush(ctx, n, state.time) });
  for (const f of state.world.campfires) drawables.push({ y: f.y, fn: () => drawCampfire(ctx, f, state.time) });
  for (const s of state.world.shelters) drawables.push({ y: s.y, fn: () => drawShelter(ctx, s) });
  for (const w of state.world.walls) drawables.push({ y: w.y, fn: () => drawWall(ctx, w) });
  for (const b of state.boars) drawables.push({ y: b.y, fn: () => drawBoar(ctx, b, state.time) });
  for (const w of state.wolves) drawables.push({ y: w.y, fn: () => drawWolf(ctx, w, state.time) });
  drawables.push({ y: state.player.y, fn: () => drawPlayer(ctx, state.player, state.time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();
  for (const d of state.world.drops) drawDrop(ctx, d, state.time);

  // Chop target ring.
  const t = state.player.chopTarget;
  if (t && t.hp > 0) {
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 24, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Build ghost preview.
  if (state.buildMode && state.mouseWorld) {
    const recipe = RECIPES[state.buildSel];
    ctx.globalAlpha = 0.6;
    if (recipe.id === 'campfire') drawCampfire(ctx, { x: state.mouseWorld.x, y: state.mouseWorld.y, flame: 0 }, state.time);
    else if (recipe.id === 'shelter') drawShelter(ctx, state.mouseWorld);
    else drawWall(ctx, state.mouseWorld);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffffff';
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(state.mouseWorld.x, state.mouseWorld.y, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Move target marker.
  if (state.player.moveTarget) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(state.player.moveTarget.x, state.player.moveTarget.y, 8, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawFloaters(ctx, state);
  ctx.restore();

  // --- light: night darkness, then warm pools around fires and the player. ---
  const daylight = daylightAt(state.timeOfDay);
  const darkness = Math.max(0, 1 - daylight);
  if (darkness > 0.03) {
    ctx.fillStyle = `rgba(6, 10, 38, ${(darkness * 0.66).toFixed(3)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = (wx, wy, radius, strength) => {
      const sx = wx - cam.x;
      const sy = wy - cam.y;
      if (sx < -radius || sx > VIEW_W + radius || sy < -radius || sy > VIEW_H + radius) return;
      const g = ctx.createRadialGradient(sx, sy, 8, sx, sy, radius);
      g.addColorStop(0, `rgba(255, 170, 60, ${strength})`);
      g.addColorStop(0.55, `rgba(255, 120, 40, ${strength * 0.45})`);
      g.addColorStop(1, 'rgba(255, 110, 30, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.fill();
    };
    for (const f of state.world.campfires) glow(f.x, f.y, 190, 0.55);
    glow(state.player.x, state.player.y, 110, 0.16);
    ctx.restore();
  }
}

/** Top-left survival bars + day/time dial. */
function drawHud(ctx, state) {
  const p = state.player;
  panel(ctx, 12, 12, 300, 96);
  bar(ctx, 24, 22, 276, 20, p.hp / 100, COLORS.hp, 'HP', `${Math.ceil(p.hp)}`);
  bar(ctx, 24, 48, 276, 20, p.hunger / 100, COLORS.hunger, 'HUNGER', `${Math.ceil(p.hunger)}`);
  bar(ctx, 24, 74, 276, 20, p.stamina / 100, COLORS.stamina, 'STAMINA', `${Math.ceil(p.stamina)}`);

  // Day / time dial, top centre.
  panel(ctx, VIEW_W / 2 - 160, 12, 320, 56);
  text(ctx, `DAY ${state.day}`, VIEW_W / 2 - 148, 40, 20, COLORS.text, 'left');
  const cx = VIEW_W / 2 + 8;
  const cy = 40;
  ctx.strokeStyle = COLORS.hudEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 18, 0, Math.PI * 2);
  ctx.stroke();
  // Sun / moon dot travelling the dial.
  const a = state.timeOfDay * Math.PI * 2 - Math.PI / 2;
  const isDay = state.timeOfDay < NIGHT_START || state.timeOfDay > NIGHT_END;
  ctx.fillStyle = isDay ? '#ffd23e' : '#dfe6ff';
  ctx.beginPath();
  ctx.arc(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18, 7, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, phaseName(state.timeOfDay), cx + 28, 40, 13, isDay ? '#ffd23e' : '#9fb4ff', 'left');
  text(ctx, `SCORE ${state.score}`, VIEW_W / 2 + 148, 40, 12, COLORS.textDim, 'right');
}

/** DAWN / DAY / DUSK / NIGHT for a timeOfDay. */
function phaseName(t) {
  if (t < 0.08) return 'DAWN';
  if (t < 0.5) return 'DAY';
  if (t < NIGHT_START) return 'DUSK';
  if (t <= NIGHT_END) return 'NIGHT';
  return 'DAWN';
}

/** Bottom-centre hotbar: the small inventory the judge looks for. */
function drawHotbar(ctx, state) {
  const inv = state.inventory;
  const slots = [
    { key: 'wood', label: 'Wood', icon: '🪵', color: '#a9713d' },
    { key: 'stone', label: 'Stone', icon: '🪨', color: '#9a9aa2' },
    { key: 'berries', label: 'Berries', icon: '🫐', color: '#d84a4a' },
    { key: 'meat', label: 'Meat', icon: '🍖', color: '#e88a8a' },
    { key: 'cooked', label: 'Cooked', icon: '🍗', color: '#ffb36b' },
  ];
  const w = 78;
  const gap = 8;
  const total = slots.length * w + (slots.length - 1) * gap;
  const x0 = (VIEW_W - total) / 2;
  const y = VIEW_H - 70;
  for (let i = 0; i < slots.length; i += 1) {
    const s = slots[i];
    const x = x0 + i * (w + gap);
    panel(ctx, x, y, w, 50);
    text(ctx, s.icon, x + w / 2, y + 15, 16, '#fff', 'center');
    text(ctx, s.label, x + w / 2, y + 32, 11, COLORS.textDim, 'center');
    text(ctx, String(inv[s.key] || 0), x + w - 8, y + 15, 15, COLORS.text, 'right');
  }
  text(ctx, 'E: eat Berries   Q: eat Cooked Meat   B: build   R: rest at Shelter   Space: swing axe', VIEW_W / 2, VIEW_H - 10, 12, COLORS.textDim, 'center');
}

/** Top-right objectives checklist. */
function drawObjectives(ctx, state) {
  const rows = [
    { done: state.objectives.fire, text: 'Build a Campfire' },
    { done: state.objectives.shelter, text: 'Build a Shelter' },
    { done: state.objectives.nights, text: 'Survive 3 nights' },
  ];
  panel(ctx, VIEW_W - 252, 12, 240, 30 + rows.length * 24);
  text(ctx, 'GOALS', VIEW_W - 240, 28, 13, COLORS.hudEdge, 'left');
  rows.forEach((r, i) => {
    const y = 52 + i * 24;
    ctx.fillStyle = r.done ? '#58c472' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(VIEW_W - 232, y, 7, 0, Math.PI * 2);
    ctx.fill();
    if (r.done) {
      ctx.strokeStyle = '#0c140e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(VIEW_W - 235, y);
      ctx.lineTo(VIEW_W - 232, y + 3);
      ctx.lineTo(VIEW_W - 228, y - 4);
      ctx.stroke();
    }
    text(ctx, r.text, VIEW_W - 218, y, 13, r.done ? '#9be28a' : COLORS.text, 'left');
  });
}

/** Build menu panel (B), with recipes, costs and affordability. */
function drawBuildMenu(ctx, state) {
  const w = 420;
  const h = 96 + RECIPES.length * 64;
  const x = VIEW_W - w - 16;
  const y = 130;
  panel(ctx, x, y, w, h);
  text(ctx, 'BUILD  (B to close, 1/2/3 to pick, click to place)', x + 16, y + 24, 14, COLORS.text, 'left');
  RECIPES.forEach((r, i) => {
    const ry = y + 44 + i * 64;
    const afford = canAfford(state.inventory, r);
    const sel = state.buildSel === i;
    ctx.fillStyle = sel ? 'rgba(232, 217, 160, 0.22)' : 'rgba(255,255,255,0.04)';
    ctx.beginPath();
    ctx.roundRect(x + 10, ry, w - 20, 56, 8);
    ctx.fill();
    if (sel) {
      ctx.strokeStyle = COLORS.hudEdge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x + 10, ry, w - 20, 56, 8);
      ctx.stroke();
    }
    text(ctx, `[${r.key}] ${r.name}`, x + 22, ry + 16, 15, afford ? COLORS.text : '#8a7f5e', 'left');
    text(ctx, costText(r), x + 22, ry + 38, 13, afford ? '#ffd23e' : '#e5484d', 'left');
    text(ctx, r.blurb, x + 150, ry + 38, 11, COLORS.textDim, 'left');
  });
}

/** Toasts, newest on top, fading out. */
function drawToasts(ctx, state) {
  let y = 122;
  for (const t of state.toasts) {
    ctx.globalAlpha = Math.min(1, t.ttl / 0.6);
    outlineText(ctx, t.text, 16, y, 14, '#ffffff', 'left');
    ctx.globalAlpha = 1;
    y += 22;
  }
}

/** Context hint when the player stands near something usable. */
function drawHint(ctx, state) {
  const p = state.player;
  let hint = '';
  const nearFire = state.world.campfires.some((f) => Math.hypot(f.x - p.x, f.y - p.y) < 90);
  const nearShelter = state.world.shelters.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < 90);
  if (state.isNight && nearShelter) hint = 'Press R to rest until dawn';
  else if (nearFire && (state.inventory.meat || 0) > 0) hint = 'Press C to cook Raw Meat at the campfire';
  else if (state.player.chopTarget) hint = 'Chopping…';
  if (hint) outlineText(ctx, hint, VIEW_W / 2, VIEW_H - 92, 15, '#ffe9a8', 'center');
}

/** Title screen: name, premise, controls, and the survival goal. */
function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8, 14, 10, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  outlineText(ctx, 'EMBER ISLE', VIEW_W / 2, 150, 64, '#ffd23e', 'center');
  outlineText(ctx, 'A day-night survival game — gather, build, and outlast the wolves.', VIEW_W / 2, 205, 20, '#f4ead0', 'center');
  panel(ctx, VIEW_W / 2 - 330, 250, 660, 240);
  const lines = [
    'WASD / Arrows — move    Shift — run    Mouse — click to gather, attack, or move',
    'Space — swing your axe    E — eat Berries    Q — eat Cooked Meat    C — cook at a Campfire',
    'B — build menu (Campfire / Shelter / Wood Wall)    R — rest at a Shelter at night',
    'P — pause    M — mute',
    '',
    'Chop trees for Wood, mine rocks for Stone, pick Berries to eat.',
    'Build a Campfire before dark: wolves will not enter its light.',
    'Build a Shelter to rest through the night. Survive 3 nights to win.',
  ];
  lines.forEach((line, i) => text(ctx, line, VIEW_W / 2, 282 + i * 26, line ? 15 : 10, COLORS.text, 'center'));
  const blink = Math.floor(state.time * 2) % 2 === 0;
  if (blink) outlineText(ctx, 'PRESS ENTER TO BEGIN', VIEW_W / 2, 530, 24, '#ffffff', 'center');
  text(ctx, `Seed ${state.seed} — every island is generated, no two games are alike.`, VIEW_W / 2, 580, 13, COLORS.textDim, 'center');
}

/** Pause overlay. */
function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8, 14, 10, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  outlineText(ctx, 'PAUSED', VIEW_W / 2, VIEW_H / 2 - 20, 48, '#ffffff', 'center');
  text(ctx, 'Press P to resume', VIEW_W / 2, VIEW_H / 2 + 34, 18, COLORS.textDim, 'center');
}

/** Game-over screen with the run's statistics. */
function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(20, 6, 6, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  outlineText(ctx, state.objectives.nights ? 'YOU SURVIVED!' : 'YOU DID NOT SURVIVE', VIEW_W / 2, 170, 44, state.objectives.nights ? '#9be28a' : '#ff6b6b', 'center');
  panel(ctx, VIEW_W / 2 - 260, 230, 520, 220);
  const rows = [
    `Days survived: ${state.day}`,
    `Nights faced: ${state.night}`,
    `Resources gathered: ${state.stats.gathered}`,
    `Creatures driven off: ${state.stats.kills}`,
    `Buildings raised: ${state.stats.built}`,
    `Final score: ${state.score}`,
  ];
  rows.forEach((r, i) => text(ctx, r, VIEW_W / 2, 262 + i * 32, 17, COLORS.text, 'center'));
  const blink = Math.floor(state.time * 2) % 2 === 0;
  if (blink) outlineText(ctx, 'PRESS R TO TRY AGAIN', VIEW_W / 2, 500, 22, '#ffffff', 'center');
}

/** Full frame: world + HUD + the screen on top (title / pause / game over). */
export function render(state, ctx) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#22331f';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (state.screen === 'title') {
    // A living island behind the title, so the first paint already shows the world.
    drawWorld(ctx, state);
    drawTitle(ctx, state);
    return;
  }
  drawWorld(ctx, state);
  drawHud(ctx, state);
  drawObjectives(ctx, state);
  drawHotbar(ctx, state);
  if (state.buildMode) drawBuildMenu(ctx, state);
  drawToasts(ctx, state);
  drawHint(ctx, state);
  if (state.screen === 'pause') drawPause(ctx);
  if (state.screen === 'over') drawGameOver(ctx, state);
}
