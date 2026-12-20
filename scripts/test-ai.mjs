import assert from 'node:assert/strict';
import { createAnalysis, observe, levels } from '../js/ai-behavior.js';
import { chooseGoal, updateEnemyAI } from '../js/enemy.js';
import { createMatch, updateMatch } from '../js/match.js';
import { attack, hit } from '../js/combat.js';
import { jump } from '../js/player.js';

function match(level = 'normal', mode = 'practice') {
  return { ...createMatch(mode, 'stickman', 'stickman', 0),
    ai: createAnalysis(level), videosEnabled: false, state: 'playing' };
}
const g = match();
const { player: p, cpu, ai } = g;
function tick(seconds) {
  for (let i = 0; i < seconds * 60; i++) observe(g, 1 / 60);
}
assert.equal(attack(g, p, 'special'), false);
assert.equal(ai.events.length, 0);
for (let i = 0; i < 6; i++) {
  p.cooldown = 0;
  assert(attack(g, p, 'kick'));
  assert(!attack(g, p, 'kick'));
  p.actionTime = 0;
  p.grounded = true;
  ai.record(jump(p));
  tick(.75);
}
assert(ai.scores.jump > .3 && ai.scores.attack > .3);
tick(16);
assert.equal(ai.events.length, 0);
for (let i = 0; i < 2; i++) {
  p.energy = 50;
  p.cooldown = 0;
  tick(.4);
  assert(attack(g, p, 'special'));
  tick(.2);
}
assert.equal(ai.specials.length, 2);
assert(ai.specials.every(t => t < 1));
p.action = 'idle';
p.actionTime = 0;
assert(!('item' in ai.scores));

// Only missing health or energy makes a pickup worth pursuing.
for (const difficulty of Object.keys(levels)) {
  const game = match(difficulty);
  const bot = game.cpu;
  bot.energy = 100;
  game.items.push({ type: 'hp', x: bot.x, y: bot.y - 50 });
  game.itemSpawns.energy = { type: 'energy', x: bot.x, y: bot.y - 50, spawnClock: 88 };
  assert.equal(chooseGoal(game).drop, undefined);
  bot.hp = 40;
  assert.equal(chooseGoal(game).label, '爭取補血');
  bot.hp = bot.stats.maxHp;
  bot.energy = 0;
  assert.equal(chooseGoal(game).label, '爭取能量');
}

const original = Math.random;
try {
  Math.random = () => .1;
  for (const key in ai.scores) ai.scores[key] = 0;
  p.grounded = true;
  ai.scores.far = 1;
  assert.equal(chooseGoal(g).label, '積極追擊');
  cpu.x = p.x + 100;
  p.cooldown = 0;
  ai.scores.attack = 1;
  assert.equal(chooseGoal(g).label, '誘敵後撤');
  p.cooldown = .5;
  assert.equal(chooseGoal(g).label, '趁隙反擊');
  p.cooldown = 0;
  ai.scores.special = 1;
  p.energy = 46;
  tick(.1);
  assert.equal(chooseGoal(g).label, '大招警戒');
  p.y = 290;
  p.vx = p.vy = 0;
  p.grounded = false;
  ai.scores.jump = 1;
  assert.equal(chooseGoal(g).label, '預判落地');
} finally { Math.random = original; }

// A reaction can mature between tactic updates, even while moving to an item.
for (const difficulty of Object.keys(levels)) {
  const game = match(difficulty);
  const { cpu, player, ai } = game;
  cpu.x = player.x + 90;
  cpu.aiGoal = { label: '爭取補血', x: cpu.x, y: cpu.y, drop: { spawnClock: 88 } };
  game.aiTimer = .3;
  updateEnemyAI(game, .01);
  assert.equal(cpu.action, 'idle');
  ai.time = .11;
  updateEnemyAI(game, .01);
  if (difficulty !== 'hard') {
    assert.equal(cpu.action, 'idle');
    continue;
  }
  assert.equal(cpu.action, 'kick');
  hit(game, cpu, player);
  assert.equal(cpu.pressUntil, ai.time + 1.5);
  player.hitStun = 0;
  cpu.x = player.x + 220;
  assert.equal(chooseGoal(game).label, '連續追擊');
  ai.time += 1.51;
  assert.notEqual(chooseGoal(game).label, '連續追擊');
}

// Save energy on a lethal jab. Spend it to punish a vulnerable opponent.
for (const hp of [1, 100]) {
  const game = match('hard');
  game.cpu.x = game.player.x + 90;
  game.cpu.energy = 50;
  game.player.hp = hp;
  game.player.hitStun = .2;
  updateEnemyAI(game, .01);
  game.ai.time = .11;
  updateEnemyAI(game, .01);
  assert.equal(game.cpu.action, hp === 1 ? 'kick' : 'special');
  assert.equal(game.cpu.energy, hp === 1 ? 50 : 0);
}

for (const [difficulty, level] of Object.entries(levels)) {
  for (const mode of ['practice', 'knockout']) {
    const game = match(difficulty, mode);
    updateEnemyAI(game, 0);
    assert(game.aiTimer >= level.min && game.aiTimer <= level.max);
    for (let frame = 0; frame < 5500 && game.state === 'playing'; frame++) {
      if (!(frame % 48)) attack(game, game.player, 'kick');
      updateMatch(game, 1 / 60, (_, __, dt) => {
        observe(game, dt);
        updateEnemyAI(game, dt);
      });
      assert(Number.isFinite(game.cpu.x + game.cpu.y));
    }
    assert(game.ai.samples.length <= level.memory * 10 + 2);
    assert.notEqual(game.state, 'playing');
  }
}
console.log('AI observations, tactics, difficulty timers and six simulated matches passed.');
