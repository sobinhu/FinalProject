import { syncBattleAudio } from './battle-audio.js';
import { syncCutscene } from './cutscene.js';
import { updateCutlets } from './combat.js';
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
  const density = window.devicePixelRatio || 1;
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
    Object.assign(game, match, { images, last: now, fightAt: now + match.openingRemaining * 1000 });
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

function showModePage(choosing) {
  mainModes.hidden = choosing;
  battleModes.hidden = !choosing;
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

async function switchModePage(choosing, clicked) {
  if (modeOptions.inert || choosing === mainModes.hidden) return;
  modeOptions.inert = true;
  const outgoing = choosing ? mainModes : battleModes;
  const incoming = choosing ? battleModes : mainModes;
  try {
    const leaving = await flyButtons(outgoing, true, clicked);
    showModePage(choosing);
    leaving.forEach(animation => animation.cancel());
    const arriving = await flyButtons(incoming, false);
    arriving.forEach(animation => animation.cancel());
  } finally {
    modeOptions.inert = false;
    if (document.activeElement === document.body) {
      (choosing ? document.getElementById('start-knockout') : (multiplayer ? openOnline : openSolo)).focus({ preventScroll: true });
    }
  }
}

const openOnline = document.getElementById('start-online');
let multiplayer = false;
for (const button of [openSolo, openOnline]) {
  button.addEventListener('click', () => {
    multiplayer = button === openOnline;
    preparePicker();
    switchModePage(true, button);
  });
}
document.getElementById('back-to-modes').addEventListener('click', event => switchModePage(false, event.currentTarget));

function returnToMenu(){
  showModePage(false);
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
    if (online.localEffects && game.state === 'playing' && !(game.ironImpact?.age < 0)) advanceParticles(game, dt);
  } else updateMatch(game, dt, (p, c, step) => {
    moveFighter(p, Number(game.keys.has('KeyD')) - Number(game.keys.has('KeyA')));
    updateEnemyAI(game, step);
  });
  const finished = ['win', 'lose', 'draw'].includes(game.state);
  resultsStartedAt = finished ? (resultsStartedAt ?? t) : null;
  const resultsProgress = finished ? Math.min(1, (t - resultsStartedAt) / resultsSlideMs) : 0;
  syncBattleAudio(game);
  targetControl.hidden = online.active || !game.cpu;
  // Freeze the canvas during playback, but keep scheduling frames for resume and reset.
  if (!syncCutscene(game, online.active, cutsceneFocus)) {
    syncCanvasResolution();
    draw(dt, resultsProgress);
  }
  returnButton.classList.toggle('result-button', finished);
  returnButton.hidden = resultsProgress < 1 && game.state !== 'paused';
  requestAnimationFrame(loop);
}
const returnButton=document.createElement('button');
returnButton.id='return-to-menu';returnButton.type='button';returnButton.textContent='回到主畫面';returnButton.hidden=true;
Object.assign(returnButton.style,{position:'absolute',zIndex:'2',transform:'translateX(-50%)',border:'1px solid #ffe099',borderRadius:'9px',background:'#f0b64c',color:'#152035',fontWeight:'900',cursor:'pointer',boxShadow:'0 8px 22px #0008'});
game.canvas.after(returnButton);
const targetControl = document.getElementById('target-control');
const targetToggle = document.getElementById('target-toggle');
targetToggle.addEventListener('change', () => {
  game.showEnemyGoal = targetToggle.checked;
});
const online = setupOnline(returnToMenu);
setupInput(()=>{ if(game.state!=='menu')reset(); }, online);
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
for(const mode of ['knockout','practice']){
  document.getElementById('start-'+mode).addEventListener('click',async () => {
    const openPicker = await preparePicker();
    if (battleModes.hidden) return;
    if (document.getElementById('fighter-picker').open) return;
    if (openPicker) openPicker(mode, multiplayer ? null : preloadSoloMatch(mode));
    else {
      loadingStatus.textContent = '選角介面載入失敗，請重新整理網頁。';
      loading.showModal();
      showModePage(false);
    }
  });
}
returnButton.addEventListener('click',()=> online.active ? online.leave() : returnToMenu());

// Only one main-menu panel can be open at a time.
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
for (const toggle of tools.querySelectorAll('button[aria-controls]')) {
  const panel = document.getElementById(toggle.getAttribute('aria-controls'));
  toggle.addEventListener('click', () => {
    const opening = panel.hidden;
    closeTool();
    if (!opening) return;
    activeTool = { toggle, panel };
    toggle.setAttribute('aria-expanded', 'true');
    panel.hidden = false;
    panel.scrollTop = 0;
  });
  panel.querySelector('button').addEventListener('click', () => closeTool(true));
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeTool(true);
});
for (const event of ['click', 'focusin']) {
  document.addEventListener(event, e => {
    if (!tools.contains(e.target)) closeTool();
  });
}
requestAnimationFrame(loop);
