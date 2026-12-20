import { setupTouch } from './touch.js';
import { game } from './state.js';
import { isHitStopped, attack } from './combat.js';

import { jump } from './player.js';

export function setupInput(reset, online, togglePause) {
  const controls=new Set(['KeyA','KeyD','KeyK','KeyU','KeyR','KeyP','KeyW','Space']);
  const keyboard = new Set();
  const touch = new Set();
  function press(code, repeat = false) {
    // A held direction can recover from a missed keydown during playback.
    if (code === 'KeyA' || code === 'KeyD') {
      if (game.state !== 'playing' && game.state !== 'cutscene') return;
      if (online.active) online.key(code, true);
      else game.keys.add(code);
      return;
    }
    if (repeat || game.state === 'cutscene') return;
    if (online.active) {
      online.key(code, true);
      return;
    }
    if (code === 'KeyT' && game.cpu) {
      document.getElementById('target-toggle').click();
      return;
    }
    if (game.state === 'countdown' && code !== 'KeyR') return;
    if (isHitStopped(game) && ['Space','KeyW','KeyK','KeyU'].includes(code)) return;
    game.keys.add(code);
    if((code==='Space' || code==='KeyW') && game.state==='playing' && !game.pendingResult && game.player) {
      const action = jump(game.player);
      if (action) game.ai?.record(action);
    }
    if(code==='KeyR')reset();
    if(code==='KeyK'&&game.player)attack(game,game.player,'kick');
    if(code==='KeyU'&&game.player)attack(game,game.player,'special');
  }
  function release(code) {
    if (keyboard.has(code) || touch.has(code)) return;
    game.keys.delete(code);
    if (online.active) online.key(code, false);
  }
  function clear() {
    keyboard.clear();
    touch.clear();
    game.keys.clear();
    if (online.active && ['playing','cutscene'].includes(game.state)) online.release();
  }
  document.addEventListener('keydown',e=>{
    // Preserve browser shortcuts such as Command + Shift + R for a hard reload.
    if(game.state==='menu'||game.state==='loading'||e.metaKey||e.ctrlKey||e.altKey)return;
    if (e.code === 'KeyP') {
      if (!e.repeat) togglePause();
      return;
    }
    if (game.state === 'paused') {
      if (!online.active && !e.repeat && e.code === 'KeyR') reset();
      return;
    }
    if(controls.has(e.code))e.preventDefault();
    if (!controls.has(e.code) && e.code !== 'KeyT') return;
    keyboard.add(e.code);
    press(e.code, e.repeat);
  });
  document.addEventListener('keyup', e => {
    keyboard.delete(e.code);
    release(e.code);
  });
  document.getElementById('restart').addEventListener('click',()=> online.active ? online.leave() : reset());
  return setupTouch(
    code => { touch.add(code); press(code); },
    code => { touch.delete(code); release(code); },
    clear, online, togglePause
  );
}
