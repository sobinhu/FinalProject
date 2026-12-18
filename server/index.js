import { createServer } from 'node:http';
import { randomInt } from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { characters, cutsceneTiming } from '../js/characters.js';
import { createMatch, moveFighter, updateMatch } from '../js/match.js';
import { jump } from '../js/player.js';
import { isHitStopped, attack, finishCutscene } from '../js/combat.js';

const http = createServer((_req, res) => res.end('NEON CLASH online'));
const sockets = new WebSocketServer({ server: http, maxPayload: 1024 });
const rooms = new Map();
const send = (client, data) => {
  if (client.readyState === WebSocket.OPEN) client.send(JSON.stringify(data));
};

function broadcast(room) {
  const { player, cpu, clock, state, openingRemaining, shake, itemSpawns, items, cutlets, soundWaves, particles, effectQueue } = room.match;
  const { mode, mapIndex, kills, koElapsed } = room.match;
  const data = { mode, mapIndex, kills, koElapsed, type: 'frame', cutscene: room.match.cutscene, player, cpu, clock, state, openingRemaining, shake, itemSpawns, items, cutlets, soundWaves, now: performance.now() };
  if (room.match.pendingResult) data.pendingResult = room.match.pendingResult;
  if (room.restartVote) data.restartVote = room.restartVote;
  // Drain once per broadcast, including hits between consecutive snapshots.
  if (room.match.stickImpacts.length) data.stickImpacts = room.match.stickImpacts;
  if (room.match.ironImpact) data.ironImpact = room.match.ironImpact;
  if (effectQueue) data.effects = effectQueue.splice(0);
  else data.particles = particles;
  for (const client of room.clients) {
    data.moveAck = client.moveAck;
    data.axis = client.axis;
    send(client, data);
  }
}

function handle(client, msg) {
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'ping' && Number.isSafeInteger(msg.id)) {
    send(client, { type: 'pong', id: msg.id });
    return;
  }
  const room = client.room;
  if (!room) {
    if (!['create', 'join'].includes(msg.type)) return;
    const mode = msg.mode === 'knockout' ? 'knockout' : 'practice';
    client.videosEnabled = msg.videosEnabled !== false;
    client.localEffects = msg.localEffects === true;
    client.waitForImages = msg.waitForImages === true;
    client.character = Object.hasOwn(characters, msg.character) ? msg.character : 'stickman';
    if (msg.type === 'create') {
      let code;
      do { code = String(randomInt(100000, 1000000)); } while (rooms.has(code));
      client.side = 'player';
      client.room = { code, mode, clients: [client], match: null };
      rooms.set(code, client.room);
      send(client, { type: 'seat', code, side: client.side });
      return;
    }
    const target = rooms.get(msg.code);
    if (!target || target.clients.length !== 1 || target.match) {
      send(client, { type: 'error', message: '找不到房間或房間已滿，請確認房號。' });
      return;
    }
    if (mode !== target.mode) {
      const name = target.mode === 'knockout' ? '擊飛模式' : '練習模式';
      send(client, { type: 'error', message: '此房間為' + name + '，請返回主畫面選擇相同模式。' });
      return;
    }
    client.side = 'cpu';
    target.clients.push(client);
    client.room = target;
    send(client, { type: 'seat', code: target.code, side: client.side });
    target.match = createMatch(target.mode, target.clients[0].character, client.character);
    target.match.videosEnabled = target.clients.some(peer => peer.videosEnabled);
    if (target.clients.every(peer => peer.localEffects)) target.match.effectQueue = [];
    // Older clients still expect frames immediately after joining.
    if (target.clients.every(peer => peer.waitForImages)) {
      target.waiting = true;
      const { mode, mapIndex, player, cpu } = target.match;
      for (const peer of target.clients) send(peer, { type: 'prepare', mode, mapIndex, player, cpu });
    } else {
      broadcast(target);
    }
    return;
  }
  const match = room.match;
  if (room.waiting) {
    if (msg.type !== 'imagesReady') return;
    client.imagesReady = true;
    if (room.clients.every(peer => peer.imagesReady)) {
      room.waiting = false;
      match.fightAt = performance.now() + match.openingRemaining * 1000;
      broadcast(room);
    }
    return;
  }
  if (match?.state === 'paused') {
    if (msg.type === 'videos') {
      client.videosEnabled = msg.videosEnabled !== false;
      match.videosEnabled = room.clients.some(peer => peer.videosEnabled);
      return;
    }
    if (msg.type === 'resume') {
      match.state = 'playing';
      room.restartVote = null;
    } else if (msg.type === 'restart') {
      if (room.restartVote && room.restartVote !== client.side) {
        room.match = createMatch(room.mode, match.player.characterId, match.cpu.characterId, match.mapIndex);
        if (match.effectQueue) room.match.effectQueue = [];
        room.match.videosEnabled = match.videosEnabled;
        room.restartVote = null;
      } else room.restartVote = client.side;
    } else return;
    broadcast(room);
    return;
  }
  if (match?.state === 'cutscene' && msg.type === 'move' && [-1, 0, 1].includes(msg.axis)) {
    client.axis = msg.axis;
    if (Number.isSafeInteger(msg.seq)) client.moveSeq = msg.seq;
    return;
  }
  if (match?.state !== 'playing' || match.pendingResult) return;
  if (msg.type === 'pause') {
    match.state = 'paused';
    for (const peer of room.clients) peer.axis = peer.pendingAxis = 0;
    broadcast(room);
    return;
  }
  const fighter = match[client.side];
  if (msg.type === 'move' && [-1, 0, 1].includes(msg.axis)) {
    client.axis = msg.axis;
    if (Number.isSafeInteger(msg.seq)) client.moveSeq = msg.seq;
    // A quick tap can arrive together with its release between simulation ticks.
    if (msg.axis) client.pendingAxis = msg.axis;
  }
  if (msg.type === 'action' && !isHitStopped(match)) {
    if (msg.action === 'jump') jump(fighter);
    if (msg.action === 'kick' || msg.action === 'special') attack(match, fighter, msg.action);
    if (match.cutscene) {
      const timing = characters[fighter.characterId].specialVideo.timing ?? cutsceneTiming;
      room.resumeAt = performance.now() + timing.enter + match.cutscene.duration * 1000 + timing.exit;
      for (const peer of room.clients) peer.pendingAxis = 0;
      broadcast(room);
    }
  }
}

