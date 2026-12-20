import { createAnalysis, observe } from './ai-behavior.js';
import { renderAnalysis } from './ai-overlay.js';
import { touchLayout, renderDensity } from './touch.js';
import { syncBattleAudio } from './battle-audio.js';
import { syncCutscene } from './cutscene.js';
import { isHitStopped, updateCutlets } from './combat.js';
import { advanceParticles } from './hit-effects.js';
import { releaseIntroArt } from './versus.js';
import { loadBattleImages, preloadSoloMatch, cancelBattleImages } from './battle-images.js';
import { game } from './state.js';
import { createMatch, moveFighter, updateMatch } from './match.js';
import { setupOnline } from './online.js';
import { updateEnemyAI } from './enemy.js';
import { draw, cutsceneFocus } from './animation.js';
import { setupInput } from './input.js';

let displaySize = game.canvas.getBoundingClientRect();
new ResizeObserver(([entry]) => {
  displaySize = entry.contentRect;
}).observe(game.canvas);

function syncCanvasResolution() {
  const { canvas, ctx, W, H } = game;
  const density = renderDensity(window.devicePixelRatio || 1);
  const width = Math.round(displaySize.width * density);
  const height = Math.round(displaySize.height * density);
  if (!width || !height || (canvas.width === width && canvas.height === height)) return;

  canvas.width = width;
  canvas.height = height;
  ctx.setTransform(width / W, 0, 0, height / H, 0, 0);
}

const loading = document.getElementById('battle-loading');
const loadingStatus = document.getElementById('loading-status');
let pendingImages = null;
loading.addEventListener('close', () => {
  if (!loading.open && game.state === 'loading') {
    if (pendingImages) cancelBattleImages(pendingImages);
    pendingImages = null;
    returnToMenu();
  }
});

export async function reset(plan) {
  if (game.state === 'loading' || !game.selectedCharacter) return;
  const match = createMatch(game.mode, game.selectedCharacter, plan?.opponent, plan?.mapIndex);
  const pending = plan?.images ?? new Map();
  pendingImages = pending;
  game.state = 'loading';
  game.keys.clear();
  game.cutscene = null;
  loadingStatus.textContent = '正在載入對戰圖片…';
  loading.showModal();
  try {
    const images = await loadBattleImages(match, pending);
    if (!loading.open || pendingImages !== pending) return;
    pendingImages = null;
    const now = performance.now();
    Object.assign(game, match, { ai: createAnalysis(difficulty), images, last: now, fightAt: now + match.openingRemaining * 1000 });
    loading.close();
    document.getElementById('main-menu').classList.add('is-hidden');
    game.canvas.focus();
  } catch (error) {
    if (pendingImages !== pending) return;
    console.error('Failed to load battle images', error);
    loadingStatus.textContent = '對戰圖片載入失敗，請返回主畫面重試。';
  }
}

const mainModes = document.getElementById('main-modes');
const battleModes = document.getElementById('solo-modes');
const openSolo = document.getElementById('open-solo');
const modeOptions = document.querySelector('.mode-options');

const aiLevels = document.getElementById('ai-levels');
let difficulty = 'normal';
let selectedMode;

function showModePage(page) {
  for (const group of [mainModes, battleModes, aiLevels]) group.hidden = group !== page;
}

function flyButtons(page, outgoing, clicked) {
  const buttons = [...page.querySelectorAll('button')];
  const frames = [{ translate: '0px' }, { translate: `${page.offsetWidth * 1.3}px` }];
  if (!outgoing) frames.reverse();
  const animations = buttons.map((button, index) => {
    // The pressed button leaves last, including the smaller back button.
    const delay = outgoing && button === clicked ? 160 : index * 65;
    return button.animate(frames, {
      duration: outgoing ? 320 : 380, delay, fill: 'both',
      easing: outgoing ? 'ease-in' : 'ease-out'
    });
  });
  return Promise.all(animations.map(animation => animation.finished));
}

async function switchModePage(incoming, clicked) {
  const outgoing = clicked.closest('.mode-page');
  if (modeOptions.inert || outgoing.hidden) return;
  modeOptions.inert = true;
  try {
    const leaving = await flyButtons(outgoing, true, clicked);
    showModePage(incoming);
    leaving.forEach(animation => animation.cancel());
    const arriving = await flyButtons(incoming, false);
    arriving.forEach(animation => animation.cancel());
  } finally {
    modeOptions.inert = false;
    if (document.activeElement === document.body) {
      (incoming === mainModes ? (multiplayer ? openOnline : openSolo) : incoming.querySelector('button')).focus({ preventScroll: true });
    }
  }
}

