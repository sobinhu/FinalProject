import { game } from './state.js';

const MOVES={
  punch:{duration:.23,cooldown:.42,reach:83,damage:9,active:.13,knockback:230},
  kick:{duration:.36,cooldown:.68,reach:112,damage:15,active:.21,knockback:310},
  special:{duration:.52,cooldown:1.05,reach:155,damage:25,active:.29,knockback:440}
};
export const moveData = type => MOVES[type];

export function attack(f,type) {
  if(game.state!=='playing'||f.cooldown>0||f.hitStun>0||f.guard)return false;
  const move=MOVES[type];
  if(!move)return false;
  if(type==='special') {
    if(f.energy<50)return false;
    f.energy-=50;
  }
  f.action=type;
  f.actionTime=move.duration;
  f.cooldown=move.cooldown;
  f.attackDone=false;
  return true;
}

export function hit(a,b) {
  if(a.attackDone||game.state!=='playing')return;
  a.attackDone=true;
  const move=MOVES[a.action];
  if(!move)return;
  const distance=(b.x-a.x)*a.face;
  if(distance<0||distance>move.reach||Math.abs(a.y-b.y)>90)return;
  const blocked=b.guard&&b.face===-a.face;
  const damage=move.damage*(blocked?.2:1);
  b.hp=Math.max(0,b.hp-damage);
  b.hitStun=blocked?.09:.23;
  b.vx=a.face*(blocked?95:move.knockback);
  a.energy=Math.min(100,a.energy+(blocked?5:12));
  b.energy=Math.min(100,b.energy+(blocked?3:7));
  game.shake=blocked?2:a.action==='special'?12:7;
  for(let i=0;i<16;i++)game.particles.push({x:b.x,y:b.y-68,
    vx:(Math.random()-.5)*340,vy:(Math.random()-.5)*310,
    life:.25+Math.random()*.25,color:blocked?'#9ceeff':'#ffdb6c'});
  if(b.hp<=0)game.state=a.isCPU?'lose':'win';
}
