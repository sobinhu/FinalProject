import { game, platforms } from './state.js';

const spritePaths={
  stickman:{idle:'./assets/images/characters/stickman/stickman_idle_01.png',jump:'./assets/images/characters/stickman/stickman_jump_01.png',kick:'./assets/images/characters/stickman/stickman_kick_01.png'},
  guanzhang:{
    idle:'./assets/images/characters/館長/館長待機.png',
    jump:'./assets/images/characters/館長/館長_jump.png',
    kick:'./assets/images/characters/館長/館長_atk.png'
  },
  niulai:{
    idle:'./assets/images/characters/牛來/牛來_待機1.png',
    jump:'./assets/images/characters/牛來/牛來jump1.png',
    kick:'./assets/images/characters/牛來/牛來_atk2.png',
    special:[
      './assets/images/characters/牛來/牛來大招/01-prepare.png',
      './assets/images/characters/牛來/牛來大招/02-spark.png',
      './assets/images/characters/牛來/牛來大招/03-small-charge.png',
      './assets/images/characters/牛來/牛來大招/04-medium-charge.png',
      './assets/images/characters/牛來/牛來大招/05-max-charge.png',
      './assets/images/characters/牛來/牛來大招/06-windup.png',
      './assets/images/characters/牛來/牛來大招/07-release.png',
      './assets/images/characters/牛來/牛來大招/08-recoil.png',
      './assets/images/characters/牛來/牛來大招/9-recovery.png'
    ]
  }
};
const loadImage=path=>{const image=new Image();image.src=path;return image};
const sprites=Object.fromEntries(Object.entries(spritePaths).map(([character,poses])=>[character,Object.fromEntries(Object.entries(poses).map(([pose,path])=>[pose,Array.isArray(path)?path.map(loadImage):loadImage(path)]))]));

export function bar(x,y,hp,color,flip=false){const c=game.ctx;c.fillStyle='#09101e';c.fillRect(x-4,y-4,366,30);c.strokeStyle='#aab8d6';c.lineWidth=2;c.strokeRect(x-4,y-4,366,30);c.fillStyle='#34405a';c.fillRect(x,y,358,22);c.fillStyle=color;const w=358*hp/100;c.fillRect(flip?x+358-w:x,y,w,22);}

export function drawF(f){const c=game.ctx;c.save();c.translate(f.x,f.y);c.scale(f.face,1);const bob=f.grounded&&Math.abs(f.vx)>30?Math.sin(f.step)*3:0;c.translate(0,bob);if(f.hitStun>0)c.globalAlpha=.65;c.fillStyle='#0005';c.beginPath();c.ellipse(0,3,35,9,0,0,Math.PI*2);c.fill();const pose=!f.grounded?'jump':f.action==='special'?'special':f.action==='kick'?'kick':'idle';const characterSprites=!f.isCPU?sprites[game.selectedCharacter]:null;const specialFrames=characterSprites?.special;const specialProgress=1-f.actionTime/(f.actionDuration||.52);const specialFrame=specialFrames?.[Math.min(specialFrames.length-1,Math.max(0,Math.floor(specialProgress*specialFrames.length)))];const sprite=pose==='special'?(specialFrame||characterSprites?.kick):characterSprites?.[pose];if(sprite?.complete&&sprite.naturalWidth){const size=game.selectedCharacter==='niulai'?{w:128,h:192}:{w:94,h:184};c.drawImage(sprite,-size.w/2,-size.h+5,size.w,size.h);c.restore();return;}c.strokeStyle=f.color;c.lineWidth=13;c.lineCap='round';c.beginPath();c.moveTo(-10,-38);c.lineTo(-17,0);c.moveTo(10,-38);c.lineTo(19,0);c.stroke();c.fillStyle=f.color;c.fillRect(-22,-98,44,62);c.fillStyle=f.accent;c.fillRect(-19,-95,38,8);c.fillStyle='#f6c7a3';c.beginPath();c.arc(0,-116,21,0,Math.PI*2);c.fill();c.fillStyle='#192238';c.fillRect(5,-120,6,4);c.fillStyle=f.color;c.fillRect(-20,-137,40,8);c.strokeStyle=f.accent;c.lineWidth=12;c.beginPath();c.moveTo(-18,-84);c.lineTo(-30,-56);if(f.action==='special'){c.moveTo(18,-84);c.lineTo(74,-83);}else{c.moveTo(18,-84);c.lineTo(30,-59);}c.stroke();if(f.action==='kick'||f.action==='special'){c.strokeStyle=f.accent;c.lineWidth=15;c.beginPath();c.moveTo(12,-37);c.lineTo(91,-62);c.stroke();}if(f.action==='special'){c.strokeStyle='#ffe879';c.lineWidth=5;c.beginPath();c.arc(55,-80,25,0,Math.PI*2);c.stroke();}c.restore();}

