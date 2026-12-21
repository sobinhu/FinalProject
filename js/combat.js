import { impactEffects, knockoutBurst } from './hit-effects.js';
import { characters } from './characters.js';


export function isHitStopped(game) {
  return game.ironImpact?.age < 0 || !!game.stickImpacts?.some(hit => hit.age < 0);
}

export const pixelationDuration = 3;
const weakenedAttackScale = 0.6;

export function currentAttack(fighter) {
  return fighter.stats.attack * (fighter.pixelationTime > 0 ? weakenedAttackScale : 1);
}
const potHalfWidth = 39;
const knockoutMultiplier = 2.7;
const MOVES={
  kick:{duration:.36,cooldown:.68,reach:120,active:.21,knockback:320},
  special:{duration:1.35,cooldown:1.5,reach:155,active:.45,knockback:460}
};
const dodgeMove = { ...MOVES.special, duration: 0.30 + MOVES.special.active };
const sequence = [1, 2, 3, 4, 5, 3, 4, 5, 3, 4, 5];
const frameTime = MOVES.special.duration / sequence.length;
const frameStarts = [];
let strikeDuration = 0;
for (const [index, image] of sequence.entries()) {
  if (sequence[index - 1] === 5 && image === 3) strikeDuration += 0.1;
  frameStarts.push(strikeDuration);
  strikeDuration += frameTime;
}
const stickmanCombo = {
  ...MOVES.special,
  reach: 190, finisherReach: 240, finisherDamage: 18,
  sequence: [1, 2, 3, 4, 5, 6, 7],
  frameIndex(fighter) { return actionFrame(fighter, this.sequence.length); },
  hitFrames: [1, 4, 6] // Zero-based: straight punch, uppercut, side kick.
};
const tripleStrike = {
  knockdownDuration: 1.3,
  ...MOVES.special, sequence, duration: strikeDuration, cooldown: Math.max(MOVES.special.cooldown, strikeDuration),
  frameIndex(fighter) {
    const elapsed = fighter.actionDuration - fighter.actionTime;
    return frameStarts.findLastIndex(start => start <= elapsed + 1e-9);
  },
  hitFrames: sequence.flatMap((image, index) => image === 4 ? [index] : [])
};

export function actionFrame(fighter, frameCount) {
  if (!fighter.actionDuration) return 0;
  const progress = 1 - fighter.actionTime / fighter.actionDuration;
  return Math.max(0, Math.min(frameCount - 1, Math.floor(progress * frameCount + 1e-9)));
}

export function moveData(type, characterId) {
  if (type === 'special' && characters[characterId]?.specialEffect === 'dodge') return dodgeMove;
  const move = MOVES[type];
  const character = characters[characterId];
  if (type === 'special' && character?.specialEffect === 'stickmanCombo') return stickmanCombo;
  if (type === 'special' && character?.specialEffect === 'tripleStrike') return { ...tripleStrike, reach: character.specialReach };
  if (type === 'kick' && character?.kickReach != null) return { ...move, reach: character.kickReach };
  if (type === 'special' && character?.specialEffect === 'roar') {
    const duration = 1.6;
    return { ...move, duration, cooldown: duration, reach: character.specialReach,
      active: duration - move.duration / 3, frameInterval: 0.1 };
  }
  if (type === 'special' && character?.specialReach != null) return { ...move, reach: character.specialReach };
  return move;
}

export function isDodgeSpecial(f) {
  return f.action === 'special' && characters[f.characterId]?.specialEffect === 'dodge';
}

export function isEvading(f) {
  return f.dodgeProtection > 0 || (isDodgeSpecial(f) && f.actionTime <= MOVES.special.active);
}

export function comboCount(fighter) {
  return Number.isFinite(fighter.combo) ? fighter.combo : 0;
}

export function attack(game,f,type) {
  if (game.pendingResult || f.hp <= 0 || f.action === 'down') return false;
  if(f.falling||game.state!=='playing'||f.cooldown>0||f.hitStun>0)return false;
  if (f.paralysisTime > 0) return false;
  const move=moveData(type, f.characterId);
  if(!move)return false;
  if(type==='special') {
    if(f.energy<50)return false;
    if (f === game.player) game.ai?.record(type);
    f.energy-=50;
    f.normalHitStreak = 0;
    const video = characters[f.characterId]?.specialVideo;
    if (video && game.videosEnabled !== false) {
      game.state = 'cutscene';
      game.cutscene = { side: f === game.player ? 'player' : 'cpu', duration: video.duration };
      return true;
    }
  }
  if (type === 'kick' && f === game.player) game.ai?.record(type);
  return startMove(f, type, move);
}

