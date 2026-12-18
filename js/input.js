import { game } from './state.js';
import { isHitStopped, attack } from './combat.js';

import { jump } from './player.js';

export function setupInput(reset, online, togglePause) {
  const controls=new Set(['KeyA','KeyD','KeyK','KeyU','KeyR','KeyP','KeyW','Space']);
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
    // A held direction can recover from a missed keydown during playback.
    if (e.code === 'KeyA' || e.code === 'KeyD') {
      if (game.state !== 'playing' && game.state !== 'cutscene') return;
      if (online.active) online.key(e.code, true);
      else game.keys.add(e.code);
      return;
    }
    if (e.repeat || game.state === 'cutscene') return;
    if (online.active) {
      online.key(e.code, true);
      return;
    }
    if (e.code === 'KeyT' && game.cpu) {
      document.getElementById('target-toggle').click();
      return;
    }
    if (game.state === 'countdown' && e.code !== 'KeyR') return;
    if (isHitStopped(game) && ['Space','KeyW','KeyK','KeyU'].includes(e.code)) return;
    game.keys.add(e.code);
    if((e.code==='Space' || e.code==='KeyW') && game.state==='playing' && !game.pendingResult && game.player) jump(game.player);
    if(e.code==='KeyR')reset();
    if(e.code==='KeyK'&&game.player)attack(game,game.player,'kick');
    if(e.code==='KeyU'&&game.player)attack(game,game.player,'special');
  });
  document.addEventListener('keyup',e=>{ game.keys.delete(e.code); if (online.active) online.key(e.code, false); });
  window.addEventListener('blur',()=>{ game.keys.clear(); if (online.active) online.release(); });
  document.getElementById('restart').addEventListener('click',()=> online.active ? online.leave() : reset());
}
