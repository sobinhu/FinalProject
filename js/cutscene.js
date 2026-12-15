import { characters, cutsceneTiming as timing } from './characters.js';
import { finishCutscene } from './combat.js';

const stage = document.querySelector('.game-stage');
const layer = document.createElement('div');
layer.className = 'special-layer';
layer.hidden = true;
const panel = document.createElement('div');
panel.className = 'special-panel';
const title = document.createElement('div');
title.className = 'special-title';
layer.append(panel, title);
stage.append(layer);
const clips = new Map();
let active = null;

function preload(id) {
  const config = characters[id]?.specialVideo;
  if (!config || clips.has(id)) return;
  const video = document.createElement('video');
  video.className = config.square ? 'special-video special-square' : 'special-video';
  video.playsInline = true;
  video.preload = 'auto';
  video.hidden = true;
  video.src = config.src;
  panel.append(video);
  clips.set(id, video);
}

function stop() {
  const { video, animations, timer } = active;
  active = null;
  clearTimeout(timer);
  for (const animation of animations) animation.cancel();
  video.onended = video.onerror = null;
  video.pause();
  video.hidden = layer.hidden = true;
}

function start(game, online) {
  const scene = game.cutscene;
  const id = game[scene.side].characterId;
  preload(id);
  const video = clips.get(id);
  const session = { video, animations: [] };
  active = session;
  const closed = 'skewY(-5deg) scaleY(0)';
  const open = 'skewY(-5deg) scaleY(1)';
  function animate(target, frames, duration, delay = 0, fill = 'both') {
    const animation = target.animate(frames, { duration, delay, fill, easing: 'ease-out' });
    session.animations.push(animation);
  }

  function exit() {
    if (active !== session || session.exiting) return;
    session.exiting = true;
    clearTimeout(session.timer);
    video.pause();
    animate(title, [{ opacity: 1 }, { opacity: 0 }], 80);
    animate(panel, [
      { transform: open },
      { transform: 'translate(0.8%, -1%) skewY(-5deg) scaleY(1.04)', offset: .22 },
      { transform: 'translate(-0.5%, 1%) skewY(-5deg) scaleY(.96)', offset: .43 },
      { transform: closed }
    ], timing.exit - 100);
    animate(layer, [
      { backgroundColor: 'rgba(0,0,0,.65)' },
      { backgroundColor: '#fff5cd', offset: .2 },
      { backgroundColor: 'transparent' }
    ], 100, timing.exit - 100, 'forwards');
    // Online matches resume when the server sends the next gameplay frame.
    if (!online) session.timer = setTimeout(() => {
      if (active !== session || game.cutscene !== scene) return;
      stop();
      finishCutscene(game);
    }, timing.exit);
  }

  if (video.error) video.load();
  video.currentTime = 0;
  video.muted = false;
  video.hidden = layer.hidden = false;
  const config = characters[id].specialVideo;
  panel.dataset.framing = config.framing ?? 'default';
  title.textContent = config.title;
  animate(layer, [{ backgroundColor: '#fff1bbbc' }, { backgroundColor: 'rgba(0,0,0,.65)' }], 80);
  animate(panel, [
    { transform: 'skewY(-5deg) translateX(-50%) scale(0,.012)' },
    { transform: 'skewY(-5deg) translateX(0) scale(1,.012)', offset: .65 },
    { transform: open }
  ], timing.enter - 80, 80);
  animate(title, [
    { opacity: 0, transform: 'translateX(55%) rotate(-8deg) scale(1.5)' },
    { opacity: 1, transform: 'rotate(-8deg) scale(.94)', offset: .75 },
    { opacity: 1, transform: 'rotate(-8deg)' }
  ], 200, timing.enter);
  session.timer = setTimeout(() => {
    if (active !== session) return;
    if (!online) video.onended = video.onerror = exit;
    session.timer = setTimeout(exit, scene.duration * 1000 + (online ? 0 : 1500));
    video.play().catch(error => {
      if (active !== session || session.exiting) return;
      if (error.name !== 'NotAllowedError') return exit();
      video.muted = true;
      video.play().catch(exit);
    });
  }, timing.enter);
}

export function syncCutscene(game, online) {
  if (game.state === 'cutscene') {
    if (!active) start(game, online);
    return true;
  }
  if (active) stop();
  if (game.state === 'countdown' || game.state === 'playing') {
    preload(game.player.characterId);
    preload(game.cpu.characterId);
  }
  return false;
}
