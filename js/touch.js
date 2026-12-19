import { game } from './state.js';

const coarse = matchMedia('(pointer: coarse)');
const portrait = matchMedia('(orientation: portrait)');
export const touchLayout = () => coarse.matches || navigator.maxTouchPoints > 0;

export function renderDensity(dpr) {
  return touchLayout() ? Math.min(dpr, 1.5) : dpr;
}

export function setupTouch(press, release, clear, online, togglePause) {
  const pad = document.querySelector('#touch-pad');
  const rotate = document.querySelector('#rotate-device');
  const footer = document.querySelector('.footer');
  const directions = pad.querySelector('.directions');
  const pointers = new Map();
  const buttons = new Map([...pad.querySelectorAll('[data-key]')].map(b => [b.dataset.key, b]));

  function change(id, key) {
    const old = pointers.get(id);
    if (old === key) return;
    pointers.delete(id);
    if (old && ![...pointers.values()].includes(old)) {
      buttons.get(old).classList.remove('held');
      release(old);
    }
    if (key) {
      if (![...pointers.values()].includes(key)) {
        buttons.get(key).classList.add('held');
        press(key);
      }
      pointers.set(id, key);
    }
  }
  function resetPad() {
    for (const id of pointers.keys()) change(id, null);
  }

  pad.addEventListener('pointerdown', e => {
    const button = e.target.closest('[data-key]');
    if (!button || e.button !== 0) return;
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    change(e.pointerId, button.dataset.key);
  });
  pad.addEventListener('pointermove', e => {
    const key = pointers.get(e.pointerId);
    if (key !== 'KeyA' && key !== 'KeyD') return;
    const box = directions.getBoundingClientRect();
    change(e.pointerId, e.clientX < box.left + box.width / 2 ? 'KeyA' : 'KeyD');
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    pad.addEventListener(event, e => change(e.pointerId, null));
  }
  pad.addEventListener('contextmenu', e => e.preventDefault());

  function interrupt() {
    resetPad();
    clear();
  }
  window.addEventListener('blur', interrupt);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) interrupt();
  });
  function layout() {
    const enabled = touchLayout();
    game.touchLayout = enabled;
    document.body.classList.toggle('touch', enabled);
    if (enabled && portrait.matches) {
      interrupt();
      if (!online.active && game.state === 'playing') togglePause();
      if (!rotate.open) rotate.showModal();
    } else if (rotate.open) rotate.close();
    if (!enabled) resetPad();
  }
  coarse.addEventListener('change', layout);
  portrait.addEventListener('change', layout);
  layout();

  // The software keyboard can shrink only the visual viewport.
  const viewport = window.visualViewport;
  const lobby = document.querySelector('#lobby');
  function fitLobby() {
    lobby.style.setProperty('--visible-height', viewport.height + 'px');
    lobby.style.setProperty('--visible-top', viewport.offsetTop + 'px');
  }
  if (viewport) {
    viewport.addEventListener('resize', fitLobby);
    viewport.addEventListener('scroll', fitLobby);
    fitLobby();
  }

  return () => {
    const showSeat = game.touchLayout && online.active && ['paused', 'countdown'].includes(game.state);
    footer.classList.toggle('show-seat', showSeat);
    const visible = game.touchLayout && !game.pendingResult &&
      (game.state === 'playing' || game.state === 'cutscene');
    if (pad.hidden === visible) {
      pad.hidden = !visible;
      if (!visible) resetPad();
    }
    pad.classList.toggle('playback', game.state === 'cutscene');
  };
}

export function setupSwipe(surface, shift) {
  let swipe;
  surface.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || !e.isPrimary) return;
    surface.setPointerCapture(e.pointerId);
    swipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  surface.addEventListener('pointerup', e => {
    if (swipe?.id !== e.pointerId) return;
    const dx = e.clientX - swipe.x;
    const dy = e.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) >= 35 && Math.abs(dx) > Math.abs(dy)) shift(dx < 0 ? 1 : -1);
  });
  for (const event of ['pointercancel', 'lostpointercapture']) {
    surface.addEventListener(event, e => {
      if (swipe?.id === e.pointerId) swipe = null;
    });
  }
}
