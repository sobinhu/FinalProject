import { createMotion } from './online-motion.js';
import { setupNetworkStatus } from './network-status.js';
import { receiveEffects } from './hit-effects.js';
import { characters, spritePaths } from './characters.js';
import { loadBattleImages, cancelBattleImages } from './battle-images.js';
import { game } from './state.js';
import { productionServer } from './online-config.js';

export function setupOnline(returnToMenu) {
  const lobby = document.querySelector('#lobby');
  const form = document.querySelector('#room-form');
  const status = document.querySelector('#room-status');
  const actions = lobby.querySelector('#room-actions');
  const code = lobby.querySelector('#room-code');
  const number = lobby.querySelector('#room-number');
  const back = lobby.querySelector('#close-lobby');
  const title = lobby.querySelector('#lobby-title');
  const restart = document.querySelector('#restart');
  const held = new Set();
  const motion = createMotion();
  const network = setupNetworkStatus(send);
  let mode;
  let socket = null;
  let pendingImages;
  let finished = false;
  let localEffects = false;
  const seatLabel = document.getElementById('online-seat');

  function leave() {
    disconnect();
    held.clear();
    finished = false;
    restart.textContent = '重新開始 ↻';
    seatLabel.textContent = '';
    lobby.close();
    returnToMenu();
  }

  function showPage(page, text = '', roomCode = '') {
    lobby.dataset.page = page;
    actions.hidden = page !== 'home';
    form.hidden = page !== 'join';
    number.hidden = !roomCode;
    number.querySelector('strong').textContent = roomCode;
    title.textContent = { home: mode === 'knockout' ? '雙人擊飛模式' : '雙人練習模式', join: '加入房間', host: '建立房間', joining: '加入房間' }[page];
    if (page === 'host') {
      const id = game.selectedCharacter;
      const background = characters[id].menuBackground;
      lobby.style.setProperty('--room-art', `url("${background || spritePaths[id].idle}")`);
      lobby.style.setProperty('--art-size', background ? 'cover' : 'auto 90%');
      if (roomCode) title.textContent = characters[id].name;
    }
    status.textContent = text;
    back.textContent = page === 'home' ? '返回主畫面' : page === 'host' && roomCode ? '離開房間' : '返回上一層';
    if (!lobby.open) lobby.showModal();
    if (page === 'join') { code.focus(); code.select(); }
    else if (page === 'home') actions.querySelector('button').focus();
    else back.focus();
  }

  function goBack() {
    if (lobby.dataset.page === 'home') return leave();
    disconnect();
    showPage('home');
  }

  function disconnect() {
    const previous = socket;
    socket = null;
    motion.reset();
    network.stop();
    localEffects = false;
    previous?.close();
    if (pendingImages) cancelBattleImages(pendingImages);
    pendingImages = null;
    game.onlineSide = null;
    if (game.state === 'menu') game.images = null;
  }

  function connect(type) {
    if (socket) return;
    const retryPage = type === 'join' ? 'join' : 'home';
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
    const endpoint = local ? 'ws://' + location.hostname + ':3001' : productionServer;
    if (!endpoint) return showPage(retryPage, '線上伺服器尚未設定，請先填入 Render 網址。');
    let current;
    try {
      current = new WebSocket(endpoint.replace(/^http/, 'ws'));
    } catch { return showPage(retryPage, '伺服器網址無效，請檢查連線設定。'); }
    socket = current;
    showPage(type === 'create' ? 'host' : 'joining', '正在連線，伺服器首次啟動可能需要一分鐘…');
    current.onopen = () => {
      if (socket === current) current.send(JSON.stringify({
        type, mode, videosEnabled: game.videosEnabled, localEffects: true, waitForImages: true, code: type === 'join' ? code.value.trim() : '', character: game.selectedCharacter
      }));
    };
    const trails = {};
    let preparing = false;
    current.onmessage = async event => {
      if (socket !== current) return;
      const data = JSON.parse(event.data);
      if (data.type === 'pong') {
        network.receive(data.id);
      } else if (data.type === 'error' || data.type === 'left') {
        leave();
        showPage(data.type === 'error' ? retryPage : 'home', data.message || '對手已離開，可以重新建立或加入房間。');
      } else if (data.type === 'seat') {
        game.onlineSide = data.side;
        network.start();
        if (type === 'create') showPage('host', '正在等待對手加入…', data.code);
      } else if (data.type === 'prepare' || data.type === 'frame') {
        if (game.state === 'menu') {
          if (data.mode !== mode || !Number.isInteger(data.mapIndex)) {
            leave();
            showPage('home', '伺服器與遊戲版本不一致，請更新後再試。');
            return;
          }
          // With older servers the first frame also serves as the match description.
          if (!game.images) {
            if (preparing) return;
            preparing = true;
            status.textContent = '正在載入對戰圖片…';
            try {
              pendingImages = new Map();
              const images = await loadBattleImages(data, pendingImages);
              if (socket !== current) return;
              game.images = images;
            } catch (error) {
              if (socket !== current) return;
              console.error('Failed to load battle images', error);
              leave();
              showPage('home', '對戰圖片載入失敗，請重新建立或加入房間。');
              return;
            }
            if (data.type === 'prepare') {
              status.textContent = '正在等待對手載入完成…';
              send({ type: 'imagesReady' });
              return;
            }
          }
          pendingImages = null;
          lobby.close();
          document.querySelector('#main-menu').classList.add('is-hidden');
          game.canvas.focus();
          const seat = game.onlineSide === 'player' ? 'P1（左側出生）' : 'P2（右側出生）';
          seatLabel.textContent = '你控制 ' + seat;
          restart.textContent = '離開房間';
        }
        for (const fighter of [data.player, data.cpu]) {
          if (fighter.comboHitAt !== null) fighter.comboHitAt += performance.now() - data.now;
        }
        let result = data.state;
        if (game.onlineSide === 'cpu' && ['win','lose'].includes(result)) {
          result = result === 'win' ? 'lose' : 'win';
        }
        // Reassert both movement and release on the first resumed server frame.
        if (game.state === 'cutscene' && result === 'playing') sendDirection();
        Object.assign(game, { mode: data.mode, mapIndex: data.mapIndex, kills: data.kills,
          stickImpacts: data.stickImpacts ?? [], ironImpact: data.ironImpact ?? null, koElapsed: data.koElapsed, player: data.player, cpu: data.cpu,
          restartVote: data.restartVote, pendingResult: data.pendingResult ?? null,
          state: result, cutscene: data.cutscene ?? null, openingRemaining: data.openingRemaining, clock: data.clock, itemSpawns: data.itemSpawns ?? {}, items: data.items ?? [], cutlets: data.cutlets ?? [], soundWaves: data.soundWaves ?? [], shake: data.shake });
        network.show(result === 'playing' && !game.pendingResult);
        motion.reconcile(game, data, network.rtt, performance.now());
        if (result === 'countdown' && game.particles.length) game.particles = [];
        localEffects = Array.isArray(data.effects);
        if (localEffects) receiveEffects(game, data.effects, trails);
        else game.particles = data.particles ?? [];
        finished = ['win', 'lose', 'draw'].includes(result);
      }
    };
    current.onclose = () => {
      if (socket !== current || finished) return;
      const page = lobby.open ? retryPage : 'home';
      leave();
      showPage(page, '與伺服器的連線已中斷，請確認伺服器已啟動後再試。');
    };
  }

  function send(data) {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(data));
  }
  function sendDirection() {
    const axis = Number(held.has('KeyD')) - Number(held.has('KeyA'));
    send({ type: 'move', axis, seq: motion.input(game, axis, performance.now()) });
  }
  function release() {
    held.clear();
    sendDirection();
  }
  document.querySelector('#create-room').onclick = () => connect('create');
  lobby.querySelector('#join-room').onclick = () => showPage('join');
  form.onsubmit = event => { event.preventDefault(); connect('join'); };
  back.onclick = goBack;
  lobby.oncancel = event => { event.preventDefault(); goBack(); };
  return {
    draw(render) { motion.draw(game, render, performance.now()); },
    openLobby(selectedMode) { mode = selectedMode; code.value = ''; showPage('home'); },
    get localEffects() { return localEffects; },
    get active() { return socket !== null; }, leave, release,
    pauseAction(type) { send({ type, videosEnabled: game.videosEnabled }); },
    key(code, down) {
      const direction = code === 'KeyA' || code === 'KeyD';
      if (game.state !== 'playing' && !(game.state === 'cutscene' && direction)) return;
      if (direction) {
        if (held.has(code) === down) return;
        if (down) held.add(code); else held.delete(code);
        sendDirection();
      } else if (down) {
        const action = { KeyW: 'jump', Space: 'jump', KeyK: 'kick', KeyU: 'special' }[code];
        if (action) send({ type: 'action', action });
      }
    }
  };
}
