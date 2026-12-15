import { syncCutscene } from './cutscene.js';
import { updateCutlets } from './combat.js';
import { advanceParticles } from './hit-effects.js';
import { setupPicker, setupBackgroundPicker, setupKnockoutPicker } from './picker.js';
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

export function reset(){
  Object.assign(game, createMatch(game.mode, game.selectedCharacter));
  game.keys.clear();
  returnButton.hidden=true;
  game.last=performance.now();game.canvas.focus();
}

const selectionHint = document.getElementById('selection-hint');
let hintTimer;
function clearSelectionHint() {
  clearTimeout(hintTimer);
  selectionHint.textContent = '';
}
document.getElementById('open-picker').addEventListener('click', clearSelectionHint);

const mainModes = document.getElementById('main-modes');
const soloModes = document.getElementById('solo-modes');
const openSolo = document.getElementById('open-solo');
const modeOptions = document.querySelector('.mode-options');

function showModePage(solo) {
  mainModes.hidden = solo;
  soloModes.hidden = !solo;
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

async function switchModePage(solo, clicked) {
  if (modeOptions.inert || solo === mainModes.hidden) return;
  clearSelectionHint();
  modeOptions.inert = true;
  const outgoing = solo ? mainModes : soloModes;
  const incoming = solo ? soloModes : mainModes;
  try {
    const leaving = await flyButtons(outgoing, true, clicked);
    showModePage(solo);
    leaving.forEach(animation => animation.cancel());
    const arriving = await flyButtons(incoming, false);
    arriving.forEach(animation => animation.cancel());
  } finally {
    modeOptions.inert = false;
    if (document.activeElement === document.body) {
      (solo ? document.getElementById('start-knockout') : openSolo).focus({ preventScroll: true });
    }
  }
}

openSolo.addEventListener('click', event => switchModePage(true, event.currentTarget));
document.getElementById('back-to-modes').addEventListener('click', event => switchModePage(false, event.currentTarget));

function startMode(mode){
  if (!game.selectedCharacter) {
    clearTimeout(hintTimer);
    selectionHint.textContent = '請先選擇角色';
    hintTimer = setTimeout(clearSelectionHint, 2200);
    document.getElementById('open-picker').focus();
    return;
  }
  if (mode === 'online') {
    online.openLobby();
    return;
  }
  if (mode === 'practice') {
    openBackgroundPicker();
    return;
  }
  openKnockoutPicker();
}

function startLocalMatch(mode) {
  game.mode=mode;
  document.getElementById('main-menu').classList.add('is-hidden');
  reset();
}

function returnToMenu(){
  showModePage(false);
  game.keys.clear();
  game.cutscene=null;
  game.player=null;game.cpu=null;game.particles=[];game.state='menu';
  returnButton.hidden=true;
  document.getElementById('main-menu').classList.remove('is-hidden');
}

export function loop(t){
  const dt=Math.max(0,Math.min((t-game.last)/1000,.04));
  game.last=t;
  if (['win', 'lose', 'draw'].includes(game.state)) {
    updateCutlets(game, dt);
    advanceParticles(game, dt);
    game.shake = Math.max(0, game.shake - 30 * dt);
  } else if (!online.active) updateMatch(game, dt, (p, c, step) => {
    moveFighter(p, Number(game.keys.has('KeyD')) - Number(game.keys.has('KeyA')));
    updateEnemyAI(game, step);
  });
  targetControl.hidden = online.active || !game.cpu;
  // Freeze the canvas during playback, but keep scheduling frames for resume and reset.
  if (!syncCutscene(game, online.active, cutsceneFocus)) {
    syncCanvasResolution();
    draw(dt);
  }
  returnButton.hidden = !['paused', 'win', 'lose', 'draw'].includes(game.state);
  requestAnimationFrame(loop);
}
const returnButton=document.createElement('button');
returnButton.id='return-to-menu';returnButton.type='button';returnButton.textContent='回到主畫面';returnButton.hidden=true;
Object.assign(returnButton.style,{position:'absolute',left:'50%',top:'62%',zIndex:'2',transform:'translateX(-50%)',border:'1px solid #ffe099',borderRadius:'9px',background:'#f0b64c',color:'#152035',padding:'13px 23px',fontWeight:'900',fontSize:'16px',cursor:'pointer',boxShadow:'0 8px 22px #0008'});
game.canvas.after(returnButton);
const targetControl = document.getElementById('target-control');
const targetToggle = document.getElementById('target-toggle');
targetToggle.addEventListener('change', () => {
  game.showEnemyGoal = targetToggle.checked;
});
const online = setupOnline(returnToMenu);
setupInput(()=>{ if(game.state!=='menu')reset(); }, online);
setupPicker();
const openKnockoutPicker = setupKnockoutPicker(() => startLocalMatch('knockout'));
const openBackgroundPicker = setupBackgroundPicker(() => startLocalMatch('practice'));
for(const mode of ['online','knockout','practice']){
  document.getElementById('start-'+mode).addEventListener('click',()=>startMode(mode));
}
returnButton.addEventListener('click',()=> online.active ? online.leave() : returnToMenu());
document.querySelector('.footer > div').innerHTML='移動 <kbd>A</kbd><kbd>D</kbd>　跳躍 <kbd>空白鍵</kbd>（空中再按一次可二段跳）　普通攻擊 <kbd>K</kbd>　大招 <kbd>U</kbd>　暫停 <kbd>P</kbd>';
requestAnimationFrame(loop);