export function finishCutscene(game) {
  if (game.state !== 'cutscene') return;
  const fighter = game[game.cutscene.side];
  game.cutscene = null;
  game.state = 'playing';
  startMove(fighter, 'special', moveData('special', fighter.characterId));
}

function startMove(f, type, move) {
  if (type === 'kick') f.comboAtAttack = comboCount(f);
  f.comboWhip = false;
  f.action=type;
  f.actionTime=move.duration;
  f.actionDuration=move.duration;
  f.cooldown=move.cooldown;
  f.attackDone=isDodgeSpecial(f);
  if (!f.attackDone) f.matchStats.attempts++;
  if (move.hitFrames) {
    f.nextStrike = 0;
    f.strikeHits = 0;
  }
  return true;
}

function throwHotpotFood(game, fighter, target, reach) {
  const owner = fighter.isCPU ? 'cpu' : 'player';
  const face = fighter.face;
  const halfTarget = target.w / 2;
  if (fighter.action === 'kick') {
    const offset = 32;
    game.cutlets.push({
      owner, face, kind: 'hotpot', x: fighter.x + offset * face, y: fighter.y - 132,
      remaining: reach - offset - potHalfWidth - halfTarget,
      slope: 0.32, rotation: 0, opacity: 1
    });
    return;
  }

  const offset = 48;
  const first = Math.random() < 0.5 ? 0 : 1;
  for (let wave = 0; wave < 3; wave++) {
    const count = 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < count; i++) {
      const spread = i / (count - 1) - 0.5;
      game.cutlets.push({
        owner, face, volley: game.clock, delay: wave * 0.1, spread,
        kind: (i + first + wave) % 2 === 0 ? 'tofu' : 'duckBlood',
        x: fighter.x + offset * face, y: fighter.y - 107 + spread * 64,
        remaining: reach - offset - 16 - halfTarget,
        slope: 0.12 + spread * 0.42, rotation: spread, opacity: 1
      });
    }
  }
}

export function hit(game,a,b) {
  if (game.pendingResult || a.hp <= 0 || b.hp <= 0) return;
  if(a.falling||b.falling||a.attackDone||game.state!=='playing')return;
  const move=moveData(a.action, a.characterId);
  if(!move)return;
  a.attackDone = true;
  if (move.hitFrames) {
    a.nextStrike++;
    a.attackDone = a.nextStrike >= move.hitFrames.length;
  }
  if (isDodgeSpecial(a)) return;
  if (characters[a.characterId]?.specialEffect === 'hotpot') {
    throwHotpotFood(game, a, b, move.reach);
    return;
  }
  if (a.action === 'special' && characters[a.characterId]?.specialEffect === 'soundWave') {
    const muzzle = 26;
    game.soundWaves.push({ owner: a.isCPU ? 'cpu' : 'player', face: a.face,
      x: a.x + muzzle * a.face, y: a.y - 95, distance: 0, range: move.reach - muzzle, struck: false });
    return;
  }
  if (a.action === 'kick' && characters[a.characterId]?.throwsCross) {
    // atk4 hand position at full scale, measured from the sprite's bottom center.
    const scale = characters[a.characterId].poseScale?.kick ?? 1;
    const offset = Math.min(60 * scale, Math.max(0, (b.x - a.x) * a.face));
    game.cutlets.push({ owner: a.isCPU ? 'cpu' : 'player', face: a.face, kind: 'cross',
      x: a.x + a.face * offset, y: a.y + 5 - 156 * scale, remaining: move.reach - offset - 16 - b.w / 2,
      rotation: 0, opacity: 1 });
    return;
  }
  if (a.action === 'kick' && characters[a.characterId]?.throwsCutlet) {
    game.cutlets.push({ owner: a.isCPU ? 'cpu' : 'player', face: a.face,
      x: a.x + a.face * 48, y: a.y - 128, remaining: move.reach, rotation: 0, opacity: 1 });
    return;
  }
  const distance=(b.x-a.x)*a.face;
  const reach = a.attackDone ? move.finisherReach ?? move.reach : move.reach;
  if(isEvading(b)||distance<0||distance>reach||Math.abs(a.y-b.y)>90){
    a.normalHitStreak = 0;
    return;
  }
  if (move.hitFrames) a.strikeHits++;
  applyHit(game, a, b, a.action, a.face, 1, a.attackDone);
  if (move.knockdownDuration && a.strikeHits === move.hitFrames.length && b.hp > 0) {
    knockDown(b, move.knockdownDuration);
  }
}

