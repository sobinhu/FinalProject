import { game } from './state.js';
import { attack } from './combat.js';

export function setupInput(reset) {
  const controls=new Set(['KeyA','KeyD','KeyW','KeyJ','KeyK','KeyL','KeyU','KeyR','KeyP','Space']);
  document.addEventListener('keydown',e=>{
    if(controls.has(e.code))e.preventDefault();
    if(e.repeat)return;
    game.keys.add(e.code);
    if(e.code==='KeyR')reset();
    if(e.code==='KeyP')game.state=game.state==='playing'?'paused':game.state==='paused'?'playing':game.state;
    if(e.code==='KeyJ')attack(game.player,'punch');
    if(e.code==='KeyK')attack(game.player,'kick');
    if(e.code==='KeyU')attack(game.player,'special');
  });
  document.addEventListener('keyup',e=>game.keys.delete(e.code));
  window.addEventListener('blur',()=>game.keys.clear());
  document.getElementById('restart').addEventListener('click',reset);
}