const openOnline = document.getElementById('start-online');
let multiplayer = false;
for (const button of [openSolo, openOnline]) {
  button.addEventListener('click', () => {
    multiplayer = button === openOnline;
    preparePicker();
    switchModePage(battleModes, button);
  });
}
document.getElementById('back-to-modes').addEventListener('click', event => switchModePage(mainModes, event.currentTarget));

function returnToMenu(){
  showModePage(mainModes);
  game.ai = null;
  game.keys.clear();
  game.cutscene=null;
  releaseIntroArt();
  game.images = null;
  game.player=null;game.cpu=null;game.particles=[];game.state='menu';
  returnButton.hidden=true;
  document.getElementById('main-menu').classList.remove('is-hidden');
}

let resultsStartedAt = null;
const resultsSlideMs = 420;

export function loop(t){
  const dt=Math.max(0,Math.min((t-game.last)/1000,.04));
  game.last=t;
  if (['win', 'lose', 'draw'].includes(game.state)) {
    updateCutlets(game, dt);
    advanceParticles(game, dt);
    game.shake = Math.max(0, game.shake - 30 * dt);
  } else if (online.active) {
    if (online.localEffects && game.state === 'playing' && !isHitStopped(game)) advanceParticles(game, dt);
  } else updateMatch(game, dt, (p, c, step) => {
    moveFighter(p, Number(game.keys.has('KeyD')) - Number(game.keys.has('KeyA')));
    observe(game, step);
    updateEnemyAI(game, step);
  });
  const finished = ['win', 'lose', 'draw'].includes(game.state);
  resultsStartedAt = finished ? (resultsStartedAt ?? t) : null;
  const resultsProgress = finished ? Math.min(1, (t - resultsStartedAt) / resultsSlideMs) : 0;
  syncBattleAudio(game);
  renderAnalysis(game, online.active);
  targetControl.hidden = online.active || !game.cpu;
  // Freeze the canvas during playback, but keep scheduling frames for resume and reset.
  if (!syncCutscene(game, online.active, cutsceneFocus) && game.state !== 'paused') {
    syncCanvasResolution();
    if (online.active) online.draw(() => draw(dt, resultsProgress));
    else draw(dt, resultsProgress);
  }
  returnButton.classList.toggle('result-button', finished);
  returnButton.hidden = resultsProgress < 1;
  syncPauseMenu();
  syncTouch();
  requestAnimationFrame(loop);
}
const returnButton=document.createElement('button');
returnButton.id='return-to-menu';returnButton.type='button';returnButton.textContent='回到主畫面';returnButton.hidden=true;
Object.assign(returnButton.style,{position:'absolute',zIndex:'2',border:'1px solid #ffe099',borderRadius:'9px',background:'#f0b64c',color:'#152035',fontWeight:'900',cursor:'pointer',boxShadow:'0 8px 22px #0008'});
game.canvas.after(returnButton);
const targetControl = document.getElementById('target-control');
const targetToggle = document.getElementById('target-toggle');
targetToggle.addEventListener('change', () => {
  game.showEnemyGoal = targetToggle.checked;
});
const online = setupOnline(returnToMenu);
const syncTouch = setupInput(() => {
  if (game.state === 'paused') restartPausedMatch();
  else if (game.state !== 'menu') reset();
}, online, togglePause);
let picker;
function preparePicker() {
  return picker ??= import('./picker.js')
    .then(({ setupPicker }) => setupPicker(onSelected))
    .catch(error => {
      picker = null;
      console.error('Failed to prepare picker', error);
      return null;
    });
}
// Wait for the CSS background and a paint before competing for bandwidth.
window.addEventListener('load', () => {
  requestAnimationFrame(() => requestAnimationFrame(preparePicker));
}, { once: true });

function onSelected(mode, plan) {
  if (!plan) return online.openLobby(mode);
  game.mode = mode;
  reset(plan);
}
async function selectFighter(mode, page) {
  const openPicker = await preparePicker();
  if (page.hidden || modeOptions.inert || document.getElementById('fighter-picker').open) return;
  if (openPicker) openPicker(mode, multiplayer ? null : preloadSoloMatch(mode));
  else {
    loadingStatus.textContent = '選角介面載入失敗，請重新整理網頁。';
    loading.showModal();
    showModePage(mainModes);
  }
}
for (const mode of ['knockout', 'practice']) {
  document.getElementById('start-' + mode).addEventListener('click', event => {
    if (multiplayer) return selectFighter(mode, battleModes);
    selectedMode = mode;
    switchModePage(aiLevels, event.currentTarget);
  });
}
document.getElementById('back-to-battle').onclick = event => switchModePage(battleModes, event.currentTarget);
for (const button of aiLevels.querySelectorAll('[data-level]')) {
  button.onclick = () => {
    difficulty = button.dataset.level;
    selectFighter(selectedMode, aiLevels);
  };
}
function leaveBattle() {
  if (online.active) online.leave();
  else returnToMenu();
}
returnButton.addEventListener('click', leaveBattle);

