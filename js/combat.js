import { impactEffects, knockoutBurst } from './hit-effects.js';
import { characters, normalAttackEnergy } from './characters.js';


const knockoutMultiplier = 2.7;
const MOVES={
  kick:{duration:.36,cooldown:.68,reach:112,active:.21,knockback:310},
  special:{duration:1.35,cooldown:1.5,reach:155,active:.45,knockback:440}
};
const dodgeMove = { ...MOVES.special, duration: 0.60 + MOVES.special.active };

export function moveData(type, characterId) {
  if (type === 'special' && characters[characterId]?.specialEffect === 'dodge') return dodgeMove;
  const move = MOVES[type];
  const reach = characters[characterId]?.specialReach;
  return type === 'special' && reach != null ? { ...move, reach } : move;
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
  if(f.falling||game.state!=='playing'||f.cooldown>0||f.hitStun>0)return false;
  if (f.paralysisTime > 0) return false;
  const move=moveData(type, f.characterId);
  if(!move)return false;
  if(type==='special') {
    if(f.energy<50)return false;
    f.energy-=50;
    f.normalHitStreak = 0;
  }
  if (type === 'kick') f.comboAtAttack = comboCount(f);
  f.action=type;
  f.actionTime=move.duration;
  f.actionDuration=move.duration;
  f.cooldown=move.cooldown;
  f.attackDone=isDodgeSpecial(f);
  return true;
}

export function hit(game,a,b) {
  if(a.falling||b.falling||a.attackDone||game.state!=='playing')return;
  a.attackDone=true;
  const move=moveData(a.action, a.characterId);
  if(!move)return;
  if (isDodgeSpecial(a)) return;
  if (a.action === 'kick' && characters[a.characterId]?.throwsCutlet) {
    game.cutlets.push({ owner: a.isCPU ? 'cpu' : 'player', face: a.face,
      x: a.x + a.face * 48, y: a.y - 128, remaining: 120, rotation: 0, opacity: 1 });
    return;
  }
  const distance=(b.x-a.x)*a.face;
  if(isEvading(b)||distance<0||distance>move.reach||Math.abs(a.y-b.y)>90){
    a.normalHitStreak = 0;
    return;
  }
  applyHit(game, a, b, a.action, a.face);
}

function applyHit(game, a, b, action, face) {
  const move = MOVES[action];
  const baseDamage = action === 'special' ? a.stats.specialDamage : a.stats.attack;
  const damage = Math.max(1, baseDamage - b.stats.defense);
  b.hp = Math.max(0, b.hp - damage);
  a.combo = comboCount(a) + 1;
  a.comboHitAt = performance.now();
  b.combo=0;
  b.normalHitStreak = 0;
  b.comboHitAt = null;
  b.hitStun=.23;
  const paralysis = characters[a.characterId]?.specialParalysis;
  let comboWhip = false;
  if (action === 'kick' && a.characterId === 'mabaoguo') {
    a.normalHitStreak++;
    if (a.normalHitStreak === 5) {
      comboWhip = true;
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
    b.action = 'idle';
    b.actionTime = 0;
    b.attackDone = true;
  }
  const lostHpRatio = 1 - a.hp / a.stats.maxHp;
  b.vx = face * move.knockback * (1 + 0.5 * lostHpRatio);
  if(game.mode==='knockout'){
    b.vx *= knockoutMultiplier;
    b.vy = action==='special' ? -340 : -185;
    b.grounded = false;
  }
  const energyGain = action === 'kick' ? normalAttackEnergy(a.stats) : 12;
  a.energy = Math.max(0, Math.min(100, a.energy + energyGain));
  b.energy=Math.min(100,b.energy+7);
  game.shake=action==='special'?12:7;
  impactEffects(game, { ...a, face }, b, MOVES.kick.knockback * (game.mode === 'knockout' ? knockoutMultiplier : 1));
  if(b.hp<=0 && game.mode!=='knockout'){
    knockoutBurst(game, b);
    const result=a.isCPU?'lose':'win';
    if(action==='special' || comboWhip)game.pendingResult=result;
    else game.state=result;
  }
}

export function updateCutlets(game, dt) {
  for (const shot of game.cutlets) {
    if (shot.remaining > 0 && game.state === 'playing') {
      const owner = game[shot.owner];
      const target = shot.owner === 'player' ? game.cpu : game.player;
      const step = Math.min(shot.remaining, 560 * dt);
      const gap = (target.x - shot.x) * shot.face;
      const radius = target.w / 2 + 16;
      const touches = !isEvading(target) && !target.falling && target.hp > 0 && gap >= -radius && gap <= step + radius &&
        shot.y >= target.y - target.h - 18 && shot.y <= target.y + 18;
      const travel = touches ? Math.max(0, gap - radius) : step;
      shot.x += shot.face * travel;
      shot.y += travel * 0.12;
      shot.rotation += travel * 0.018;
      shot.remaining -= travel;
      if (touches) {
        shot.remaining = 0;
        applyHit(game, owner, target, 'kick', shot.face);
      }
    } else {
      shot.opacity -= dt / 0.2;
    }
  }
  game.cutlets = game.cutlets.filter(shot => shot.opacity > 0);
}
