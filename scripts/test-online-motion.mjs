import assert from 'node:assert/strict';
import { createMatch } from '../js/match.js';
import { createMotion } from '../js/online-motion.js';

for (const side of ['player', 'cpu']) {
  const game = createMatch('practice', 'stickman', 'stickman', 0);
  game.state = 'playing';
  game.onlineSide = side;
  const motion = createMotion();
  const local = game[side], start = local.x;
  const dir = side === 'player' ? 1 : -1;
  const other = side === 'player' ? game.cpu : game.player;
  function position(time) {
    let x;
    motion.draw(game, () => { x = game[side].x; }, time);
    assert.equal(game[side], local);
    return x;
  }
  const frame = { moveAck: 0, axis: 0 };
  motion.reconcile(game, frame, 80, 0);
  const seq = motion.input(game, dir, 5);
  assert.equal(position(15), start + dir * 2.7);
  assert.equal(local.x, start);
  motion.reconcile(game, frame, 80, 35);
  assert(Math.abs(position(45) - (start + dir * 10.8)) < .01);
  local.x += dir * 4.5;
  motion.reconcile(game, { moveAck: seq, axis: dir }, 80, 100);
  assert(Math.abs(position(100) - (start + dir * 25.65)) < .01);
  const stop = motion.input(game, 0, 101);
  const stopped = position(130);
  motion.reconcile(game, { moveAck: stop, axis: 0 }, 80, 200);
  assert(Math.abs(position(200) - local.x) > 0);
  assert(Math.abs(position(310) - local.x) < Math.abs(stopped - local.x));
  local.hitStun = .3;
  motion.reconcile(game, frame, 80, 320);
  assert.equal(position(330), local.x);
  local.hitStun = 0;
  local.x = other.x - dir * 50;
  motion.reconcile(game, { moveAck: stop, axis: dir }, 80, 350);
  assert.equal(position(375), other.x - dir * 48);
  local.x = start;
  motion.reconcile(game, { moveAck: stop, axis: 0 }, 80, 390);
  assert.equal(position(390), start);
  game.state = 'paused';
  motion.reconcile(game, frame, 80, 400);
  assert.equal(position(430), start);
}
console.log('P1 and P2 prediction, replay, correction, stun, collision and pause passed.');