const pauseMenu = document.getElementById('pause-menu');
const pauseButton = document.getElementById('pause-toggle');
const resume = document.getElementById('resume');
const videoToggle = document.getElementById('video-toggle');
const videoWait = document.getElementById('video-wait');
const note = document.getElementById('pause-note');
const footer = document.querySelector('.footer');
const menu = document.getElementById('main-menu');
game.videosEnabled = true;
try { game.videosEnabled = localStorage.getItem('quanshang.videos') !== 'off'; } catch {}

function displayVideoSetting() {
  videoToggle.setAttribute('aria-pressed', String(game.videosEnabled));
  videoToggle.querySelector('strong').textContent = game.videosEnabled ? '開' : '關';
}
displayVideoSetting();
videoToggle.onclick = () => {
  game.videosEnabled = !game.videosEnabled;
  displayVideoSetting();
  try { localStorage.setItem('quanshang.videos', game.videosEnabled ? 'on' : 'off'); } catch {}
  if (online.active) online.pauseAction('videos');
};

function togglePause() {
  const paused = game.state === 'paused';
  if (!paused && (game.state !== 'playing' || game.pendingResult)) return;
  game.keys.clear();
  if (online.active) online.pauseAction(paused ? 'resume' : 'pause');
  else game.state = paused ? 'playing' : 'paused';
}
pauseButton.onclick = resume.onclick = togglePause;
document.getElementById('pause-home').onclick = leaveBattle;
document.getElementById('pause-restart').onclick = restartPausedMatch;
function restartPausedMatch() {
  if (online.active) online.pauseAction('restart');
  else reset({ opponent: game.cpu.characterId, mapIndex: game.mapIndex });
}

function syncPauseMenu() {
  const paused = game.state === 'paused';
  pauseButton.hidden = game.state !== 'playing' || !!game.pendingResult;
  videoWait.hidden = game.state !== 'cutscene' || game.videosEnabled;
  if (paused && online.active) {
    const message = !game.restartVote ? '重新開始需雙方同意' :
      game.restartVote === game.onlineSide ? '等待對手同意重新開始' : '對手想重新開始，按「重新開始」同意';
    if (note.textContent !== message) note.textContent = message;
  }
  const menuOpen = !pauseMenu.hidden;
  if (menuOpen === paused) return;
  closeTool();
  pauseMenu.hidden = !paused;
  footer.inert = paused;
  (paused ? pauseMenu : menu).append(tools);
  if (paused) {
    if (touchLayout()) note.before(targetControl);
    if (online.active) online.release();
    else note.textContent = '';
    resume.focus();
  } else {
    if (targetControl.parentNode !== footer) footer.insertBefore(targetControl, document.getElementById('restart'));
    if (game.state === 'playing') game.canvas.focus();
  }
}

// Reuse the same keyboard and volume panels in both menus.
const tools = document.querySelector('.menu-tools');
let activeTool = null;
function closeTool(restoreFocus = false) {
  if (!activeTool) return;
  const { toggle, panel } = activeTool;
  activeTool = null;
  panel.hidden = true;
  toggle.setAttribute('aria-expanded', 'false');
  if (restoreFocus) toggle.focus();
}
for (const toggle of document.querySelectorAll('.menu-tools button[aria-controls], .pause-grid button[aria-controls]')) {
  const panel = document.getElementById(toggle.getAttribute('aria-controls'));
  toggle.addEventListener('click', () => {
    const opening = panel.hidden;
    closeTool();
    if (!opening) return;
    activeTool = { toggle, panel };
    toggle.setAttribute('aria-expanded', 'true');
    panel.hidden = false;
    panel.scrollTop = 0;
    panel.querySelector('button').focus();
  });
  panel.querySelector('button').onclick = () => closeTool(true);
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeTool(true);
});
for (const event of ['click', 'focusin']) {
  document.addEventListener(event, e => {
    if (e.target === tools || (!tools.contains(e.target) && !activeTool?.toggle.contains(e.target))) closeTool();
  });
}
requestAnimationFrame(loop);
