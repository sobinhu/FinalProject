import { fightingGoal, preferSpecial, combatJump, shouldDodgeSpecial } from './hard-tactics.js';
import { practiceArena } from './practice-arena.js';
import { knockoutArena } from './knockout-arena.js';
import { moveFighter } from './match.js';
import { jump, GRAVITY } from './player.js';
import { attack, moveData, isEvading, weakenedAttackScale } from './combat.js';
import { itemSize } from './items.js';

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

function predictLanding(game, error) {
  const p = game.player;
  const platforms = game.mode === 'knockout' ? knockoutArena(game).platforms :
    [...practiceArena(game).ledges, { left: 38, right: game.W - 38, y: game.GROUND }];
  const offset = (Math.random() * 2 - 1) * error;
  for (const platform of platforms) {
    const d = p.vy ** 2 + 2 * GRAVITY * (platform.y - p.y);
    if (d < 0) continue;
    const seconds = (Math.sqrt(d) - p.vy) / GRAVITY;
    if (seconds < 0) continue;
    const x = p.x + p.vx * seconds;
    if (x >= platform.left && x <= platform.right) {
      return { x: clamp(x + offset, platform.left, platform.right), y: platform.y };
    }
  }
}

export function chooseGoal(game) {
  const floor = knockoutArena(game).platforms.at(-1);
  const { cpu, player } = game;
  const gap = Math.abs(player.x - cpu.x);
  const knockout = game.mode === 'knockout';
  const aligned = Math.abs(player.y - cpu.y) < 85;
  const side = Math.sign(player.x - cpu.x) || cpu.face;
  const nearEdge = knockout && (side > 0 ? player.x > floor.right - 105 : player.x < floor.left + 105);
  let best = { label: nearEdge ? '場邊追擊' : '接近對手', x: player.x - side * 72, y: player.y, score: nearEdge ? 58 : 32 };
  const incoming = moveData(player.action, player.characterId);
  if (aligned && incoming && !player.attackDone && gap < incoming.reach + 18) {
    best = { label: '拉開距離', x: player.x - side * (incoming.reach + 48), y: cpu.y, score: 64 };
  } else if (aligned && gap < 100 && cpu.cooldown > 0.18) {
    best = { label: '等待攻擊冷卻', x: player.x - side * 128, y: cpu.y, score: 35 };
  }

  const { level, scores, readyAt, warningAt, time } = game.ai;
  if (level.pressureSeconds && best.label !== '拉開距離' && !player.falling && player.hp > 0) {
    const pressing = cpu.pressUntil > time;
    if (!level.advancedCombat && pressing) {
      return { label: '連續追擊', x: player.x - side * 60, y: player.y };
    }
    const opening = player.hitStun > 0 || player.paralysisTime > 0 ||
      (player.cooldown > .15 && (!incoming || player.attackDone));
    const inRange = aligned && cpu.cooldown <= .1 && gap <= moveData('kick', cpu.characterId).reach + 55;
    if (level.advancedCombat && (pressing || opening || inRange)) {
      const label = opening ? '趁隙反擊' : pressing ? '連續追擊' : '主動進攻';
      return fightingGoal(game, side, label);
    }
  }
  const adapt = Math.random() < level.chance;
  const bonus = (strength, points) => strength * level.weight * points;
  function consider(label, x, y, score, hold = false) {
    if (best.label !== '拉開距離' && score > best.score) best = { label, x, y, score, hold };
  }
  if (adapt && !player.falling) {
    const reach = moveData('kick', player.characterId).reach;
    const special = moveData('special', player.characterId);
    const range = special.finisherReach ?? special.reach;
    const caution = Math.max(scores.attack, scores.close, scores.retaliate);
    if (scores.far > .25 && gap > 130) {
      consider('積極追擊', player.x - side * 48, player.y, 32 + bonus(scores.far, 35));
    }
    if (aligned && caution > .3 && gap < reach + 50) {
      if (player.cooldown > .15 && (!incoming || player.attackDone)) {
        consider('趁隙反擊', player.x - side * 48, player.y, 40 + bonus(caution, 45));
      } else if (cpu.cooldown > 0 || player.cooldown <= .15) {
        consider('誘敵後撤', player.x - side * (reach + 28), cpu.y, 30 + bonus(caution, 45), true);
      }
    }
    const air = Math.max(scores.jump, scores.escape);
    if (!player.grounded && air > .3 && player.y < game.GROUND && player.hitStun <= 0) {
      const landing = predictLanding(game, level.error);
      if (landing) consider('預判落地', landing.x - side * 62, landing.y, 25 + bonus(air, 50));
    }
    const warning = warningAt != null && time - warningAt <= 1.2 ||
      readyAt !== null && time - readyAt <= 1.2;
    if (scores.special > .35 && aligned && warning && gap < range + 42 && !incoming) {
      consider('大招警戒', player.x - side * (range + 45), cpu.y, 35 + bonus(scores.special, 50), true);
    }
  }

  const drops = [...game.items, ...Object.values(game.itemSpawns).filter(s => s.spawnClock < game.clock)];
  for (const drop of drops) {
    const health = drop.type === 'hp';
    const missing = health ? cpu.stats.maxHp - cpu.hp : 100 - cpu.energy;
    if (missing < 12) continue;
    const distance = Math.abs(drop.x - cpu.x) + 0.5 * Math.abs(drop.y - (cpu.y - cpu.h / 2));
    const score = 35 + Math.min(missing, 70) * (health ? 1.1 : 0.65) - distance / 15;
    if (best.label !== '拉開距離' && score > best.score) {
      best = { label: health ? '爭取補血' : '爭取能量', x: drop.x, y: drop.y, drop, score };
    }
  }
  return best;
}

