import { practiceArena } from './practice-arena.js';

import { knockoutArena } from './knockout-arena.js';
import { isDodgeSpecial, moveData } from './combat.js';
import { characters, defaultStats } from './characters.js';

const JUMP_SPEED = 615;
export const GRAVITY = 1060;
const JUMP_HEIGHT = JUMP_SPEED ** 2 / (2 * GRAVITY);

export function fighter(game, x, color, accent, isCPU, characterId) {
  const stats = characters[characterId]?.stats ?? defaultStats;
  return { characterId, stats, matchStats: { damage: 0, attempts: 0, hits: 0, bestCombo: 0 },
    x, y:game.GROUND, vx:0, vy:0, w:46, h:112, hp:stats.maxHp, energy:0, combo:0, normalHitStreak:0, comboHitAt:null,
    color, accent, isCPU, face:isCPU?-1:1, action:'idle', actionTime:0, actionDuration:0,
    jumpLock:0, jumpFlash:0, chainBreak:0,
    grounded:true, falling:false, cooldown:0, hitStun:0, paralysisTime:0, pixelationTime:0, dodgeProtection:0, dodgeDirection:0, airJumpAvailable:true, attackDone:false, step:0 };
}

export function jump(f) {
  if (f.jumpLock > 0) {
    if (f.jumpFlash <= 0) f.jumpFlash = 0.24;
    return;
  }
  if (f.hp <= 0 || f.falling || f.hitStun > 0 || f.action === 'down') return;
  if (f.actionTime > 0 && (f.action !== 'special' || f.comboWhip)) return;
  if (f.grounded) {
    f.grounded = false;
    f.vy = -JUMP_SPEED;
    return 'jump';
  } else if (f.airJumpAvailable) {
    f.vy = -JUMP_SPEED;
    f.airJumpAvailable = false;
    return 'double';
  }
}

export function dampHorizontal(f, dt) {
  f.vx *= Math.exp(-12 * dt);
  f.step += Math.abs(f.vx) * dt * .07;
}

export function updateF(game, f, dt) {
  f.jumpFlash = Math.max(0, f.jumpFlash - dt);
  f.chainBreak = Math.max(0, f.chainBreak - dt);
  if (f.jumpLock > 0) {
    f.jumpLock = Math.max(0, f.jumpLock - dt);
    if (f.jumpLock < 1e-9) {
      f.jumpLock = f.jumpFlash = 0;
      f.chainBreak = 0.32;
    }
  }
  f.cooldown=Math.max(0,f.cooldown-dt);
  f.pixelationTime = f.pixelationTime > dt + 1e-9 ? f.pixelationTime - dt : 0;
  f.paralysisTime = Math.max(0, f.paralysisTime - dt);
  f.hitStun=Math.max(0,f.hitStun-dt);
  f.dodgeProtection = Math.max(0, f.dodgeProtection - dt);
  const remaining = f.actionTime;
  f.actionTime = Math.max(0, remaining - dt);
  if (isDodgeSpecial(f)) {
    const release = moveData('special').active;
    const dashDuration = 0.12;
    if (remaining > release && f.actionTime <= release) f.dodgeDirection = -f.face;
    const dashTime = Math.max(0, Math.min(remaining, release) - Math.max(f.actionTime, release - dashDuration));
    f.x += f.dodgeDirection * f.w * dashTime / dashDuration;
    if (f.actionTime === 0) f.dodgeProtection = Math.max(0, 1 - (dt - remaining));
  }
  if (f.actionTime === 0 && f.hp > 0) f.action = 'idle';
  const previousY = f.y;
  f.x += f.vx * dt;
  f.vy += GRAVITY * dt;
  f.y+=f.vy*dt;
  const knockout = game.mode === 'knockout';
  if (!knockout) f.x = Math.max(38, Math.min(game.W - 38, f.x));
  const ledges = knockout ? knockoutArena(game).platforms : practiceArena(game)?.ledges;
  const landing = ledges?.find(p => f.x >= p.left && f.x <= p.right &&
    previousY <= p.y && f.y >= p.y && f.vy >= 0);
  let landingY = landing?.y;
  if (!landing) {
    if (knockout && f.y >= game.GROUND + JUMP_HEIGHT) f.falling = true;
    if (!knockout && f.y >= game.GROUND) landingY = game.GROUND;
  }
  f.grounded = landingY !== undefined;
  if (f.grounded) {
    f.y = landingY;
    f.vy = 0;
    f.airJumpAvailable = true;
  }
  dampHorizontal(f, dt);
}
