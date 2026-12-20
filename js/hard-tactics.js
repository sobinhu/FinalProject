import { moveData, isDodgeSpecial, isEvading, soundWaveRadius } from './combat.js';
import { jump } from './player.js';
import { knockoutArena } from './knockout-arena.js';

function edgeRoom(game, fighter, direction) {
  const floor = game.mode === 'knockout' ? knockoutArena(game).platforms.at(-1) :
    { left: 38, right: game.W - 38 };
  return direction > 0 ? floor.right - fighter.x : fighter.x - floor.left;
}

// Choose a fighting distance only when engaging. Item and recovery goals stay separate.
export function fightingGoal(game, side, label) {
  const { cpu, player: p } = game;
  let distance = 60;
  switch (cpu.characterId) {
    case 'stickman':
      distance = 48;
      if (cpu.energy >= 50) label = '貼身連招';
      break;
    case 'niulai':
      if (p.pixelationTime > 0) { label = '弱化壓制'; distance = 48; }
      break;
    case 'naiwa':
      if (cpu.energy >= 50) { label = '近身聲波'; distance = 48; }
      break;
    case 'shanshenbu':
      if (cpu.dodgeProtection > 0) { label = '閃避反打'; distance = 48; }
      break;
    case 'guanzhang':
      if (edgeRoom(game, p, side) < 135) { label = '場邊重擊'; distance = 48; }
      break;
    case 'mabaoguo':
      if (cpu.normalHitStreak >= 3) label = '追擊蓄鞭';
      if (p.paralysisTime > 0) label = '麻痺追擊';
      break;
    case 'nikexing':
      if (p.jumpLock > 0) { label = '封跳追擊'; break; }
      distance = 138;
      label = '十字架牽制';
      break;
    case 'chaoge':
      if (cpu.energy < 50) { label = '雞排牽制'; distance = 145; }
      break;
    case 'tongshen':
      label = cpu.energy >= 50 ? '近身齊射' : '火鍋牽制';
      distance = cpu.energy >= 50 || moveData('kick', p.characterId).reach >= 180 ? 60 : 145;
      break;
  }
  return { label, x: p.x - side * distance, y: p.y };
}

// A defensive special uses the opponent's remaining reach, not our own.
export function shouldDodgeSpecial(game) {
  const { cpu, player: p } = game;
  if (cpu.characterId !== 'shanshenbu' || cpu.energy < 50 || cpu.cooldown > 0 ||
      isEvading(cpu) || p.hp <= 0 || p.falling || p.action !== 'special' ||
      p.attackDone || p.actionTime <= 0 || isDodgeSpecial(p)) return false;
  const side = Math.sign(p.x - cpu.x) || cpu.face;
  if (game.mode === 'knockout' && edgeRoom(game, cpu, -side) <= cpu.w * 2 + 15) return false;
  const move = moveData('special', p.characterId);
  const gap = Math.abs(p.x - cpu.x);
  if (gap > (move.finisherReach ?? move.reach)) return false;
  if (p.characterId === 'naiwa') {
    const waveY = p.y - 95;
    const height = Math.max(0, cpu.y - cpu.h - waveY, waveY - cpu.y);
    return height <= soundWaveRadius(Math.min(1, (gap + cpu.w / 2 - 26) / move.reach));
  }
  return Math.abs(p.y - cpu.y) <= 90;
}

