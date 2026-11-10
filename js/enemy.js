import { game } from './state.js';
import { attack } from './combat.js';

export function updateEnemyAI(dt) {
  const cpu=game.cpu, player=game.player;
  if(cpu.hitStun>0)return;
  const gap=Math.abs(player.x-cpu.x);
  const toward=Math.sign(player.x-cpu.x);
  // Keep the CPU responsive every frame; only randomize its decisions periodically.
  if(!cpu.guard&&cpu.actionTime<=0){
    if(gap>95)cpu.vx=toward*175;
    else if(gap<48)cpu.vx=-toward*115;
    else cpu.vx=0;
  }
  game.aiTimer-=dt;
  if(game.aiTimer>0)return;
  game.aiTimer=.18+Math.random()*.22;
  cpu.guard=false;
  if(cpu.actionTime>0)return;
  if(gap<125&&player.actionTime>0&&Math.random()<.42){
    cpu.guard=true;
    cpu.vx=0;
  }else if(gap<112&&cpu.cooldown<=0){
    attack(cpu,cpu.energy>=50&&Math.random()<.22?'special':Math.random()<.62?'punch':'kick');
  }
}
