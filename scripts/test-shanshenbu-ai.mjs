import assert from 'node:assert/strict';
import { createMatch, updateMatch } from '../js/match.js';
import { createAnalysis, observe } from '../js/ai-behavior.js';
import { attack, finishCutscene } from '../js/combat.js';
import { updateEnemyAI } from '../js/enemy.js';
import { shouldDodgeSpecial } from '../js/hard-tactics.js';

function duel(level, opponent = 'niulai', distance = 210) {
  const game = Object.assign(createMatch('practice', opponent, 'shanshenbu', 0),
    { ai: createAnalysis(level), state: 'playing', videosEnabled: false });
  game.player.x = 100;
  game.cpu.x = 100 + distance;
  game.player.energy = game.cpu.energy = 50;
  assert(attack(game, game.player, 'special'));
  return game;
}
function step(game) {
  updateMatch(game, 1 / 60, (_, __, dt) => {
    observe(game, dt);
    updateEnemyAI(game, dt);
  });
}

for (const level of ['normal', 'hard']) {
  const game = duel(level);
  game.aiTimer = .2;
  step(game);
  assert.equal(game.cpu.energy, level === 'hard' ? 0 : 50);
  for (let i = 0; i < 15; i++) step(game);
  assert.equal(game.cpu.action, 'special');
  assert.equal(game.cpu.energy, 0);
  assert.equal(game.cpu.aiGoal.label, '閃身避招');

  // Close enough for a lethal jab or a jump. The defensive special wins priority.
  const close = duel(level, 'niulai', 80);
  close.player.hp = 1;
  close.player.actionTime = .83;
  step(close);
  assert.equal(close.cpu.action, 'special');
  assert(close.cpu.grounded);
  for (let i = 0; i < 30; i++) step(close);
  assert.equal(close.cpu.hp, close.cpu.stats.maxHp);

  for (const change of [
    g => g.cpu.energy = 49, g => g.cpu.cooldown = .3, g => g.cpu.hitStun = .2,
    g => g.cpu.paralysisTime = .2, g => g.player.attackDone = true,
    g => g.player.y -= 91, g => g.cpu.x = g.player.x + 251,
    g => g.cpu.dodgeProtection = .4
  ]) {
    const test = duel(level);
    change(test);
    updateEnemyAI(test, 1 / 60);
    assert.notEqual(test.cpu.action, 'special');
  }
  const mirror = duel(level, 'shanshenbu', 135);
  mirror.cpu.energy = 100;
  step(mirror);
  assert.equal(mirror.cpu.energy, 100);
  const video = duel(level);
  video.videosEnabled = true;
  step(video);
  assert.equal(video.cutscene.side, 'cpu');
  finishCutscene(video);
  assert.equal(video.cpu.action, 'special');
  assert.equal(video.cpu.energy, 0);
}
const easy = duel('easy');
step(easy);
assert.equal(easy.cpu.energy, 50);
assert(shouldDodgeSpecial(duel('hard', 'stickman', 240)));
assert(!shouldDodgeSpecial(duel('hard', 'stickman', 241)));
assert(shouldDodgeSpecial(duel('normal', 'naiwa', 300)));
assert(!shouldDodgeSpecial(duel('normal', 'naiwa', 301)));
console.log('Shanshenbu dodge priority, timing, range, energy, safety and video checks passed.');
