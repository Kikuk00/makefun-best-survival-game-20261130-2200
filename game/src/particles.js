// Small feedback: drifting leaves, fire sparks, hit puffs and floating loot text.
// Nothing here changes the game — it only makes every hit and pickup read.

/** An empty particle field. */
export function createParticles() {
  return { bits: [], texts: [] };
}

/** Burst of small coloured bits from (x, y). */
export function burst(particles, x, y, color, count, speed = 90) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    particles.bits.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 30,
      life: 0.5 + Math.random() * 0.4,
      maxLife: 0.9,
      size: 2 + Math.random() * 3,
      color,
    });
  }
}

/** A floating "+2 Wood" style label that rises and fades. */
export function floatText(particles, x, y, text, color = '#ffffff') {
  particles.texts.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
}

/** Ember sparks rising from a lit fire. */
export function fireSparks(particles, x, y, dt) {
  if (Math.random() < dt * 14) {
    particles.bits.push({
      x: x + (Math.random() * 22 - 11),
      y: y - 6,
      vx: Math.random() * 12 - 6,
      vy: -46 - Math.random() * 30,
      life: 0.6 + Math.random() * 0.5,
      maxLife: 1.1,
      size: 1.5 + Math.random() * 2,
      color: Math.random() < 0.5 ? '#ffb347' : '#ff7b2f',
    });
  }
}

/** Step every particle and text forward. */
export function updateParticles(particles, dt) {
  for (const b of particles.bits) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vy += 60 * dt;
    b.life -= dt;
  }
  particles.bits = particles.bits.filter((b) => b.life > 0);
  for (const t of particles.texts) {
    t.y -= 34 * dt;
    t.life -= dt;
  }
  particles.texts = particles.texts.filter((t) => t.life > 0);
}