function approach(game, goal) {
  const floor = knockoutArena(game).platforms.at(-1);
  const { cpu } = game;
  let targetX = goal.x;
  const knockout = game.mode === 'knockout';
  // Fighters collect items with their entire body, while platform heights use foot coordinates.
  const desiredFootY = goal.drop ? goal.y + cpu.h + itemSize / 2 : goal.y;
  if (knockout) targetX = clamp(targetX, floor.left + 12, floor.right - 12);
  const ledges = knockout ? knockoutArena(game).platforms : practiceArena(game)?.ledges;
  if (ledges) {
    const destination = !goal.drop && ledges.find(p => p !== floor && p.y === goal.y &&
      game.player.x >= p.left && game.player.x <= p.right);
    if (destination) targetX = clamp(targetX, destination.left + 8, destination.right - 8);
    const ledge = ledges.find(p => p !== floor && cpu.grounded && cpu.y === p.y && cpu.x >= p.left && cpu.x <= p.right);
    if (ledge && goal.y > ledge.y + (goal.drop ? itemSize / 2 : 55) && targetX >= ledge.left && targetX <= ledge.right) {
      targetX = cpu.x < (ledge.left + ledge.right) / 2 ? ledge.left - 16 : ledge.right + 16;
    }
  }
  const dx = targetX - cpu.x;
  // During a committed chase, use the same movement speed available to the player.
  const speed = game.ai.level.advancedCombat || goal.label === '積極追擊' ? 270 : 245;
  cpu.vx = Math.abs(dx) > 6 ? Math.sign(dx) * speed : 0;
  const opponentBlocksItem = goal.drop && Math.abs(dx) > 55 &&
    Math.sign(dx) === Math.sign(game.player.x - cpu.x) &&
    Math.abs(game.player.x - cpu.x) < Math.min(85, Math.abs(dx));
  if (opponentBlocksItem && (cpu.grounded || (cpu.airJumpAvailable && cpu.y < game.player.y - 65))) {
    jump(cpu);
    return;
  }
  const ready = !goal.drop || game.clock <= goal.drop.spawnClock + 0.25;
  if (ready && Math.abs(dx) < 100 && cpu.y > desiredFootY + 4 &&
      (cpu.grounded || (cpu.airJumpAvailable && cpu.vy > -120))) jump(cpu);
}

function chaseDuringSpecial(game) {
  const { cpu, player } = game;
  if (cpu.comboWhip) return;
  const dx = player.x - cpu.x;
  const reach = moveData('special', cpu.characterId).reach;
  let axis = !player.falling && Math.abs(dx) > reach * 0.65 ? Math.sign(dx) : 0;
  if (game.mode === 'knockout') {
    const platforms = knockoutArena(game).platforms;
    const platform = platforms.find(p => cpu.grounded && cpu.y === p.y &&
      cpu.x >= p.left && cpu.x <= p.right) ?? platforms.at(-1);
    if ((axis < 0 && cpu.x <= platform.left + 12) ||
        (axis > 0 && cpu.x >= platform.right - 12)) axis = 0;
  }
  if (!axis) cpu.vx = 0;
  moveFighter(cpu, axis);
  // Follow a higher target only while a strike or projectile is still pending.
  if (!cpu.attackDone && !player.falling && !cpu.jumpLock &&
      cpu.y - player.y > 90 && player.vy < 200 &&
      (cpu.grounded || (cpu.airJumpAvailable && cpu.vy >= 0))) {
    jump(cpu);
  }
}

