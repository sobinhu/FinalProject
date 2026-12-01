import { game, platforms } from './state.js';
import { jump } from './player.js';
import { attack } from './combat.js';

export function updateEnemyAI(dt) {
  const cpu=game.cpu, player=game.player;
  if(cpu.hitStun>0 || cpu.falling)return;
  const gap=Math.abs(player.x-cpu.x);
  const toward=Math.sign(player.x-cpu.x);
  // Keep the CPU responsive every frame; only randomize its decisions periodically.
  if(cpu.actionTime<=0){
    if(gap>95)cpu.vx=toward*175;
    else if(gap<48)cpu.vx=-toward*115;
    else cpu.vx=0;
  }
  if(game.mode==='knockout'){
    const floor = platforms[platforms.length-1];
    if ((cpu.x < floor.left+12 && cpu.vx < 0) || (cpu.x > floor.right-12 && cpu.vx > 0)) cpu.vx=0;
    if(cpu.grounded && player.y < cpu.y-80 && gap<200) jump(cpu);
  }
  game.aiTimer-=dt;
  if(game.aiTimer>0)return;
  game.aiTimer=.18+Math.random()*.22;
  if(cpu.actionTime>0)return;
  if(gap<112&&cpu.cooldown<=0){
    attack(game,cpu,cpu.energy>=50&&Math.random()<.22?'special':'kick');
  }
}
