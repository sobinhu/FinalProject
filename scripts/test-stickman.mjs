import assert from 'node:assert/strict';
import { createMatch, updateMatch } from '../js/match.js';
import { attack, isHitStopped } from '../js/combat.js';

for (const mode of ['practice', 'knockout']) {
  const normal = createMatch(mode, 'stickman', 'stickman', 0);
  normal.state = 'playing';
  normal.cpu.x = normal.player.x + 90;
  assert(attack(normal, normal.player, 'kick'));
  for (let i = 0; i < 24; i++) updateMatch(normal, 1 / 60, () => {});
  assert.equal(normal.cpu.hp, 100 - (12 - 5));

  for (const scenario of ['full', 'miss', 'kick', 'trade']) {
    const match = createMatch(mode, 'stickman', 'stickman', 0);
    match.state = 'playing';
    match.effectQueue = [];
    const { player, cpu } = match;
    player.x = 400;
    cpu.x = scenario === 'miss' || scenario === 'kick' ? 700 : 490;
    player.energy = cpu.energy = 50;
    assert(attack(match, player, 'special'));
    if (scenario === 'trade') assert(attack(match, cpu, 'special'));
    const hits = [];
    let stopped = 0;
    for (let tick = 0; tick < 150; tick++) {
      if (scenario === 'kick' && tick === 63) cpu.x = 490;
      const hp = cpu.hp;
      const clock = match.clock;
      const time = player.actionTime;
      updateMatch(match, 1/60, () => {});
      if (clock === match.clock) {
        stopped++;
        assert.equal(player.actionTime, time);
      }
      if (hp !== cpu.hp) {
        const impacts = JSON.parse(JSON.stringify(match.stickImpacts));
        const hit = impacts.find(i => i.side === 'cpu');
        hits.push([hit.strike, hp - cpu.hp]);
        assert.equal(isHitStopped({stickImpacts: impacts}), hit.strike === 3);
        if (scenario === 'trade') assert.equal(impacts.length, 2);
      }
    }
    assert.deepEqual(hits, scenario === 'miss' ? [] : scenario === 'kick' ? [[3,13]] : [[1,8],[2,8],[3,13]]);
    assert.equal(stopped, scenario === 'miss' ? 0 : 6);
    assert.equal(match.stickImpacts.length, 0);
    assert.equal(match.effectQueue.length, 0);
  }
}
console.log('Stickman hits, misses, trades, snapshots, hit stop and expiry passed.');