// Called only after energy, range and lethal normal attacks have been checked.
export function preferSpecial(game, gap, canKick, opening, committed) {
  const { cpu, player: p, ai } = game;
  const side = Math.sign(p.x - cpu.x) || cpu.face;
  const corner = edgeRoom(game, p, side) < 135;
  const pressure = cpu.pressUntil > ai.time;
  const lethal = p.hp <= cpu.stats.specialDamage - p.stats.defense;
  const opportunity = opening || committed || pressure || cpu.energy >= 90 || lethal || corner;
  switch (cpu.characterId) {
    case 'stickman': return opportunity || gap <= 100;
    case 'niulai': return (p.pixelationTime <= .9 || lethal) && (opportunity || canKick);
    case 'naiwa': return gap <= 155 || (gap <= 220 && opportunity) || (corner && opening);
    case 'shanshenbu': return false; // Handled before jumps and offensive moves.
    case 'guanzhang': return corner || opening || pressure || committed || gap <= 115;
    case 'mabaoguo':
      if (canKick && (cpu.normalHitStreak === 4 || p.paralysisTime > .9)) return false;
      return opportunity || canKick;
    case 'chaoge': return opportunity || gap <= 140;
    case 'nikexing': return (p.jumpLock <= .8 || lethal) && (opportunity || ai.scores.jump > .35);
    case 'tongshen': return opening || committed || pressure || cpu.energy >= 90 || lethal;
    default: return opportunity;
  }
}

// Time a jump from visible windups. Waiting until a fast projectile is released
// often leaves too little time to clear it.
function jumpThreat(game, gap) {
  const { player: p, cpu } = game;
  if (Math.abs(p.y - cpu.y) > 65 || p.attackDone) return false;
  if (p.action === 'kick') {
    if (game.ai.level.advancedCombat && cpu.characterId === 'tongshen') return false;
    if (cpu.cooldown <= .12 && moveData('kick', cpu.characterId).reach >= gap) return false;
    return moveData('kick', p.characterId).reach > 120 && gap > 125 && gap <= 200 &&
      p.actionDuration - p.actionTime >= .06 && p.actionTime >= .24;
  }
  if (p.action !== 'special' || isDodgeSpecial(p)) return false;
  const move = moveData('special', p.characterId);
  if (gap > move.reach + 40) return false;
  if (move.hitFrames) return p.actionTime > .3 && p.actionDuration - p.actionTime >= .08;
  const untilHit = p.characterId === 'tongshen' ? p.actionTime - p.actionDuration * 2 / 3 :
    p.actionTime - move.active;
  return untilHit >= .18 && untilHit <= .47;
}

export function combatJump(game) {
  const { cpu, player: p, ai } = game;
  if (p.falling || p.hp <= 0 || cpu.jumpLock > 0 || cpu.dodgeProtection > 0) return false;
  const gap = Math.abs(cpu.x - p.x);
  const side = Math.sign(p.x - cpu.x) || cpu.face;
  const safe = game.mode !== 'knockout' || edgeRoom(game, cpu, side) > 95;
  const evade = jumpThreat(game, gap);
  if (!ai.level.advancedCombat) {
    if (!ai.level.jumpEvade || !safe || !evade || !cpu.grounded || !jump(cpu)) return false;
    cpu.vx = 0;
    cpu.aiGoal = { label: '跳躍閃避', x: cpu.x, y: cpu.y };
    return true;
  }
  const intercept = cpu.characterId !== 'tongshen' && cpu.grounded && !p.grounded && p.vy < -300 && p.hitStun <= 0 &&
    cpu.y - p.y > 40 && cpu.y - p.y < 130 && gap < 245;
  const canFlank = game.mode !== 'knockout' ||
    (edgeRoom(game, p, side) > 180 && edgeRoom(game, cpu, -side) > 95);
  const cross = canFlank && cpu.flankUntil > ai.time && !cpu.grounded && cpu.airJumpAvailable &&
    cpu.y < p.y - 95 && gap < 115 && p.grounded;
  if (!safe || (!cross && (!cpu.grounded || (!evade && !intercept)))) return false;
  if (!jump(cpu)) return false;
  // Reserve the second jump near ledges. Only cross against a committed ground move.
  if (evade && canFlank && !cross && p.action === 'special' && gap < 140) {
    cpu.flankUntil = ai.time + .38;
  }
  const label = cross ? '二段跳繞背' : evade ? '跳躍閃避' : '空中攔截';
  cpu.aiGoal = { label, x: p.x + side * (cross ? 80 : -50), y: cpu.y };
  cpu.vx = side * 270;
  // Keep the heading until the CPU has cleared the opponent's centre.
  game.aiTimer = cross ? (gap + 40) / 270 : .1;
  return true;
}
