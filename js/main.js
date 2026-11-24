import { game } from './state.js';
import { fighter, updateF } from './player.js';
import { hit, moveData } from './combat.js';
import { updateEnemyAI } from './enemy.js';
import { draw } from './animation.js';
import { setupInput } from './input.js';

export function reset(){
  game.kills={player:0,cpu:0};
  game.player=fighter(235,'#35d9f3','#c8fbff',false);
  game.cpu=fighter(725,'#ff547b','#ffd2df',true);
  game.particles=[];game.state='playing';game.pendingResult=null;game.clock=90;
  game.aiTimer=0;game.shake=0;game.keys.clear();
  returnButton.hidden=true;
  game.last=performance.now();game.canvas.focus();
}

function chooseCharacter(character){
  game.selectedCharacter=character;
  document.querySelectorAll('[data-character]').forEach(card=>{
    const selected=card.dataset.character===character;
    card.classList.toggle('is-selected',selected);
    card.setAttribute('aria-pressed',String(selected));
  });
  const cards=[...document.querySelectorAll('[data-character]')];
  const index=cards.findIndex(card=>card.dataset.character===character);
  document.getElementById('character-track').style.transform=`translateX(-${index*100}%)`;
}

function startMode(mode){
  game.mode=mode;
  document.getElementById('main-menu').classList.add('is-hidden');
  reset();
}

function returnToMenu(){
  game.keys.clear();
  game.player=null;game.cpu=null;game.particles=[];game.state='menu';
  returnButton.hidden=true;
  document.getElementById('main-menu').classList.remove('is-hidden');
}

export function update(dt){
  if(game.state!=='playing')return;
  game.clock=Math.max(0,game.clock-dt);
  if(game.clock===0&&!game.pendingResult){
    const playerScore=game.mode==='knockout'?game.kills.player:game.player.hp;
    const cpuScore=game.mode==='knockout'?game.kills.cpu:game.cpu.hp;
    game.state=playerScore===cpuScore?'draw':playerScore>cpuScore?'win':'lose';
    return;
  }
  const p=game.player,c=game.cpu;
  p.face=c.x>=p.x?1:-1;c.face=-p.face;
  if(!p.falling&&p.hitStun<=0&&p.actionTime<=0){
    const axis=Number(game.keys.has('KeyD'))-Number(game.keys.has('KeyA'));
    if(axis)p.vx=axis*270;
  }
  updateEnemyAI(dt);
  updateF(p,dt);updateF(c,dt);
  if(game.pendingResult&&p.action!=='special'&&c.action!=='special'){
    game.state=game.pendingResult;
    game.pendingResult=null;
    return;
  }
  const minDist=48;
  if(Math.abs(p.x-c.x)<minDist && (game.mode==='practice' ||
      (!p.falling && !c.falling && Math.abs(p.y-c.y)<90))){
    const mid=(p.x+c.x)/2,dir=p.x<=c.x?1:-1;
    p.x=mid-dir*minDist/2;
    c.x=mid+dir*minDist/2;
    if(game.mode==='practice'){
      p.x=Math.max(38,Math.min(game.W-38,p.x));
      c.x=Math.max(38,Math.min(game.W-38,c.x));
    }
  }
  for(const f of [p,c]){
    const move=moveData(f.action);
    if(move&&f.actionTime>0&&!f.attackDone&&f.actionTime<move.active){
      if(game.mode==='knockout' && f.hp===0)continue;
      hit(f,f===p?c:p);
    }
  }
  if(game.mode==='knockout'){
    for(const [side,opponent] of [['player','cpu'],['cpu','player']]){
      const lost=game[side];
      if(lost.hp>0 && !lost.falling)continue;
      if(!lost.koCounted){
        game.kills[opponent]++;
        lost.koCounted=true;
        lost.hp=0;
      }
      if(lost.falling && lost.y<game.H+100)continue;
      const spawnX=game[opponent].x<game.W/2?725:235;
      game[side]=fighter(spawnX,lost.color,lost.accent,lost.isCPU);
    }
  }
  game.particles=game.particles.filter(part=>part.life>0);
  for(const part of game.particles){part.x+=part.vx*dt;part.y+=part.vy*dt;part.life-=dt;}
  game.shake=Math.max(0,game.shake-30*dt);
}

export function loop(t){
  const dt=Math.max(0,Math.min((t-game.last)/1000,.04));
  game.last=t;update(dt);draw();
  returnButton.hidden=!['win','lose','draw'].includes(game.state);
  requestAnimationFrame(loop);
}
const returnButton=document.createElement('button');
returnButton.id='return-to-menu';returnButton.type='button';returnButton.textContent='回到主畫面';returnButton.hidden=true;
Object.assign(returnButton.style,{position:'absolute',left:'50%',top:'62%',zIndex:'2',transform:'translateX(-50%)',border:'1px solid #ffe099',borderRadius:'9px',background:'#f0b64c',color:'#152035',padding:'13px 23px',fontWeight:'900',fontSize:'16px',cursor:'pointer',boxShadow:'0 8px 22px #0008'});
game.canvas.after(returnButton);
setupInput(()=>{ if(game.state!=='menu')reset(); });
document.querySelectorAll('[data-character]').forEach(card=>card.addEventListener('click',()=>chooseCharacter(card.dataset.character)));
const characters=[...document.querySelectorAll('[data-character]')];
function shiftCharacter(direction){
  const current=characters.findIndex(card=>card.dataset.character===game.selectedCharacter);
  chooseCharacter(characters[(current+direction+characters.length)%characters.length].dataset.character);
}
document.getElementById('previous-character').addEventListener('click',()=>shiftCharacter(-1));
document.getElementById('next-character').addEventListener('click',()=>shiftCharacter(1));
for(const mode of ['knockout','practice']){
  document.getElementById('start-'+mode).addEventListener('click',()=>startMode(mode));
}
returnButton.addEventListener('click',returnToMenu);
document.querySelector('.footer > div').innerHTML='移動 <kbd>A</kbd><kbd>D</kbd>　跳躍 <kbd>W</kbd>（空中再按一次可二段跳）　普通攻擊 <kbd>K</kbd>　大招 <kbd>U</kbd>　暫停 <kbd>P</kbd>';
requestAnimationFrame(loop);