export function knockDown(f, duration = 0) {
  f.action = 'down';
  f.actionTime = f.actionDuration = duration;
  f.attackDone = true;
  f.aiGoal = null;
}

function applyHit(game, a, b, action, face, damageScale = 1, knockback = true) {
  if (game.pendingResult || a.hp <= 0 || b.hp <= 0) return;
  const move = MOVES[action];
  const special = action === 'special' ? moveData(action, a.characterId) : null;
  const finisher = a.attackDone ? special?.finisherDamage : undefined;
  const baseDamage = finisher ?? (special ? a.stats.specialDamage : currentAttack(a));
  const damage = Math.max(1, Math.round(baseDamage * damageScale) - b.stats.defense);
  if (action === 'special' && a.characterId === 'niulai') b.pixelationTime = pixelationDuration;
  if (a === game.player && action === 'kick') game.ai?.record('hit');
  if (a === game.cpu && game.ai?.level.pressureSeconds) {
    a.pressUntil = game.ai.time + game.ai.level.pressureSeconds;
  }
  const stats = a.matchStats;
  stats.damage += Math.min(b.hp, damage);
  // Projectiles already resolve once per volley. Count a multi-strike move only once too.
  if (!special?.hitFrames || a.strikeHits === 1) stats.hits++;
  b.hp = Math.max(0, b.hp - damage);
  a.combo = comboCount(a) + 1;
  stats.bestCombo = Math.max(stats.bestCombo, a.combo);
  a.comboHitAt = performance.now();
  b.combo=0;
  b.normalHitStreak = 0;
  b.comboHitAt = null;
  b.hitStun=.23;
  const jumpLock = characters[a.characterId]?.jumpLockDuration;
  if (action === 'special' && jumpLock && b.hp > 0) {
    b.jumpLock = jumpLock;
    b.jumpFlash = b.chainBreak = 0;
  }
  const paralysis = characters[a.characterId]?.specialParalysis;
  let comboWhip = false;
  if (action === 'kick' && a.characterId === 'mabaoguo') {
    a.normalHitStreak++;
    if (a.normalHitStreak === 5) {
      comboWhip = true;
      a.comboWhip = true;
      a.normalHitStreak = 0;
      // The fifth hit already landed. Play only the release frames of the whip.
      a.action = 'special';
      a.actionDuration = MOVES.special.duration;
      a.actionTime = MOVES.special.active;
      a.attackDone = true;
    }
  }
  if ((action === 'special' || comboWhip) && paralysis) {
    b.paralysisTime = paralysis;
    if (b.action !== 'down') {
      b.action = 'idle';
      b.actionTime = 0;
    }
    b.attackDone = true;
  }
  const lostHpRatio = 1 - a.hp / a.stats.maxHp;
  b.vx = knockback ? face * move.knockback * (1 + 0.5 * lostHpRatio) : 0;
  if(knockback && game.mode==='knockout'){
    b.vx *= knockoutMultiplier;
    b.vy = action==='special' ? -340 : -185;
    b.grounded = false;
  }
  if (action === 'kick') {
    a.energy = Math.max(0, Math.min(100, a.energy + a.stats.normalAttackEnergy));
  }
  b.energy = Math.min(100, b.energy + 6);
  if (action === 'special' && a.characterId === 'chaoge') {
    // Negative time holds both fighters at contact before the burst expands.
    game.ironImpact = { age: -0.08, x: b.x - face * b.w / 2, y: b.y - 124,
      face, side: b === game.player ? 'player' : 'cpu' };
  }
  if (special === stickmanCombo) {
    const strike = a.nextStrike;
    game.stickImpacts.push({
      strike, age: strike === 3 ? -0.1 : 0, face,
      x: b.x - face * b.w / 2, y: b.y - (strike === 2 ? 114 : 92),
      side: b === game.player ? 'player' : 'cpu'
    });
    game.shake = Math.max(game.shake, [0, 4, 8, 17][strike]);
  } else {
    game.shake = action === 'special' ? 12 : 7;
    impactEffects(game, { ...a, face }, b, MOVES.kick.knockback * (game.mode === 'knockout' ? knockoutMultiplier : 1));
  }
  if (b.hp <= 0) {
    knockDown(b);
    if (game.mode !== 'knockout') {
      knockoutBurst(game, b);
      game.pendingResult = a.isCPU ? 'lose' : 'win';
    }
  }
}

