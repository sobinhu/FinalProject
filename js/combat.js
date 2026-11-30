import { characters, normalAttackEnergy } from './characters.js';
import { game } from './state.js';

const MOVES={
  kick:{duration:.36,cooldown:.68,reach:112,active:.21,knockback:310},
  special:{duration:1.35,cooldown:1.5,reach:155,active:.45,knockback:440}
};
export const moveData = type => MOVES[type];

export function comboCount(fighter) {
  return Number.isFinite(fighter.combo) ? fighter.combo : 0;
}

export function attack(f,type) {
  if(f.falling||game.state!=='playing'||f.cooldown>0||f.hitStun>0)return false;
  const move=MOVES[type];
  if(!move)return false;
  if(type==='special') {
    if(f.energy<50)return false;
    f.energy-=50;
  }
  if (type === 'kick') f.comboAtAttack = comboCount(f);
  f.action=type;
  f.actionTime=move.duration;
  f.actionDuration=move.duration;
  f.cooldown=move.cooldown;
  f.attackDone=false;
  return true;
}

export function hit(a,b) {
  if(a.falling||b.falling||a.attackDone||game.state!=='playing')return;
  a.attackDone=true;
  const move=MOVES[a.action];
  if(!move)return;
  const distance=(b.x-a.x)*a.face;
  if(distance<0||distance>move.reach||Math.abs(a.y-b.y)>90)return;
  const baseDamage = a.action === 'special' ? a.stats.specialDamage : a.stats.attack;
  const damage = Math.max(1, baseDamage - b.stats.defense);
  b.hp = Math.max(0, b.hp - damage);
  a.combo = comboCount(a) + 1;
  a.comboHitAt = performance.now();
  b.combo=0;
  b.comboHitAt = null;
  b.hitStun=.23;
  const lostHpRatio = 1 - a.hp / a.stats.maxHp;
  b.vx = a.face * move.knockback * (1 + 0.5 * lostHpRatio);
  if(game.mode==='knockout'){
    b.vx *= 2.7;
    b.vy = a.action==='special' ? -340 : -185;
    b.grounded = false;
  }
  const energyGain = a.action === 'kick' ? normalAttackEnergy(a.stats) : 12;
  a.energy = Math.max(0, Math.min(100, a.energy + energyGain));
  b.energy=Math.min(100,b.energy+7);
  game.shake=a.action==='special'?12:7;
  const streak = characters[a.characterId]?.specialEffect === 'niulai' && a.action === 'special';
  for(let i=0;i<16;i++)game.particles.push({x:b.x,y:b.y-68,
    vx:(Math.random()-.5)*340,vy:(Math.random()-.5)*310,
    life:.25+Math.random()*.25,streak, color:streak && i % 2 === 0 ? '#fff4be' : '#ffdb6c'});
  if(b.hp<=0 && game.mode!=='knockout'){
    const result=a.isCPU?'lose':'win';
    if(a.action==='special')game.pendingResult=result;
    else game.state=result;
  }
}
