const particleLift = 40;

// Compare impulses within the mode so an ordinary arena kick stays a light hit.
export function impactEffects(game, attacker, target, baseKick) {
  const speed = Math.abs(target.vx);
  const strength = Math.min(1, Math.max(0, (speed / baseKick - 1) / 0.7));
  const count = 7 + Math.round(7 * strength);
  const x = target.x - attacker.face * target.w / 2;
  const y = (Math.min(attacker.y, target.y) + Math.max(attacker.y - attacker.h, target.y - target.h)) / 2 - particleLift-30;
  for (let i = 0; i < count; i++) {
    const angle = (Math.random() - 0.5) * 1.9;
    const velocity = (155 + Math.random() * 180) * (1 + strength * 0.65);
    game.particles.push({ x, y, vx: attacker.face * Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity, life: 0.13 + Math.random() * 0.13,
      streak: true, color: i % 3 ? '#ffd263' : '#fff9df' });
  }
  const shards = 2 + Math.round(2 * strength);
  for (let i = 0; i < shards; i++) {
    const angle = (i + Math.random()) * Math.PI * 2 / shards;
    game.particles.push({ x, y, vx: Math.cos(angle) * 130, vy: Math.sin(angle) * 110 - 45,
      life: 0.32 + Math.random() * 0.1, shape: 'diamond', rotation: angle, color: attacker.accent });
  }
  target.trailStrength = strength >= 0.5 ? strength : 0;
  target.trailX = target.x;
  target.trailY = target.y;
}

export function sampleTrail(game, f) {
  if (!f.trailStrength || f.hitStun <= 0) return;
  if (Math.hypot(f.x - f.trailX, f.y - f.trailY) < 8) return;
  game.particles.push({ ghost: true, x: f.trailX, y: f.trailY, vx: 0, vy: 0,
    life: 0.12 + 0.16 * f.trailStrength, face: f.face, characterId: f.characterId,
    color: f.color, accent: f.accent, grounded: f.grounded, action: f.action,
    actionTime: f.actionTime, actionDuration: f.actionDuration, comboAtAttack: f.comboAtAttack });
  f.trailX = f.x;
  f.trailY = f.y;
}

export function knockoutBurst(game, lost) {
  const x = Math.max(16, Math.min(game.W - 16, lost.x));
  const y = Math.max(20, Math.min(game.H - 30, lost.y - lost.h / 2) - particleLift);
  for (let i = 0; i < 24; i++) {
    const angle = lost.falling ? -Math.PI * Math.random() : 2 * Math.PI * i / 24;
    const speed = 120 + Math.random() * 290;
    game.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life: 0.32 + Math.random() * 0.22, streak: true, color: i % 3 ? lost.color : lost.accent });
  }
}

export function advanceParticles(game, dt) {
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.shape === 'diamond') {
      p.vy += 320 * dt;
      p.rotation += 6 * dt;
    }
    p.life -= dt;
  }
  game.particles = game.particles.filter(p => p.life > 0);
}
