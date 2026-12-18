const particleLift = 40;

// Compare impulses within the mode so an ordinary arena kick stays a light hit.
export function impactEffects(game, attacker, target, baseKick) {
  const speed = Math.abs(target.vx);
  const strength = Math.min(1, Math.max(0, (speed / baseKick - 1) / 0.7));
  const x = target.x - attacker.face * target.w / 2;
  const y = (Math.min(attacker.y, target.y) + Math.max(attacker.y - attacker.h, target.y - target.h)) / 2 - particleLift-30;
  const effect = { type: 'hit', x, y, face: attacker.face, accent: attacker.accent, strength };
  if (game.effectQueue) {
    queueEffect(game, { ...effect, side: target === game.player ? 'player' : 'cpu',
      startX: target.x, startY: target.y });
    return;
  }
  spawnHit(game, effect, Math.random);
  target.trailStrength = strength >= 0.5 ? strength : 0;
  target.trailX = target.x;
  target.trailY = target.y;
}

function spawnHit(game, { x, y, face, accent, strength }, random) {
  const count = 7 + Math.round(7 * strength);
  for (let i = 0; i < count; i++) {
    const angle = (random() - 0.5) * 1.9;
    const velocity = (155 + random() * 180) * (1 + strength * 0.65);
    game.particles.push({ x, y, vx: face * Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity, life: 0.13 + random() * 0.13,
      streak: true, color: i % 3 ? '#ffd263' : '#fff9df' });
  }
  const shards = 2 + Math.round(2 * strength);
  for (let i = 0; i < shards; i++) {
    const angle = (i + random()) * Math.PI * 2 / shards;
    game.particles.push({ x, y, vx: Math.cos(angle) * 130, vy: Math.sin(angle) * 110 - 45,
      life: 0.32 + random() * 0.1, shape: 'diamond', rotation: angle, color: accent });
  }
}

export function sampleTrail(game, f, trail = f) {
  if (game.effectQueue) return;
  if (!trail.trailStrength || f.hitStun <= 0) return;
  if (Math.hypot(f.x - trail.trailX, f.y - trail.trailY) < 8) return;
  game.particles.push({ ghost: true, x: trail.trailX, y: trail.trailY, vx: 0, vy: 0,
    life: 0.12 + 0.16 * trail.trailStrength, face: f.face, characterId: f.characterId,
    color: f.color, accent: f.accent, grounded: f.grounded, action: f.action,
    actionTime: f.actionTime, actionDuration: f.actionDuration, comboAtAttack: f.comboAtAttack });
  trail.trailX = f.x;
  trail.trailY = f.y;
}

export function knockoutBurst(game, lost) {
  const x = Math.max(16, Math.min(game.W - 16, lost.x));
  const y = Math.max(20, Math.min(game.H - 30, lost.y - lost.h / 2) - particleLift);
  const effect = { type: 'ko', x, y, falling: lost.falling, color: lost.color, accent: lost.accent };
  if (game.effectQueue) return queueEffect(game, effect);
  spawnKnockout(game, effect, Math.random);
}

function spawnKnockout(game, { x, y, falling, color, accent }, random) {
  for (let i = 0; i < 24; i++) {
    const angle = falling ? -Math.PI * random() : 2 * Math.PI * i / 24;
    const speed = 120 + random() * 290;
    game.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life: 0.32 + random() * 0.22, streak: true, color: i % 3 ? color : accent });
  }
}

function queueEffect(game, effect) {
  effect.seed = Math.floor(Math.random() * 4294967296);
  game.effectQueue.push(effect);
}

// Each event has its own random sequence, independent of render timing.
function seededRandom(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function receiveEffects(game, effects, trails) {
  for (const effect of effects) {
    const random = seededRandom(effect.seed);
    if (effect.type === 'ko') spawnKnockout(game, effect, random);
    if (effect.type === 'hit') {
      spawnHit(game, effect, random);
      trails[effect.side] = {
        trailX: effect.startX, trailY: effect.startY,
        trailStrength: effect.strength >= 0.5 ? effect.strength : 0
      };
    }
  }
  // Sample once per position snapshot. Fighter objects are replaced on every frame.
  for (const side of ['player', 'cpu']) {
    const f = game[side];
    if (!trails[side]) continue;
    if (f.hp <= 0 || f.hitStun <= 0 || f.falling) delete trails[side];
    else sampleTrail(game, f, trails[side]);
  }
}

export function advanceParticles(game, dt) {
  if (game.effectQueue) return;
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
