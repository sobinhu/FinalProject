import assert from 'node:assert/strict';
import { createMatch } from '../js/match.js';
import { advanceParticles, impactEffects, knockoutBurst, receiveEffects } from '../js/hit-effects.js';

const match = () => createMatch('knockout', 'stickman', 'stickman', 0);
const server = match();
server.effectQueue = [];
server.cpu.vx = 200;
impactEffects(server, server.player, server.cpu, 100);
const clients = [match(), match()];
const trails = [{}, {}];
function broadcast() {
  const message = JSON.stringify(server.effectQueue.splice(0));
  clients.forEach((game, i) => receiveEffects(game, JSON.parse(message), trails[i]));
  assert.deepEqual(clients[0].particles, clients[1].particles);
}
for (const game of clients) game.cpu.hitStun = 0.2;
broadcast();
assert.equal(clients[0].particles.length, 18);
for (const game of clients) game.cpu = { ...game.cpu, x: game.cpu.x + 12 };
broadcast();
assert.equal(clients[0].particles.filter(p => p.ghost).length, 1);
impactEffects(server, server.player, server.cpu, 100);
server.cpu.falling = true;
knockoutBurst(server, server.cpu);
assert.equal(server.particles.length, 0);
for (const game of clients) game.cpu.hp = 0;
broadcast();
broadcast();
assert.equal(clients[0].particles.length, 19 + 18 + 24);
assert.ok(clients[0].particles.slice(-24).every(p => p.vy <= 0));
advanceParticles(clients[0], 1);
assert.equal(clients[0].particles.length, 0);

const single = match();
impactEffects(single, single.player, single.cpu, 100);
assert.equal(single.particles.length, 9);
console.log('Hit, trail, KO, expiry and single-player checks passed.');