// Start reacting as a target approaches range. Recheck distance and vulnerability
// at execution, including on frames between movement decisions.
function hardAttack(game) {
  const { player: p, cpu, ai } = game;
  const gap = Math.abs(p.x - cpu.x);
  const kick = moveData('kick', cpu.characterId);
  const special = moveData('special', cpu.characterId);
  const charged = cpu.energy >= 50;
  const reach = charged ? Math.max(kick.reach, special.reach) : kick.reach;
  const closing = Math.sign(cpu.x - p.x) * p.vx;
  const landing = !p.grounded && p.vy > 0 && p.y < cpu.y && cpu.y - p.y <= p.vy * .15 + 12;
  if (p.hp <= 0 || p.falling || isEvading(p) || gap > reach + 55 ||
      (!landing && Math.abs(cpu.y - p.y) > 80)) {
    cpu.reactAt = null;
    return false;
  }
  cpu.reactAt ??= ai.time + .06 + Math.random() * .04;
  if (ai.time < cpu.reactAt || cpu.cooldown > 0) return false;

  // Compare heights at contact, accounting for a landing on the ground.
  const atContact = f => f.grounded ? f.y : Math.min(game.GROUND, f.y + f.vy * .15 + GRAVITY * .15 ** 2 / 2);
  const canKick = gap <= kick.reach + clamp(closing * .12, 0, 32) &&
    (kick.reach > 120 || Math.abs(atContact(p) - atContact(cpu)) <= 90);
  const power = cpu.stats.attack * (cpu.pixelationTime > 0 ? weakenedAttackScale : 1);
  const finish = canKick && p.hp <= Math.max(1, Math.round(power) - p.stats.defense);
  const opening = p.hitStun > 0 || p.paralysisTime > 0 || p.action === 'down' ||
    (p.cooldown > .15 && (p.attackDone || p.action === 'idle'));
  const committed = landing || (!p.grounded && !p.airJumpAvailable) || closing > 100;
  const useSpecial = charged && !finish && gap <= special.reach &&
    preferSpecial(game, gap, canKick, opening, committed);
  if (!useSpecial && !canKick) return false;
  if (!attack(game, cpu, useSpecial ? 'special' : 'kick')) return false;
  cpu.reactAt = null;
  if (useSpecial && game.state === 'playing') chaseDuringSpecial(game);
  const label = finish ? '收尾追擊' : useSpecial ? '大招追擊' :
    opening ? '趁隙反擊' : landing ? '落地攔截' : '普攻壓制';
  cpu.aiGoal = { label, x: p.x, y: p.y, attacking: true };
  return true;
}

export function updateEnemyAI(game, dt) {
  const floor = knockoutArena(game).platforms.at(-1);
  const { cpu, player } = game;
  game.aiTimer -= dt;
  if (cpu.hp <= 0 || cpu.falling || cpu.hitStun > 0 || cpu.paralysisTime > 0) {
    cpu.reactAt = null;
    cpu.aiGoal = null;
    return;
  }
  if (cpu.actionTime > 0) {
    if (cpu.action === 'special') chaseDuringSpecial(game);
    return;
  }
  if (game.mode === 'knockout' && (cpu.x < floor.left || cpu.x > floor.right)) {
    cpu.reactAt = null;
    const x = clamp(cpu.x, floor.left + 36, floor.right - 36);
    cpu.aiGoal = { label: '返回平台', x, y: floor.y };
    cpu.vx = Math.sign(x - cpu.x) * 270;
    if (cpu.airJumpAvailable && cpu.vy >= 0 && cpu.y >= floor.y - 45) jump(cpu);
    game.aiTimer = 0;
    return;
  }
  const hard = game.ai.level.advancedCombat;
  const decide = game.aiTimer <= 0;
  const dodgeCheck = cpu.characterId === 'shanshenbu' && game.ai.level.dodgeSpecial;
  // Start the 0.3s dodge windup at the first eligible check, before combatJump.
  if (dodgeCheck && (dodgeCheck === 'frame' || decide) && shouldDodgeSpecial(game) && attack(game, cpu, 'special')) {
    cpu.reactAt = null;
    cpu.vx = 0;
    cpu.aiGoal = { label: '閃身避招', x: cpu.x - cpu.face * cpu.w, y: cpu.y, attacking: true };
    return;
  }
  if (hard) {
    if (combatJump(game)) return;
    if (hardAttack(game)) return;
  }
  if (!decide && (!cpu.aiGoal || cpu.aiGoal.attacking)) {
    cpu.vx = 0;
    return;
  }
  if (decide) {
    const { min, max, jumpEvade } = game.ai.level;
    // Normal checks for a dodge only on its usual decision tick.
    const evading = !hard && jumpEvade && combatJump(game);
    if (!evading) cpu.aiGoal = chooseGoal(game);
    game.aiTimer = min + Math.random() * (max - min);
    if (evading) return;
  }
  const goal = cpu.aiGoal;
  approach(game, goal);
  if (hard || !decide || goal.drop || player.falling || cpu.cooldown > 0 ||
      goal.hold || goal.label === '拉開距離' || Math.abs(cpu.y - player.y) > 80) return;
  const gap = Math.abs(cpu.x - player.x);
  const special = !dodgeCheck && cpu.energy >= 50 && (goal.label === '場邊追擊' || gap > moveData('kick', cpu.characterId).reach || cpu.energy >= 90);
  const move = special ? 'special' : 'kick';
  if (gap <= moveData(move, cpu.characterId).reach && attack(game, cpu, move)) {
    if (special && game.state === 'playing') chaseDuringSpecial(game);
    const label = special ? (cpu.characterId === 'shanshenbu' ? '閃身後撤' : '大招擊退') : '普攻壓制';
    cpu.aiGoal = { label: goal.label === '趁隙反擊' ? goal.label : label,
      x: player.x, y: player.y, attacking: true };
  }
}
