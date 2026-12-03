export const platforms = [
  {left: 220, right: 390, y: 343},
  {left: 570, right: 740, y: 343},
  {left: 90, right: 870, y: 447}
];

import { characters, defaultStats } from './characters.js';

const JUMP_SPEED = 635;
const GRAVITY = 1550;
const JUMP_HEIGHT = JUMP_SPEED ** 2 / (2 * GRAVITY);

export function fighter(game, x, color, accent, isCPU, characterId) {
  const stats = characters[characterId]?.stats ?? defaultStats;
  return { characterId, stats, x, y:game.GROUND, vx:0, vy:0, w:46, h:112, hp:stats.maxHp, energy:0, combo:0, comboHitAt:null,
    color, accent, isCPU, face:isCPU?-1:1, action:'idle', actionTime:0, actionDuration:0,
    grounded:true, falling:false, cooldown:0, hitStun:0, airJumpAvailable:true, attackDone:false, step:0 };
}

export function jump(f) {
  if (f.falling || f.hitStun > 0 || f.actionTime > 0) return;
  if (f.grounded) {
    f.grounded = false;
    f.vy = -JUMP_SPEED;
  } else if (f.airJumpAvailable) {
    f.vy = -JUMP_SPEED;
    f.airJumpAvailable = false;
  }
}

export function updateF(game, f, dt) {
  f.cooldown=Math.max(0,f.cooldown-dt);
  f.hitStun=Math.max(0,f.hitStun-dt);
  f.actionTime=Math.max(0,f.actionTime-dt);
  if (f.actionTime===0) f.action='idle';
  const previousY = f.y;
  f.x += f.vx * dt;
  f.vy += GRAVITY * dt;
  f.y+=f.vy*dt;
  let landingY;
  if (game.mode === 'knockout') {
    const landing = platforms.find(p => f.x >= p.left && f.x <= p.right &&
      previousY <= p.y && f.y >= p.y && f.vy >= 0);
    landingY = landing?.y;
    if (!landing && f.y >= game.GROUND + JUMP_HEIGHT) f.falling = true;
  } else {
    f.x = Math.max(38, Math.min(game.W-38, f.x));
    if (f.y >= game.GROUND) landingY = game.GROUND;
  }
  f.grounded = landingY !== undefined;
  if (f.grounded) {
    f.y = landingY;
    f.vy = 0;
    f.airJumpAvailable = true;
  }
  f.vx*=Math.exp(-12*dt);
  f.step+=Math.abs(f.vx)*dt*.07;
}
