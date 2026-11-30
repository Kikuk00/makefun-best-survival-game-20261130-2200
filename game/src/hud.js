// The HUD, drawn in the same hand-painted style as the world: health and
// hunger bars, the day dial, the pack's hotbar, the crafting list, toasts,
// and the title, pause and game-over screens.

import { CONFIG } from './config.js';
import { INVENTORY_SLOTS, canCraft } from './inventory.js';
import { clamp } from './random.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, fraction, fill, label, text) {
  ctx.fillStyle = 'rgba(10, 14, 10, 0.55)';
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = fill;
  const fw = Math.max(h, (w - 4) * clamp(fraction, 0, 1));
  roundRect(ctx, x + 2, y + 2, fw, h - 4, (h - 4) / 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 10, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 10, y + h / 2 + 0.5);
}

/** The in-play HUD: vitals, day dial, pack, crafting, toasts and objective. */
export function drawHud(ctx, state, w, h) {
  const { player, inventory, day, timeOfDay } = state;
  ctx.textBaseline = 'middle';

  // --- Vitals, top left. ---
  bar(ctx, 16, 16, 240, 24, player.health / CONFIG.playerMaxHealth, '#c94f4f', '♥ Health', `${Math.ceil(player.health)}`);
  bar(ctx, 16, 48, 240, 24, player.hunger / CONFIG.playerMaxHunger, '#e08a3c', '🍖 Hunger', `${Math.ceil(player.hunger)}`);
  if (player.hunger < 25) {
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('You are starving — eat berries (E)!', 16, 88);
  }

  // --- Day dial, top centre: a sun/moon arc over the day count. ---
  const cx = w / 2;
  ctx.fillStyle = 'rgba(10, 14, 10, 0.55)';
  roundRect(ctx, cx - 110, 12, 220, 52, 10);
  ctx.fill();
  ctx.strokeStyle = '#f2d06b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, 56, 18, Math.PI, 0);
  ctx.stroke();
  const night = timeOfDay >= CONFIG.dayFraction;
  const arcPos = Math.PI * (1 - (night
    ? (timeOfDay - CONFIG.dayFraction) / (1 - CONFIG.dayFraction)
    : timeOfDay / CONFIG.dayFraction));
  const sx = cx + Math.cos(arcPos) * 18;
  const sy = 56 - Math.sin(arcPos) * 18;
  ctx.fillStyle = night ? '#e8e4d8' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(sx, sy, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${day} — ${night ? 'Night' : 'Daylight'}`, cx, 22);

  // --- The pack, bottom centre. ---
  const slotW = 86;
  const totalW = INVENTORY_SLOTS.length * slotW + (INVENTORY_SLOTS.length - 1) * 8;
  let x = (w - totalW) / 2;
  const y = h - 64;
  ctx.font = 'bold 14px system-ui, sans-serif';
  for (const slot of INVENTORY_SLOTS) {
    ctx.fillStyle = 'rgba(10, 14, 10, 0.6)';
    roundRect(ctx, x, y, slotW, 48, 9);
    ctx.fill();
    ctx.fillStyle = slot.color;
    ctx.beginPath();
    ctx.arc(x + 16, y + 24, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.fillText(slot.label, x + 30, y + 17);
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(String(inventory[slot.key]), x + 30, y + 34);
    ctx.font = 'bold 14px system-ui, sans-serif';
    x += slotW + 8;
  }
  // Equipped gear under the pack.
  const gear = [];
  if (player.hasTorch) gear.push('🔥 Torch lit');
  if (player.hasSpear) gear.push('🗡 Spear ready');
  if (gear.length > 0) {
    ctx.fillStyle = 'rgba(10, 14, 10, 0.6)';
    const gw = 170;
    roundRect(ctx, (w - gw) / 2, y - 30, gw, 22, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.textAlign = 'center';
    ctx.fillText(gear.join('   '), w / 2, y - 19);
  }

  // --- Crafting list, right edge. ---
  const panelW = 244;
  const panelX = w - panelW - 16;
  const rows = Object.entries(CONFIG.recipes);
  const panelH = 34 + rows.length * 34 + 22;
  ctx.fillStyle = 'rgba(10, 14, 10, 0.6)';
  roundRect(ctx, panelX, 16, panelW, panelH, 10);
  ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Craft — press a key', panelX + 12, 34);
  let ry = 56;
  for (const [id, recipe] of rows) {
    const ok = canCraft(inventory, id);
    const cost = Object.entries(recipe.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = ok ? '#ffffff' : 'rgba(255,255,255,0.45)';
    ctx.fillText(`[${recipe.key}] ${recipe.name}`, panelX + 12, ry);
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(cost, panelX + panelW - 12, ry);
    ctx.textAlign = 'left';
    ry += 34;
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('E eat berry · F feed fire · Space swing', panelX + 12, ry + 2);

  // --- Objective line, under the vitals. ---
  ctx.fillStyle = 'rgba(10, 14, 10, 0.55)';
  const obj = state.objective;
  ctx.font = '13px system-ui, sans-serif';
  const objW = ctx.measureText(obj).width + 24;
  roundRect(ctx, 16, 108, objW, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.textAlign = 'left';
  ctx.fillText(obj, 28, 121);

  // --- Toasts, bottom left. ---
  ctx.font = '14px system-ui, sans-serif';
  let ty = h - 84;
  for (const toast of state.toasts.slice(-4)) {
    const alpha = clamp(toast.life, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(10, 14, 10, 0.6)';
    const tw = ctx.measureText(toast.text).width + 20;
    roundRect(ctx, 16, ty - 13, tw, 24, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(toast.text, 26, ty);
    ty -= 30;
  }
  ctx.globalAlpha = 1;
}

/** Title screen: the vale's name, the goal, and the controls. */
export function drawTitle(ctx, w, h) {
  ctx.fillStyle = 'rgba(8, 16, 10, 0.72)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText('EMBERFALL VALE', w / 2, h / 2 - 120);
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText('Gather by day. Keep the fire lit. Survive the night.', w / 2, h / 2 - 82);
  ctx.fillStyle = '#fff';
  ctx.font = '16px system-ui, sans-serif';
  const lines = [
    'WASD / arrows — walk      Mouse — chop, mine, pick, swing',
    'E — eat a berry      F — feed the fire wood      1-4 — craft torch, campfire, palisade, spear',
    'Wolves hunt after dark. Firelight keeps them back. A spear sends them running.',
    'Hunger drains; starving hurts. Berries regrow. Fires burn out — feed them.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h / 2 - 30 + i * 26));
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Click or press Enter to begin', w / 2, h / 2 + 96);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('An original game — no libraries, no network, all art drawn in code.', w / 2, h - 28);
}

/** Pause overlay. */
export function drawPause(ctx, w, h) {
  ctx.fillStyle = 'rgba(8, 12, 8, 0.6)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText('Paused', w / 2, h / 2 - 10);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('P to resume · R to start over', w / 2, h / 2 + 28);
}

/** Game-over screen with the run's tally. */
export function drawGameOver(ctx, state, w, h) {
  ctx.fillStyle = 'rgba(10, 6, 6, 0.78)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8a2a2';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText('The vale claims another wanderer', w / 2, h / 2 - 90);
  ctx.fillStyle = '#fff';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(`You survived ${state.day} ${state.day === 1 ? 'day' : 'days'} in Emberfall Vale.`, w / 2, h / 2 - 44);
  ctx.font = '16px system-ui, sans-serif';
  const lines = [
    `Resources gathered: ${state.stats.gathered}`,
    `Wolves driven off: ${state.stats.wolvesSlain}`,
    `Campfires built: ${state.stats.firesBuilt} · Palisades raised: ${state.stats.wallsBuilt}`,
    `Score: ${state.score}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h / 2 - 6 + i * 26));
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press R to wander again', w / 2, h / 2 + 116);
}