sockets.on('connection', client => {
  client.axis = 0;
  client.pendingAxis = 0;
  client.moveAck = client.moveSeq = 0;
  client.alive = true;
  client.on('pong', () => { client.alive = true; });
  client.on('error', () => client.terminate());
  client.on('message', raw => {
    let msg;
    try { msg = JSON.parse(raw); } catch { client.close(1007); return; }
    handle(client, msg);
  });
  client.on('close', () => {
    const room = client.room;
    if (!room || rooms.get(room.code) !== room) return;
    rooms.delete(room.code);
    for (const other of room.clients) {
      if (other === client) continue;
      if (['countdown', 'playing', 'cutscene', 'paused'].includes(room.match?.state)) send(other, { type: 'left' });
      other.close();
    }
  });
});

let tick = 0;
setInterval(() => {
  tick++;
  for (const room of rooms.values()) {
    if (room.waiting) continue;
    if (room.match?.state === 'cutscene') {
      if (performance.now() < room.resumeAt) continue;
      finishCutscene(room.match);
      broadcast(room);
      continue;
    }
    if (!['countdown', 'playing'].includes(room.match?.state)) continue;
    updateMatch(room.match, 1 / 60, () => {
      for (const client of room.clients) {
        client.moveAck = client.moveSeq;
        moveFighter(room.match[client.side], client.axis || client.pendingAxis);
        client.pendingAxis = 0;
      }
    });
    if (tick % 2 === 0 || !['countdown', 'playing'].includes(room.match.state)) broadcast(room);
  }
}, 1000 / 60);

setInterval(() => {
  for (const client of sockets.clients) {
    if (!client.alive) { client.terminate(); continue; }
    client.alive = false;
    client.ping();
  }
}, 30000);
http.listen(Number(process.env.PORT || 3001), '0.0.0.0', () => {
  console.log('NEON CLASH listening on port', http.address().port);
});
