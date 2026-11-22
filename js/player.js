import { game } from './state.js';

export function fighter(x, color, accent, isCPU) {
  return { x, y:game.GROUND, vx:0, vy:0, w:46, h:112, hp:100, energy:0,
    color, accent, isCPU, face:isCPU?-1:1, action:'idle', actionTime:0, actionDuration:0,
    cooldown:0, hitStun:0, airJumpAvailable:true, attackDone:false, step:0 };
}

export function jump(f) {
  if (f.hitStun > 0 || f.actionTime > 0) return;
  if (f.y === game.GROUND && f.vy === 0) {
    f.vy = -635;
  } else if (f.airJumpAvailable) {
    f.vy = -635;
    f.airJumpAvailable = false;
  }
}

export function updateF(f, dt) {
  f.cooldown=Math.max(0,f.cooldown-dt);
  f.hitStun=Math.max(0,f.hitStun-dt);
  f.actionTime=Math.max(0,f.actionTime-dt);
  if (f.actionTime===0) f.action='idle';
  f.vy+=1550*dt;
  f.y+=f.vy*dt;
  if (f.y>=game.GROUND) { f.y=game.GROUND; f.vy=0; f.airJumpAvailable=true; }
  f.x=Math.max(38,Math.min(game.W-38,f.x+f.vx*dt));
  f.vx*=Math.exp(-12*dt);
  f.step+=Math.abs(f.vx)*dt*.07;
}
