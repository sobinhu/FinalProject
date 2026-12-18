import { practiceArena } from './practice-arena.js';
import { knockoutArena } from './knockout-arena.js';
import { moveFighter } from './match.js';
import { jump } from './player.js';
import { attack, moveData } from './combat.js';
import { itemSize } from './items.js';

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

function chooseGoal(game) {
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

  const drops = [...game.items, ...Object.values(game.itemSpawns).filter(s => s.spawnClock < game.clock)];
  for (const drop of drops) {
    const health = drop.type === 'hp';
    const missing = health ? cpu.stats.maxHp - cpu.hp : 100 - cpu.energy;
    if (missing < 12) continue;
    const distance = Math.abs(drop.x - cpu.x) + 0.5 * Math.abs(drop.y - (cpu.y - cpu.h / 2));
    const score = 35 + Math.min(missing, 70) * (health ? 1.1 : 0.65) - distance / 15;
    if (score > best.score) {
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
  cpu.vx = Math.abs(dx) > 6 ? Math.sign(dx) * 245 : 0;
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

export function updateEnemyAI(game, dt) {
  const floor = knockoutArena(game).platforms.at(-1);
  const { cpu, player } = game;
  if (cpu.hp <= 0 || cpu.falling || cpu.hitStun > 0) {
    cpu.aiGoal = null;
    return;
  }
  if (cpu.actionTime > 0) {
    if (cpu.action === 'special') chaseDuringSpecial(game);
    return;
  }
  if (game.mode === 'knockout' && (cpu.x < floor.left || cpu.x > floor.right)) {
    const x = clamp(cpu.x, floor.left + 36, floor.right - 36);
    cpu.aiGoal = { label: '返回平台', x, y: floor.y };
    cpu.vx = Math.sign(x - cpu.x) * 270;
    if (cpu.airJumpAvailable && cpu.vy >= 0 && cpu.y >= floor.y - 45) jump(cpu);
    game.aiTimer = 0;
    return;
  }
  game.aiTimer -= dt;
  const decide = game.aiTimer <= 0 || !cpu.aiGoal;
  if (decide) {
    cpu.aiGoal = chooseGoal(game);
    game.aiTimer = 0.16 + Math.random() * 0.12;
  }
  const goal = cpu.aiGoal;
  approach(game, goal);
  if (!decide || goal.drop || player.falling || cpu.cooldown > 0 ||
      goal.label === '拉開距離' || Math.abs(cpu.y - player.y) > 80) return;
  const gap = Math.abs(cpu.x - player.x);
  const special = cpu.energy >= 50 && (goal.label === '場邊追擊' || gap > moveData('kick', cpu.characterId).reach || cpu.energy >= 90);
  const move = special ? 'special' : 'kick';
  if (gap <= moveData(move, cpu.characterId).reach && attack(game, cpu, move)) {
    if (special && game.state === 'playing') chaseDuringSpecial(game);
    cpu.aiGoal = { label: special ? (cpu.characterId === 'shanshenbu' ? '閃身後撤' : '大招擊退') : '普攻壓制', x: player.x, y: player.y };
    game.aiTimer = 0;
  }
}
