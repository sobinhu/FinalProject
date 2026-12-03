import { game } from './state.js';
import { productionServer } from './online-config.js';

export function setupOnline(returnToMenu) {
  const lobby = document.querySelector('#lobby');
  const form = document.querySelector('#room-form');
  const status = document.querySelector('#room-status');
  const restart = document.querySelector('#restart');
  const held = new Set();
  let socket = null;
  let finished = false;
  const footer = document.querySelector('.footer > div');
  let offlineControls;

  function leave() {
    const previous = socket;
    socket = null;
    previous?.close();
    held.clear();
    finished = false;
    game.onlineSide = null;
    restart.textContent = '重新開始 ↻';
    if (offlineControls !== undefined) footer.innerHTML = offlineControls;
    lobby.close();
    returnToMenu();
  }

  function message(text) {
    status.textContent = text;
    form.hidden = false;
    if (!lobby.open) lobby.showModal();
  }

  function connect(type) {
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
    const endpoint = local ? 'ws://' + location.hostname + ':3001' : productionServer;
    if (!endpoint) return message('線上伺服器尚未設定，請先填入 Render 網址。');
    let current;
    try {
      current = new WebSocket(endpoint.replace(/^http/, 'ws'));
    } catch { return message('伺服器網址無效，請檢查連線設定。'); }
    socket = current;
    form.hidden = true;
    status.textContent = '正在連線，伺服器首次啟動可能需要一分鐘…';
    current.onopen = () => {
      if (socket === current) current.send(JSON.stringify({
        type, code: document.querySelector('#room-code').value.trim(), character: game.selectedCharacter
      }));
    };
    current.onmessage = event => {
      if (socket !== current) return;
      const data = JSON.parse(event.data);
      if (data.type === 'error' || data.type === 'left') {
        leave();
        message(data.message || '對手已離開，可以重新建立或加入房間。');
      } else if (data.type === 'seat') {
        game.onlineSide = data.side;
        status.textContent = '房號 ' + data.code + '，等待對手加入…';
      } else if (data.type === 'frame') {
        if (game.state === 'menu') {
          lobby.close();
          document.querySelector('#main-menu').classList.add('is-hidden');
          game.canvas.focus();
          offlineControls = footer.innerHTML;
          const seat = game.onlineSide === 'player' ? 'P1（左側出生）' : 'P2（右側出生）';
          footer.textContent = '你控制 ' + seat + '　｜　A / D 移動　W 跳躍　K 普攻　U 大招';
          restart.textContent = '離開房間';
        }
        for (const fighter of [data.player, data.cpu]) {
          if (fighter.comboHitAt !== null) fighter.comboHitAt += performance.now() - data.now;
        }
        let result = data.state;
        if (game.onlineSide === 'cpu' && ['win','lose'].includes(result)) {
          result = result === 'win' ? 'lose' : 'win';
        }
        Object.assign(game, { mode: 'practice', player: data.player, cpu: data.cpu,
          state: result, openingRemaining: data.openingRemaining, clock: data.clock, itemSpawns: data.itemSpawns ?? {}, items: data.items ?? [], cutlets: data.cutlets ?? [], particles: data.particles, shake: data.shake });
        finished = ['win', 'lose', 'draw'].includes(result);
      }
    };
    current.onclose = () => {
      if (socket !== current || finished) return;
      leave();
      message('與伺服器的連線已中斷，請確認伺服器已啟動後再試。');
    };
  }

  function send(data) {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(data));
  }
  function release() {
    held.clear();
    send({ type: 'move', axis: 0 });
  }
  document.querySelector('#start-online').onclick = () => message('建立房間，或輸入朋友的六位數房號。');
  document.querySelector('#create-room').onclick = () => connect('create');
  form.onsubmit = event => { event.preventDefault(); connect('join'); };
  document.querySelector('#close-lobby').onclick = leave;
  lobby.oncancel = event => { event.preventDefault(); leave(); };
  return {
    get active() { return socket !== null; }, leave, release,
    key(code, down) {
      if (game.state !== 'playing') return;
      if (code === 'KeyA' || code === 'KeyD') {
        if (down) held.add(code); else held.delete(code);
        send({ type: 'move', axis: Number(held.has('KeyD')) - Number(held.has('KeyA')) });
      } else if (down) {
        const action = { KeyW: 'jump', KeyK: 'kick', KeyU: 'special' }[code];
        if (action) send({ type: 'action', action });
      }
    }
  };
}