export function draw(){const c=game.ctx;c.save();c.clearRect(0,0,game.W,game.H);const bg=c.createLinearGradient(0,0,0,game.H);bg.addColorStop(0,'#0d1839');bg.addColorStop(1,'#25325a');c.fillStyle=bg;c.fillRect(0,0,game.W,game.H);c.fillStyle='#24365c';for(let i=0;i<15;i++){const x=i*74-20,h=80+(i*53)%150;c.fillRect(x,game.GROUND-90-h,58,h+90);c.fillStyle='#ffd27755';for(let j=0;j<5;j++)c.fillRect(x+12+(j%2)*22,game.GROUND-90-h+20+Math.floor(j/2)*38,9,17);c.fillStyle='#24365c';}if(game.mode==='knockout' && game.state!=='menu'){
  for(const p of platforms){
    const width=p.right-p.left;
    c.fillStyle='#18263f';
    c.fillRect(p.left,p.y,width,16);
    c.fillStyle='#689bbc';
    c.fillRect(p.left,p.y+12,width,3);
    c.fillStyle='#8defff';
    c.fillRect(p.left,p.y,width,3);
  }
}else{c.fillStyle='#17243d';c.fillRect(0,game.GROUND,game.W,game.H-game.GROUND);c.strokeStyle='#536f9c';c.lineWidth=2;c.beginPath();c.moveTo(0,game.GROUND);c.lineTo(game.W,game.GROUND);c.stroke();for(let i=0;i<14;i++){c.strokeStyle='#314664';c.beginPath();c.moveTo(i*80,game.GROUND);c.lineTo(480+(i-7)*140,game.H);c.stroke();}}if(!game.player||!game.cpu){c.restore();return;}c.translate((Math.random()-.5)*game.shake,(Math.random()-.5)*game.shake);drawF(game.player);drawF(game.cpu);for(const p of game.particles){c.globalAlpha=Math.max(0,p.life*2);c.fillStyle=p.color;c.fillRect(p.x,p.y,6,6);}c.globalAlpha=1;c.restore();bar(35,40,game.player.hp,'#35d9f3');bar(567,40,game.cpu.hp,'#ff547b',true);c.font='bold 17px system-ui';c.fillStyle='#e9f4ff';c.fillText(game.mode==='knockout'?'PLAYER　擊殺 '+game.kills.player:'PLAYER',35,30);c.textAlign='right';c.fillText(game.mode==='knockout'?'CPU　擊殺 '+game.kills.cpu:'CPU',925,30);c.textAlign='center';c.fillStyle='#0a1327';c.fillRect(447,20,66,68);c.strokeStyle='#e8b85a';c.strokeRect(447,20,66,68);c.fillStyle='#ffd17a';c.font='bold 35px system-ui';c.fillText(Math.ceil(game.clock),480,66);c.textAlign='left';c.font='bold 12px system-ui';c.fillStyle='#a8d7ef';c.fillText('ENERGY',35,105);c.fillText('ENERGY',567,105);c.fillStyle='#26344f';c.fillRect(35,112,220,9);c.fillRect(567,112,220,9);c.fillStyle='#f4c95d';c.fillRect(35,112,220*game.player.energy/100,9);c.fillRect(567,112,220*game.cpu.energy/100,9);c.textAlign='center';if(game.state!=='playing'){c.fillStyle='#050a1acb';c.fillRect(0,0,game.W,game.H);c.fillStyle='#fff';c.font='bold 66px system-ui';c.fillText(game.state==='win'?'YOU WIN!':game.state==='lose'?'YOU LOSE':game.state==='paused'?'PAUSED':'DRAW',480,250);c.font='23px system-ui';c.fillText(game.state==='paused'?'按 P 繼續遊戲':game.mode==='knockout'?'擊殺數　'+game.kills.player+' － '+game.kills.cpu:'可重新開始，或回到主畫面選擇角色',480,305);}}
