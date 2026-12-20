import assert from 'node:assert/strict';
import { createMatch, updateMatch } from '../js/match.js';
import { createAnalysis, observe } from '../js/ai-behavior.js';
import { combatJump, fightingGoal, preferSpecial, shouldDodgeSpecial } from '../js/hard-tactics.js';
import { updateEnemyAI, chooseGoal } from '../js/enemy.js';
import { knockoutArena, knockoutMaps } from '../js/knockout-arena.js';
import { attack, hit } from '../js/combat.js';

function duel(id, mode = 'practice', level = 'hard', map = 0) {
  const g = Object.assign(createMatch(mode, 'niulai', id, map),
    { ai: createAnalysis(level), videosEnabled: false, state: 'playing' });
  g.player.x = 340;
  g.cpu.x = 430;
  return g;
}
function windup(g) {
  g.player.energy = 50;
  assert(attack(g, g.player, 'special'));
  g.player.actionTime = .8;
}
const g = duel('stickman');
windup(g);
g.cpu.jumpLock = 1;
assert(!combatJump(g));
g.cpu.jumpLock = 0;
assert(combatJump(g));
assert.equal(g.cpu.aiGoal.label, '跳躍閃避');
g.cpu.y -= 110;
g.ai.time = .23;
assert(combatJump(g));
assert.equal(g.cpu.airJumpAvailable, false);
assert.equal(g.cpu.aiGoal.label, '二段跳繞背');

const flank = duel('stickman');
flank.player.x = 135;
flank.cpu.x = 225;
windup(flank);
for (let frame = 0; frame < 45; frame++) {
  updateMatch(flank, 1 / 60, (_, __, dt) => {
    observe(flank, dt);
    updateEnemyAI(flank, dt);
  });
}
assert(flank.cpu.x < flank.player.x);
assert.equal(flank.cpu.hp, flank.cpu.stats.maxHp);

for (const mode of ['practice', 'knockout']) {
  const easy = duel('stickman', mode, 'easy');
  windup(easy);
  updateEnemyAI(easy, .016);
  assert(easy.cpu.grounded);

  const normal = duel('stickman', mode, 'normal');
  windup(normal);
  normal.aiTimer = .025;
  updateEnemyAI(normal, .016);
  assert(normal.cpu.grounded);
  updateEnemyAI(normal, .016);
  assert.equal(normal.cpu.aiGoal.label, '跳躍閃避');
  assert(!normal.cpu.grounded && normal.cpu.airJumpAvailable);
  assert.equal(normal.cpu.flankUntil, undefined);
  assert(normal.aiTimer >= .18 && normal.aiTimer <= .28);
  assert(!combatJump(normal));

  const chase = duel('stickman', mode, 'normal');
  assert(attack(chase, chase.cpu, 'kick'));
  hit(chase, chase.cpu, chase.player);
  assert.equal(chase.cpu.pressUntil, .8);
  chase.player.hitStun = 0;
  chase.cpu.x = chase.player.x + 210;
  chase.ai.time = .79;
  assert.equal(chooseGoal(chase).label, '連續追擊');
  chase.ai.time = .81;
  assert.notEqual(chooseGoal(chase).label, '連續追擊');
}
const shot = duel('stickman');
shot.player.characterId = 'chaoge';
shot.player.x = 270;
attack(shot, shot.player, 'kick');
shot.player.actionTime = .28;
assert(combatJump(shot));

function stance(id, changes = {}) {
  const game = duel(id);
  Object.assign(game.player, changes);
  return game.player.x - fightingGoal(game, 1, '追擊').x;
}
assert.equal(stance('stickman'), 48);
assert.equal(stance('chaoge'), 145);
assert.equal(stance('tongshen'), 145);
assert.equal(stance('nikexing', { jumpLock: 1 }), 60);
assert.equal(stance('niulai', { pixelationTime: 2 }), 48);
assert.equal(stance('niulai', { pixelationTime: 0 }), 60);
assert.equal(stance('shanshenbu'), 60);
const ma = duel('mabaoguo');
ma.cpu.normalHitStreak = 4;
assert(!preferSpecial(ma, 95, true, true, true));
assert(preferSpecial(duel('naiwa'), 95, true, false, false));
const corner = duel('guanzhang');
corner.player.x = 45;
corner.cpu.x = 225;
assert(preferSpecial(corner, 180, false, false, false));

for (const [map] of knockoutMaps.entries()) {
  for (const side of [-1, 1]) {
    const game = duel('shanshenbu', 'knockout', 'hard', map);
    const floor = knockoutArena(game).platforms.at(-1);
    const edge = side < 0 ? floor.left : floor.right;
    game.cpu.x = edge - side * 20;
    game.player.x = edge - side * 105;
    windup(game);
    game.cpu.energy = 50;
    assert(!shouldDodgeSpecial(game));
    assert(combatJump(game));
    assert.equal(game.cpu.flankUntil, undefined);
    const lost = duel('stickman', 'knockout', 'hard', map);
    Object.assign(lost.cpu, { x: edge + side * 45, y: floor.y + 10, grounded: false, vy: 80 });
    lost.player.x = 480;
    const original = lost.cpu;
    for (let n = 0; n < 120 && !lost.cpu.grounded; n++) {
      updateMatch(lost, 1 / 60, (_, __, dt) => {
        observe(lost, dt);
        updateEnemyAI(lost, dt);
      });
    }
    assert.equal(lost.cpu, original);
    assert(lost.cpu.grounded && lost.cpu.x >= floor.left && lost.cpu.x <= floor.right);
  }
}
console.log('Combat jumps, character decisions, edge safety and recovery on both sides of every map passed.');
