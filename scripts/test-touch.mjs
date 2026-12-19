// Exercise the actual input and network adapters without a browser or a live room.
import assert from 'node:assert/strict';
import { createMatch } from '../js/match.js';

const nodes = new Map();
function node(id) {
  if (nodes.has(id)) return nodes.get(id);
  const events = new Map();
  const classes = new Set();
  const element = {
    hidden: true, dataset: {}, style: { setProperty() {} },
    classList: { add: c => classes.add(c), remove: c => classes.delete(c),
      toggle: (c, on) => on ? classes.add(c) : classes.delete(c) },
    addEventListener(type, fn) { events.set(type, fn); },
    fire(type, values = {}) { events.get(type)({ preventDefault() {}, button: 0, ...values }); },
    querySelector: node, getElementById: id => node('#' + id), getContext() {},
    setAttribute() {}, focus() {}, showModal() { this.open = true; }, close() { this.open = false; },
    getBoundingClientRect() { return { left: 0, width: 120 }; },
    setPointerCapture() {}, closest() { return this; }
  };
  nodes.set(id, element);
  return element;
}
globalThis.document = node('document');
document.body = node('body');
globalThis.window = node('window');
globalThis.matchMedia = node;
globalThis.location = { hostname: 'localhost' };
const sent = [];
globalThis.WebSocket = class {
  static OPEN = 1;
  readyState = 1;
  send(data) { sent.push(JSON.parse(data)); }
};
const coarse = node('(pointer: coarse)');
coarse.matches = true;
const pad = node('#touch-pad');
const keys = ['KeyA','KeyD','KeyK','KeyU','Space'];
pad.querySelectorAll = () => keys.map(key => {
  node(key).dataset.key = key;
  return node(key);
});
const { game } = await import('../js/state.js');
const { setupInput } = await import('../js/input.js');
const { setupOnline } = await import('../js/online.js');
const online = setupOnline(() => {});
const sync = setupInput(() => {}, online, () => { game.state = 'paused'; });
const down = (pointerId, key) => pad.fire('pointerdown', { pointerId, target: node(key) });
const up = pointerId => pad.fire('pointerup', { pointerId });
const start = () => {
  Object.assign(game, createMatch('practice','stickman','stickman',0), { state: 'playing' });
  sync();
};
start();
assert.equal(pad.hidden, false);
down(1, 'KeyD');
down(2, 'Space');
assert.equal(game.player.grounded, false);
up(2);
down(3, 'Space');
assert.equal(game.player.airJumpAvailable, false);
assert(game.keys.has('KeyD'));
up(3);
pad.fire('pointermove', { pointerId: 1, clientX: 15 });
assert.deepEqual([...game.keys], ['KeyA']);
down(4, 'KeyA');
up(1);
assert(game.keys.has('KeyA'));
document.fire('keydown', { code: 'KeyA' });
pad.fire('pointercancel', { pointerId: 4 });
assert(game.keys.has('KeyA'));
document.fire('keyup', { code: 'KeyA' });
assert.equal(game.keys.size, 0);
down(5, 'KeyK');
assert.equal(game.player.action, 'kick');
up(5);
start();
game.player.energy = 100;
down(6, 'KeyU');
assert.equal(game.player.action, 'special');
up(6);
game.state = 'cutscene';
sync();
down(7, 'KeyD');
game.state = 'playing';
sync();
assert(game.keys.has('KeyD'));
pad.fire('lostpointercapture', { pointerId: 7 });
assert.equal(game.keys.size, 0);
down(8, 'KeyA');
const portrait = node('(orientation: portrait)');
portrait.matches = true;
portrait.fire('change');
sync();
assert.equal(game.state, 'paused');
assert(pad.hidden && node('#rotate-device').open && !game.keys.size);
portrait.matches = false;
portrait.fire('change');
assert(!node('#rotate-device').open);
start();
game.selectedCharacter = 'stickman';
node('#create-room').onclick();
assert(online.active);
down(10, 'KeyD');
for (const key of ['Space', 'KeyK', 'KeyU']) { down(11, key); up(11); }
up(10);
assert.deepEqual(sent.map(m => m.action ?? m.axis), [1, 'jump', 'kick', 'special', 0]);
down(12, 'KeyA');
window.fire('blur');
assert.equal(sent.at(-1).axis, 0);
game.state = 'win';
sync();
assert(pad.hidden);
coarse.matches = false;
coarse.fire('change');
start();
assert(pad.hidden);
document.fire('keydown', { code: 'KeyW' });
assert.equal(sent.at(-1).action, 'jump');
console.log('Touch, hybrid keyboard, rotation, cutscene and simulated socket inputs passed.');

const { setupSwipe, renderDensity } = await import('../js/touch.js');
assert.equal(renderDensity(3), 3);
coarse.matches = true;
assert.equal(renderDensity(3), 1.5);
assert.equal(renderDensity(1), 1);
const surface = node('.picker-window');
const shifts = [];
setupSwipe(surface, direction => shifts.push(direction));
for (const [dx, dy, cancel] of [[-70, 3], [50, 2], [-10, 1], [50, 60], [90, 0, true]]) {
  const event = { isPrimary: true, pointerId: 2, pointerType: 'touch', clientX: 100, clientY: 80 };
  surface.fire('pointerdown', event);
  if (cancel) surface.fire('pointercancel', event);
  surface.fire('pointerup', { ...event, clientX: 100 + dx, clientY: 80 + dy });
}
assert.deepEqual(shifts, [1, -1]);
console.log('Swipe direction, thresholds, cancellation and resolution cap passed.');
