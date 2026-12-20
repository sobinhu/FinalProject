// Mirror matches against a fixed approach-and-attack policy, at 60 Hz.
import { createMatch, updateMatch, moveFighter } from '../js/match.js';
import { createAnalysis, observe } from '../js/ai-behavior.js';
import { updateEnemyAI } from '../js/enemy.js';
import { jump } from '../js/player.js';
import { attack, moveData } from '../js/combat.js';
import { characters } from '../js/characters.js';

function simulate(id, seed, difficulty) {
  Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const game = Object.assign(createMatch('practice', id, id, 0),
    { ai: createAnalysis(difficulty), state: 'playing', videosEnabled: false });
  const { player, cpu } = game;
  const kickRange = moveData('kick', id).reach;
  const specialRange = moveData('special', id).reach;
  // Independent schedule so changes to CPU randomness cannot change the player's rhythm.
  const period = 95 + seed % 50;
  const phase = seed * 17 % period;
  for (let frame = 0; frame < 5401 && game.state === 'playing' && !game.pendingResult; frame++) {
    const dx = cpu.x - player.x;
    const special = player.energy >= 50;
    const beat = (frame + phase) % period;
    const retreat = varied && beat < 24;
    if (varied && beat === 25 && frame % 3 !== 0) {
      const action = jump(player);
      if (action) game.ai.record(action);
    }
    const range = varied ? (special ? specialRange : kickRange + (cpu.vx * dx < 0 ? 30 : 0)) :
      (special ? 170 : 120);
    if (frame % (varied ? 3 : 6) === 0 && Math.abs(dx) <= range &&
        (!varied || Math.abs(cpu.y - player.y) <= 90)) {
      attack(game, player, special ? 'special' : 'kick');
    }
    updateMatch(game, 1 / 60, (_, __, dt) => {
      moveFighter(player, retreat ? -Math.sign(dx) : Math.abs(dx) > 72 ? Math.sign(dx) : 0);
      observe(game, dt);
      updateEnemyAI(game, dt);
    });
  }
  const result = game.pendingResult ?? game.state;
  if (result === 'playing') throw new Error('Unfinished match');
  return [Number(result === 'lose'), Number(result === 'draw'), cpu.matchStats.damage, cpu.matchStats.attempts];
}

const varied = process.argv.includes('--varied');
const random = Math.random;
const difficulty = process.argv[2] ?? 'hard';
const ids = Object.keys(characters);
try {
  console.log('character wins draws avgDamage avgAttempts (100 matches each)');
  for (const id of ids) {
    const totals = [0, 0, 0, 0];
    for (let seed = 1; seed <= 100; seed++) {
      simulate(id, seed, difficulty).forEach((value, i) => totals[i] += value);
    }
    console.log(id, totals[0], totals[1], totals[2] / 100, totals[3] / 100);
  }
} finally { Math.random = random; }
