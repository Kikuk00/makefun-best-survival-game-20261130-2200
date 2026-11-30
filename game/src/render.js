// Everything the eye sees: the vale, its trees and stones, the wanderer, the
// wolves, the firelight, and the dark that closes in after dusk. All art is
// drawn in code — no images, no fonts fetched, nothing off the page.

import { CONFIG } from './config.js';
import { clamp } from './random.js';

// A reusable offscreen canvas for the night-darkness mask.
let darkCanvas = null;
let darkCtx = null;

function darknessAt(timeOfDay) {
  if (timeOfDay < 0.5) return 0;
  if (timeOfDay < 0.62) return ((timeOfDay - 0.5) / 0.12) * 0.85;
  if (timeOfDay < 0.96) return 0.85;
  return ((1 - timeOfDay) / 0.04) * 0.85;
}

export function isNightTime(timeOfDay) {
  return timeOfDay >= CONFIG.dayFraction;
}

/** Draw one frame of the world. `state` carries world, player, wolves, settlement. */
export function drawWorld(ctx, state, camera, timeSeconds) {
  const { world, player, wolves, settlement, particles, weather } = state;
  const w = camera.w;
  const h = camera.h;
  const ox = camera.x - w / 2;
  const oy = camera.y - h / 2;

  // --- Ground: mottled grass in two tones, patched by hand-drawn noise. ---
  ctx.fillStyle = '#5d8a43';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(-ox, -oy);
  ctx.fillStyle = 'rgba(0,0,0,0.05)';
  for (let i = 0; i < 260; i++) {
    const gx = ((i * 173) % CONFIG.worldWidth);
    const gy = ((i * 311) % CONFIG.worldHeight);
    ctx.beginPath();
    ctx.ellipse(gx, gy, 34 + (i % 5) * 9, 22 + (i % 3) * 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Meadow patches, lighter grass where the flowers grow.
  ctx.fillStyle = 'rgba(190,220,120,0.20)';
  for (const f of world.flowers.slice(0, 30)) {
    ctx.beginPath();
    ctx.ellipse(f.x, f.y, 46, 30, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawPond(ctx, world, timeSeconds);
  drawGrassAndFlowers(ctx, world, camera, timeSeconds);

  // --- Entities, sorted by y so nearer things overlap farther ones. ---
  const drawables = [];
  for (const t of world.trees) drawables.push({ y: t.y, draw: () => drawTree(ctx, t, timeSeconds) });
  for (const r of world.rocks) drawables.push({ y: r.y, draw: () => drawRock(ctx, r) });
  for (const b of world.bushes) drawables.push({ y: b.y, draw: () => drawBush(ctx, b) });
  for (const t of world.tufts) if (!t.taken) drawables.push({ y: t.y, draw: () => drawTuft(ctx, t) });
  for (const fire of settlement.campfires) drawables.push({ y: fire.y, draw: () => drawCampfire(ctx, fire, timeSeconds) });
  for (const wall of settlement.palisades) drawables.push({ y: wall.y, draw: () => drawPalisade(ctx, wall) });
  for (const wolf of wolves) if (!wolf.dead) drawables.push({ y: wolf.y, draw: () => drawWolf(ctx, wolf, timeSeconds) });
  drawables.push({ y: player.y, draw: () => drawPlayer(ctx, player, timeSeconds) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  drawParticles(ctx, particles);
  drawRain(ctx, weather, camera);
  ctx.restore();

  // --- Night: a dark veil with holes of warm light. ---
  const dark = darknessAt(state.timeOfDay);
  if (dark > 0.01) {
    if (!darkCanvas) {
      darkCanvas = document.createElement('canvas');
      darkCtx = darkCanvas.getContext('2d');
    }
    if (darkCanvas.width !== w || darkCanvas.height !== h) {
      darkCanvas.width = w;
      darkCanvas.height = h;
    }
    darkCtx.clearRect(0, 0, w, h);
    darkCtx.globalCompositeOperation = 'source-over';
    darkCtx.fillStyle = `rgba(8, 12, 34, ${dark})`;
    darkCtx.fillRect(0, 0, w, h);
    darkCtx.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r) => {
      const g = darkCtx.createRadialGradient(x, y, r * 0.15, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      darkCtx.fillStyle = g;
      darkCtx.beginPath();
      darkCtx.arc(x, y, r, 0, Math.PI * 2);
      darkCtx.fill();
    };
    hole(player.x - ox, player.y - oy, player.hasTorch ? CONFIG.torchLightRadius : 95);
    for (const fire of settlement.campfires) {
      if (fire.lit) hole(fire.x - ox, fire.y - oy, CONFIG.campfireLightRadius + fire.flicker * 60);
    }
    ctx.drawImage(darkCanvas, 0, 0);
    drawFireflies(ctx, weather, camera, ox, oy, timeSeconds);
  }

  // Cloud shadows drift over the grass in daylight.
  if (dark < 0.4) {
    ctx.save();
    ctx.translate(-ox, -oy);
    ctx.fillStyle = 'rgba(20, 30, 60, 0.10)';
    for (const cloud of weather.clouds) {
      ctx.beginPath();
      ctx.ellipse(cloud.x, cloud.y, cloud.rx, cloud.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Hurt flash and a soft vignette.
  if (player.hurtFlash > 0) {
    ctx.fillStyle = `rgba(200, 30, 30, ${player.hurtFlash * 0.5})`;
    ctx.fillRect(0, 0, w, h);
  }
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
}

function drawPond(ctx, world, t) {
  const p = world.pond;
  ctx.fillStyle = '#3f7d9e';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  for (let i = 0; i < 5; i++) {
    const a = (t * 0.25 + i * 1.3) % (Math.PI * 2);
    ctx.beginPath();
    ctx.ellipse(p.x + Math.cos(a) * p.rx * 0.6, p.y + Math.sin(a) * p.ry * 0.55, 26, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#6fae7e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, p.rx + 4, p.ry + 4, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawGrassAndFlowers(ctx, world, camera, t) {
  ctx.strokeStyle = 'rgba(40, 90, 30, 0.55)';
  ctx.lineWidth = 1.5;
  for (const g of world.grassBlades) {
    if (g.x < camera.x - camera.w / 2 - 20 || g.x > camera.x + camera.w / 2 + 20) continue;
    if (g.y < camera.y - camera.h / 2 - 20 || g.y > camera.y + camera.h / 2 + 20) continue;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x + g.lean * 6, g.y - 9);
    ctx.stroke();
  }
  for (const f of world.flowers) {
    ctx.fillStyle = f.color;
    const bob = Math.sin(t * 1.4 + f.phase) * 1.5;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(f.x + Math.cos(a) * 3.4, f.y + bob + Math.sin(a) * 3.4, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.arc(f.x, f.y + bob, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTree(ctx, tree, t) {
  const sway = Math.sin(t * 0.9 + tree.sway) * 3;
  const s = tree.size;
  // Trunk and shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(tree.x, tree.y + 8, 20 * s, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(tree.x - 4 * s, tree.y - 6, 8 * s, 16);
  if (tree.kind === 'pine') {
    ctx.fillStyle = '#2e6b34';
    for (let i = 0; i < 3; i++) {
      const wdt = (46 - i * 12) * s;
      const yy = tree.y - 8 - i * 20 * s;
      ctx.beginPath();
      ctx.moveTo(tree.x + sway * (i + 1) * 0.3 - wdt / 2, yy);
      ctx.lineTo(tree.x + sway * (i + 1) * 0.3, yy - 30 * s);
      ctx.lineTo(tree.x + sway * (i + 1) * 0.3 + wdt / 2, yy);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#3f7d33';
    ctx.beginPath();
    ctx.arc(tree.x + sway, tree.y - 34 * s, 26 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4c8f3c';
    ctx.beginPath();
    ctx.arc(tree.x + sway - 14 * s, tree.y - 22 * s, 17 * s, 0, Math.PI * 2);
    ctx.arc(tree.x + sway + 14 * s, tree.y - 22 * s, 17 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Chop marks: the tree thins as it is cut.
  if (tree.hitsLeft < CONFIG.treeHits) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(tree.x - 8 * s, tree.y - 4, 4, 8);
  }
}

function drawRock(ctx, rock) {
  const s = rock.size;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(rock.x, rock.y + 8, 20 * s, 6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8d97a3';
  ctx.beginPath();
  ctx.moveTo(rock.x - 20 * s, rock.y + 6);
  ctx.lineTo(rock.x - 12 * s, rock.y - 14 * s);
  ctx.lineTo(rock.x + 8 * s, rock.y - 18 * s);
  ctx.lineTo(rock.x + 20 * s, rock.y + 2);
  ctx.lineTo(rock.x + 10 * s, rock.y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#aab4bf';
  ctx.beginPath();
  ctx.moveTo(rock.x - 12 * s, rock.y - 14 * s);
  ctx.lineTo(rock.x + 8 * s, rock.y - 18 * s);
  ctx.lineTo(rock.x + 2 * s, rock.y - 4);
  ctx.closePath();
  ctx.fill();
  if (rock.hitsLeft < CONFIG.rockHits) {
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rock.x - 6, rock.y - 12);
    ctx.lineTo(rock.x + 6, rock.y + 2);
    ctx.stroke();
  }
}

function drawBush(ctx, bush) {
  const s = bush.size;
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.ellipse(bush.x, bush.y + 8, 22 * s, 6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2f6b2a';
  ctx.beginPath();
  ctx.arc(bush.x, bush.y - 4 * s, 18 * s, 0, Math.PI * 2);
  ctx.arc(bush.x - 12 * s, bush.y + 2, 12 * s, 0, Math.PI * 2);
  ctx.arc(bush.x + 12 * s, bush.y + 2, 12 * s, 0, Math.PI * 2);
  ctx.fill();
  if (bush.berriesLeft > 0) {
    ctx.fillStyle = '#d94f6a';
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05;
      ctx.beginPath();
      ctx.arc(bush.x + Math.cos(a) * 12 * s, bush.y - 4 * s + Math.sin(a) * 8 * s, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTuft(ctx, tuft) {
  ctx.strokeStyle = '#d8c25a';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(tuft.x + i * 4, tuft.y);
    ctx.quadraticCurveTo(tuft.x + i * 6, tuft.y - 10, tuft.x + i * 9, tuft.y - 16);
    ctx.stroke();
  }
}

function drawCampfire(ctx, fire, t) {
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(fire.x, fire.y + 10, 26, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Stone ring.
  ctx.fillStyle = '#7d838c';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(fire.x + Math.cos(a) * 20, fire.y + Math.sin(a) * 9, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Log teepee.
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 4;
  for (const tilt of [-0.5, 0, 0.5]) {
    ctx.beginPath();
    ctx.moveTo(fire.x + Math.sin(tilt) * 14, fire.y + 8);
    ctx.lineTo(fire.x - Math.sin(tilt) * 4, fire.y - 12);
    ctx.stroke();
  }
  if (fire.lit) {
    const flick = 1 + Math.sin(t * 9 + fire.x) * 0.12 + fire.flicker;
    ctx.fillStyle = 'rgba(255, 150, 50, 0.25)';
    ctx.beginPath();
    ctx.arc(fire.x, fire.y - 8, 30 * flick, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff7b2f';
    ctx.beginPath();
    ctx.moveTo(fire.x - 10 * flick, fire.y + 4);
    ctx.quadraticCurveTo(fire.x - 12 * flick, fire.y - 18 * flick, fire.x, fire.y - 26 * flick);
    ctx.quadraticCurveTo(fire.x + 12 * flick, fire.y - 18 * flick, fire.x + 10 * flick, fire.y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(fire.x - 5, fire.y + 4);
    ctx.quadraticCurveTo(fire.x - 6, fire.y - 10, fire.x, fire.y - 15 * flick);
    ctx.quadraticCurveTo(fire.x + 6, fire.y - 10, fire.x + 5, fire.y + 4);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#3a3a3a';
    ctx.beginPath();
    ctx.arc(fire.x, fire.y, 8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPalisade(ctx, wall) {
  ctx.save();
  ctx.translate(wall.x, wall.y);
  ctx.rotate(wall.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(-42, 2, 84, 8);
  ctx.fillStyle = '#8a5f36';
  for (let i = -3; i <= 3; i++) {
    const x = i * 12;
    ctx.beginPath();
    ctx.moveTo(x - 5, 8);
    ctx.lineTo(x - 5, -20);
    ctx.lineTo(x, -28);
    ctx.lineTo(x + 5, -20);
    ctx.lineTo(x + 5, 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(-42, -8, 84, 4);
  // Damage shows as cracks.
  if (wall.health < wall.maxHealth) {
    ctx.strokeStyle = 'rgba(40,20,10,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-10, -20);
    ctx.lineTo(-4, -6);
    ctx.lineTo(-12, 4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWolf(ctx, wolf, t) {
  const dir = wolf.state === 'flee' ? -1 : 1;
  const bob = Math.sin(t * 10 + wolf.x) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(wolf.x, wolf.y + 10, 22, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  const body = wolf.hitFlash > 0 ? '#8a8f99' : '#4a4a55';
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(wolf.x, wolf.y + bob, 24, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head, ears, tail.
  const hx = wolf.x + 24 * dir;
  ctx.beginPath();
  ctx.arc(hx, wolf.y - 6 + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx - 6, wolf.y - 12 + bob);
  ctx.lineTo(hx - 3, wolf.y - 22 + bob);
  ctx.lineTo(hx + 1, wolf.y - 13 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx + 2, wolf.y - 13 + bob);
  ctx.lineTo(hx + 6, wolf.y - 22 + bob);
  ctx.lineTo(hx + 9, wolf.y - 12 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(wolf.x - 22, wolf.y + bob);
  ctx.quadraticCurveTo(wolf.x - 36, wolf.y - 6 + bob, wolf.x - 30, wolf.y - 14 + bob);
  ctx.quadraticCurveTo(wolf.x - 28, wolf.y - 4 + bob, wolf.x - 22, wolf.y + 2 + bob);
  ctx.closePath();
  ctx.fill();
  // Legs.
  ctx.strokeStyle = body;
  ctx.lineWidth = 4;
  for (const lx of [-14, -4, 8, 16]) {
    ctx.beginPath();
    ctx.moveTo(wolf.x + lx, wolf.y + 6);
    ctx.lineTo(wolf.x + lx + Math.sin(t * 10 + lx) * 3, wolf.y + 14);
    ctx.stroke();
  }
  // Glowing amber eyes — the first thing you see in the dark.
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(hx + 4 * dir, wolf.y - 8 + bob, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Health ticks when wounded.
  if (wolf.health < wolf.maxHealth) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(wolf.x - 18, wolf.y - 30, 36, 5);
    ctx.fillStyle = '#d94f4f';
    ctx.fillRect(wolf.x - 18, wolf.y - 30, 36 * clamp(wolf.health / wolf.maxHealth, 0, 1), 5);
  }
}

function drawPlayer(ctx, player, t) {
  const bob = player.moving ? Math.sin(t * 11) * 2 : Math.sin(t * 2) * 0.8;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 14, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  const swing = player.swingTimer > 0 ? Math.sin((player.swingTimer / 0.3) * Math.PI) * 0.9 : 0;
  const armAngle = player.facing + swing;
  // Cloak.
  ctx.fillStyle = player.hurtFlash > 0 ? '#c98a7a' : '#7a4a2e';
  ctx.beginPath();
  ctx.moveTo(player.x - 13, player.y + 14);
  ctx.quadraticCurveTo(player.x - 15, player.y - 6 + bob, player.x, player.y - 12 + bob);
  ctx.quadraticCurveTo(player.x + 15, player.y - 6 + bob, player.x + 13, player.y + 14);
  ctx.closePath();
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#5d3620';
  ctx.beginPath();
  ctx.arc(player.x, player.y - 14 + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(player.x + Math.cos(player.facing) * 3, player.y - 13 + bob + Math.sin(player.facing) * 2, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // Arm + tool, raised on a swing.
  const ax = player.x + Math.cos(armAngle) * 14;
  const ay = player.y - 2 + bob + Math.sin(armAngle) * 14;
  ctx.strokeStyle = '#f2c89b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y - 2 + bob);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  const reach = player.hasSpear ? CONFIG.spearRange : CONFIG.attackRange;
  const tx = player.x + Math.cos(armAngle) * (reach * 0.42);
  const ty = player.y - 2 + bob + Math.sin(armAngle) * (reach * 0.42);
  if (player.hasSpear) {
    ctx.strokeStyle = '#8a5f36';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(player.x - Math.cos(armAngle) * 8, player.y - 2 + bob - Math.sin(armAngle) * 8);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.fillStyle = '#c9ced6';
    ctx.beginPath();
    ctx.arc(tx, ty, 4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#8a5f36';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax + Math.cos(armAngle) * 10, ay + Math.sin(armAngle) * 10);
    ctx.stroke();
    ctx.fillStyle = '#9aa3ad';
    ctx.beginPath();
    ctx.arc(ax + Math.cos(armAngle) * 12, ay + Math.sin(armAngle) * 12, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Torch flame in the off hand.
  if (player.hasTorch) {
    const fx = player.x - Math.cos(player.facing) * 16;
    const fy = player.y + 4 + bob - Math.sin(player.facing) * 16;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(fx, fy - 8, 5 + Math.sin(t * 12) * 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(fx, fy - 8, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, particles) {
  for (const b of particles.bits) {
    ctx.globalAlpha = clamp(b.life / b.maxLife, 0, 1);
    ctx.fillStyle = b.color;
    ctx.fillRect(b.x - b.size / 2, b.y - b.size / 2, b.size, b.size);
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const t of particles.texts) {
    ctx.globalAlpha = clamp(t.life / t.maxLife, 0, 1);
    ctx.fillStyle = t.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeText(t.text, t.x, t.y);
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}

function drawRain(ctx, weather, camera) {
  if (!weather.raining) return;
  ctx.strokeStyle = 'rgba(180, 200, 230, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const d of weather.rainDrops) {
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - 6, d.y + 18);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(120, 140, 180, 0.12)';
  ctx.fillRect(0, 0, camera.w, camera.h);
}

function drawFireflies(ctx, weather, camera, ox, oy, t) {
  ctx.save();
  ctx.translate(-ox, -oy);
  for (const fly of weather.fireflies) {
    if (fly.x < camera.x - camera.w / 2 || fly.x > camera.x + camera.w / 2) continue;
    if (fly.y < camera.y - camera.h / 2 || fly.y > camera.y + camera.h / 2) continue;
    const glow = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + fly.phase));
    ctx.fillStyle = `rgba(220, 255, 120, ${glow})`;
    ctx.beginPath();
    ctx.arc(fly.x, fly.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
