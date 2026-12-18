import { effectsVolume } from './battle-audio.js';
import { createComic } from './comic.js';
import { characters, cutsceneTiming } from './characters.js';
import { drawBurst } from './burst.js';
import { finishCutscene } from './combat.js';

const stage = document.querySelector('.game-stage');
const layer = document.createElement('div');
layer.className = 'special-layer';
layer.hidden = true;
const panel = document.createElement('div');
panel.className = 'special-panel';
const title = document.createElement('div');
title.className = 'special-title';
const burst = document.createElement('canvas');
burst.width = 1920;
burst.height = 1080;
burst.className = 'special-burst';
burst.hidden = true;
layer.append(burst, panel, title);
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
  const sound = config.sound ? new Audio(config.sound) : null;
  if (sound) {
    sound.preload = 'auto';
    // Follow actual playback, including resumes after buffering.
    video.onplaying = () => {
      if (video.paused || active?.video !== video || active.exiting) return;
      sound.currentTime = video.currentTime;
      sound.play().catch(() => {}); // Audio restrictions must not block the match.
    };
    video.onwaiting = video.onpause = () => sound.pause();
  }
  clips.set(id, { video, sound });
}

function stop() {
  const { video, sound, animations, timer } = active;
  active = null;
  clearTimeout(timer);
  for (const animation of animations) animation.cancel();
  video.onended = video.onerror = null;
  video.pause();
  sound?.pause();
  burst.hidden = video.hidden = layer.hidden = true;
}

function start(game, online, focus) {
  const scene = game.cutscene;
  const id = game[scene.side].characterId;
  preload(id);
  const { video, sound } = clips.get(id);
  const config = characters[id].specialVideo;
  const timing = config.timing ?? cutsceneTiming;
  const session = { video, sound, animations: [], timing };
  layer.dataset.style = config.style ?? 'slash';
  if (config.style === 'burst') {
    session.focus = focus(game[scene.side]);
    session.started = performance.now();
    burst.hidden = false;
  }
  if (config.style === 'comic') {
    session.comic = createComic(burst, game.canvas, video, config.title, timing);
    session.started = performance.now();
    burst.hidden = false;
  }
  active = session;
  const closed = 'skewY(calc(0deg - var(--cut-angle))) scaleY(0)';
  const open = 'skewY(calc(0deg - var(--cut-angle))) scaleY(1)';
  function animate(target, frames, duration, delay = 0, fill = 'both') {
    const animation = target.animate(frames, { duration, delay, fill, easing: 'ease-out' });
    session.animations.push(animation);
  }

  function exit() {
    if (active !== session || session.exiting) return;
    session.exiting = true;
    clearTimeout(session.timer);
    video.pause();
    sound?.pause();
    session.exitAt = performance.now();
    if (!session.comic) animate(title, [{ opacity: 1 }, { opacity: 0 }], 80);
    if (session.comic) {
      session.comic.freeze();
    } else if (session.focus) {
      animate(panel, [{ opacity: 1 }, { opacity: 0 }], 85);
    } else {
      animate(panel, [
        { transform: open },
        { transform: 'translate(0.8%, -1%) skewY(calc(0deg - var(--cut-angle))) scaleY(1.04)', offset: .22 },
        { transform: 'translate(-0.5%, 1%) skewY(calc(0deg - var(--cut-angle))) scaleY(.96)', offset: .43 },
        { transform: closed }
      ], timing.exit - 100);
      animate(layer, [
        { backgroundColor: 'rgba(0,0,0,.65)' },
        { backgroundColor: '#fff5cd', offset: .2 },
        { backgroundColor: 'transparent' }
      ], 100, timing.exit - 100, 'forwards');
    }
    // Online matches resume when the server sends the next gameplay frame.
    if (!online) session.timer = setTimeout(() => {
      if (active !== session || game.cutscene !== scene) return;
      stop();
      finishCutscene(game);
    }, timing.exit);
  }

  if (video.error) video.load();
  video.currentTime = 0;
  video.volume = effectsVolume;
  if (sound) sound.volume = effectsVolume;
  video.muted = effectsVolume === 0;
  video.hidden = layer.hidden = false;
  panel.dataset.framing = config.framing ?? 'default';
  title.textContent = config.title;
  if (session.focus) {
    animate(panel, [{ opacity: 0 }, { opacity: 1 }], 70, timing.enter - 70);
  } else if (!session.comic) {
    animate(layer, [{ backgroundColor: '#fff1bbbc' }, { backgroundColor: 'rgba(0,0,0,.65)' }], 80);
    animate(panel, [
      { transform: 'skewY(calc(0deg - var(--cut-angle))) translateX(-50%) scale(0,.012)' },
      { transform: 'skewY(calc(0deg - var(--cut-angle))) translateX(0) scale(1,.012)', offset: .65 },
      { transform: open }
    ], timing.enter - 80, 80);
  }
  if (!session.comic) animate(title, [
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

export function syncCutscene(game, online, focus) {
  if (game.videosEnabled === false) {
    if (active) stop();
    return game.state === 'cutscene';
  }
  if (game.state === 'cutscene') {
    if (!active) start(game, online, focus);
    if (active.comic) {
      const now = performance.now();
      active.comic.draw(now - active.started, active.exiting ? now - active.exitAt : null);
    } else if (active.focus) {
      const { started, exitAt, timing } = active;
      const elapsed = performance.now() - (exitAt ?? started);
      const duration = active.exiting ? timing.exit : timing.enter;
      if (active.exiting || elapsed <= duration) {
        drawBurst(burst, game.canvas, active.focus, Math.min(1, elapsed / duration), active.exiting);
      }
    }
    return true;
  }
  if (active) stop();
  if (game.state === 'countdown' || game.state === 'playing') {
    preload(game.player.characterId);
    preload(game.cpu.characterId);
  }
  return false;
}
