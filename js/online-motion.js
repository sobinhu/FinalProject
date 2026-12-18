import { isHitStopped } from './combat.js';
import { fighterGap, moveFighter } from './match.js';
import { dampHorizontal } from './player.js';

export function createMotion() {
  let seq = 0, pending = [], axis = 0;
  let predicted, lastTime, offset = 0, receivedAt;

  function reset() {
    predicted = null;
    pending = [];
    offset = axis = 0;
  }

  function constrain(game, x) {
    const other = game.onlineSide === 'player' ? game.cpu : game.player;
    const gap = fighterGap(game[game.onlineSide], other);
    const left = game[game.onlineSide].x <= other.x;
    if (gap) x = left ? Math.min(x, other.x - gap) : Math.max(x, other.x + gap);
    return game.mode === 'practice' ? Math.max(38, Math.min(game.W - 38, x)) : x;
  }

  function advance(game, until) {
    // Keep vertical physics, collision pushes and combat entirely on the server.
    while (lastTime < until) {
      const ms = Math.min(1000 / 60, until - lastTime);
      moveFighter(predicted, axis);
      predicted.x = constrain(game, predicted.x + predicted.vx * ms / 1000);
      dampHorizontal(predicted, ms / 1000);
      offset *= Math.exp(-ms / 45);
      lastTime += ms;
    }
  }

  function input(game, direction, now) {
    if (predicted) advance(game, Math.min(now, receivedAt + 120));
    axis = direction;
    pending.push({ seq: ++seq, direction, now });
    if (pending.length > 64) pending.shift();
    return seq;
  }

  function reconcile(game, frame, rtt, now) {
    const f = game[game.onlineSide];
    if (game.state !== 'playing' || game.pendingResult || !Number.isInteger(frame.moveAck)) {
      reset();
      return;
    }
    pending = pending.filter(input => input.seq > frame.moveAck);
    if (f.hp <= 0 || f.falling || f.hitStun > 0 || f.action === 'down' ||
        isHitStopped(game) || (f.actionTime > 0 && (f.action !== 'special' || f.comboWhip))) {
      predicted = null;
      offset = 0;
      return;
    }
    if (predicted) advance(game, Math.min(now, receivedAt + 120));
    const previous = predicted && predicted.x + offset;
    predicted = { ...f };
    receivedAt = now;
    // A snapshot reflects local inputs roughly one round trip ago.
    lastTime = now - Math.min(150, rtt);
    axis = frame.axis;
    for (const input of pending) {
      advance(game, input.now);
      axis = input.direction;
    }
    advance(game, now);
    const error = previous == null ? 0 : previous - predicted.x;
    offset = Math.abs(error) < 48 ? error : 0;
  }

  function draw(game, render, now) {
    if (!predicted || game.state !== 'playing') return render();
    advance(game, Math.min(now, receivedAt + 120));
    const side = game.onlineSide, original = game[side];
    game[side] = { ...predicted, x: constrain(game, predicted.x + offset) };
    try { render(); } finally { game[side] = original; }
  }

  return { input, reconcile, draw, reset };
}