export function soundWaveRadius(fraction) {
  return 10 + 80 * fraction;
}

export function updateSoundWaves(game, dt) {
  for (const wave of game.soundWaves) {
    const start = wave.distance;
    wave.distance = Math.min(wave.range, start + 480 * dt);
    const owner = game[wave.owner];
    const target = wave.owner === 'player' ? game.cpu : game.player;
    if (wave.struck || isEvading(target) || target.hp <= 0 || target.falling) continue;
    const gap = (target.x - wave.x) * wave.face;
    const halfWidth = target.w / 2;
    const verticalGap = Math.max(0, target.y - target.h - wave.y, wave.y - target.y);
    // First point in this step where the expanding front overlaps the target.
    const spreadDistance = wave.range * (verticalGap - soundWaveRadius(0)) /
      (soundWaveRadius(1) - soundWaveRadius(0));
    const contact = Math.max(start, gap - halfWidth, spreadDistance);
    if (contact > Math.min(wave.distance, gap + halfWidth)) continue;
    wave.struck = true;
    applyHit(game, owner, target, 'special', wave.face, 1 - 0.6 * contact / wave.range);
  }
  game.soundWaves = game.soundWaves.filter(wave => wave.distance < wave.range);
}

export function updateCutlets(game, dt) {
  for (const shot of game.cutlets) {
    if (shot.remaining > 0 && game.state === 'playing') {
      const owner = game[shot.owner];
      const target = shot.owner === 'player' ? game.cpu : game.player;
      let flightTime = dt;
      if (shot.delay > 0) {
        if (owner.action !== 'special' || owner.falling) {
          shot.opacity = 0;
          continue;
        }
        // Start counting from the first wave's release, after this tick's clock update.
        const elapsed = shot.volley - game.clock;
        if (elapsed + 1e-9 < shot.delay) continue;
        flightTime = Math.max(0, elapsed - shot.delay);
        shot.delay = 0;
        shot.face = owner.face;
        shot.x = owner.x + shot.face * 48;
        shot.y = owner.y - 107 + shot.spread * 64;
      }
      const pot = shot.kind === 'hotpot';
      const speed = pot ? 475 : 560;
      const step = Math.min(shot.remaining, speed * flightTime);
      const gap = (target.x - shot.x) * shot.face;
      const radius = target.w / 2 + (pot ? potHalfWidth : 16);
      const halfHeight = pot ? 33 : 18;
      const touches = !isEvading(target) && !target.falling && target.hp > 0 && gap >= -radius && gap <= step + radius + 1e-9 &&
        shot.y >= target.y - target.h - halfHeight && shot.y <= target.y + halfHeight;
      const travel = touches ? Math.min(step, Math.max(0, gap - radius)) : step;
      shot.x += shot.face * travel;
      shot.y += travel * (shot.slope ?? 0.12);
      shot.rotation += travel * (pot ? 0.006 : 0.018);
      shot.remaining -= travel;
      if (touches) {
        shot.remaining = 0;
        // The remaining waves stay visible after the first hit.
        if (shot.struck) continue;
        if (shot.volley != null) {
          for (const other of game.cutlets) {
            if (other.owner === shot.owner && other.volley === shot.volley) other.struck = true;
          }
        }
        applyHit(game, owner, target, shot.volley != null ? 'special' : 'kick', shot.face);
      }
    } else if (shot.kind !== 'hotpot' || game.state !== 'playing' || game[shot.owner].action !== 'kick') {
      shot.opacity -= dt / 0.2;
    }
  }
  game.cutlets = game.cutlets.filter(shot => shot.opacity > 0);
}
