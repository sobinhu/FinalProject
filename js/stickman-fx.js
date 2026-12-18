// All coordinates are local to the fighter's feet, facing right.
const tau = 2 * Math.PI;
const ink = '#101019';
const white = '#fff';
const trails = { player: [], cpu: [] };
const casting = f => f.characterId === 'stickman' && f.action === 'special';
const progress = f => (1 - f.actionTime / f.actionDuration) * 7;

function shard(c, x, y, dx, dy, width, color) {
  const k = width / (Math.hypot(dx, dy) || 1);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x - dy*k, y + dx*k);
  c.lineTo(x + dx, y + dy);
  c.lineTo(x + dy*k, y - dx*k);
  c.fill();
}

function ring(c, x, y, rx, ry, angle, width) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, tau);
  c.strokeStyle = '#10101988';
  c.lineWidth = width + 2;
  c.stroke();
  c.strokeStyle = white;
  c.lineWidth = width;
  c.stroke();
}

export function drawComboBackdrop(c, game, camera, drawF) {
  let shade = 0;
  for (const side of ['player', 'cpu']) {
    const f = game[side];
    const trail = trails[side];
    if (!casting(f)) { trail.length = 0; continue; }
    const p = progress(f);
    shade = Math.max(shade, Math.min(1, p*2, 7-p) * (0.18 + 0.22 * Math.max(0, 1-Math.abs(p-6))));
    // Use action time, which also stops on pause and during hit stop.
    const last = trail.at(-1);
    if (last && last.actionTime < f.actionTime) trail.length = 0;
    while (trail.length && trail[0].actionTime - f.actionTime > 0.2) trail.shift();
    if (!trail.length || trail.at(-1).actionTime - f.actionTime >= 0.045) {
      trail.push({ ghost: true, characterId: f.characterId, isCPU: f.isCPU, face: f.face,
        x: f.x, y: f.y, action: f.action, actionTime: f.actionTime, actionDuration: f.actionDuration });
    }
  }
  if (!shade) return;
  c.save();
  c.fillStyle = 'rgba(6,5,16,' + shade + ')';
  c.fillRect(camera.x - 750, camera.y - 420, 1500, 840);
  c.restore();
  for (const side of ['player', 'cpu']) {
    const f = game[side];
    for (const pose of trails[side]) {
      if (Math.hypot(f.x-pose.x, f.y-pose.y) < 6) continue;
      pose.life = 0.21 - (pose.actionTime - f.actionTime);
      drawF(pose);
    }
  }
}

export function drawComboWind(c, frame, f) {
  const t = Math.min(1, Math.max(0, progress(f) - frame));
  c.save();
  if (frame === 0 && f.grounded) {
    c.globalAlpha = 0.8 * (1-t);
    ring(c, 0, 0, 35+78*t, 5+9*t, 0, 3);
    for (let i=0; i<20; i++) {
      const d = i%2 ? 1 : -1;
      c.fillStyle = i%3 ? '#f6eedd99' : '#8a8179aa';
      c.beginPath();
      c.arc(d*(16+(35+7*(i%9))*t), -3-(i%6)*5*t, 3+(i%5)*2*t, 0, tau);
      c.fill();
    }
  } else if (frame === 3 || frame === 5) {
    const charge = frame === 5;
    const count = charge ? 34 : 14;
    c.globalAlpha = Math.sin(Math.PI*t) * 0.86;
    for (let i=0; i<count; i++) {
      const a = i*tau/count + 0.07*Math.sin(i*15);
      const r = 28 + (1-t)*(charge ? 220 : 92) + i%5*8;
      const length = (charge ? 95 : 38) + i%7*5;
      const x = Math.cos(a), y = Math.sin(a);
      shard(c, x*(r+length), -76+y*(r+length), -x*length, -y*length, 1+i%4, i%3 ? white : ink);
    }
  } else if (frame === 4) {
    c.globalAlpha = 1-t*t;
    c.translate(8+14*t, -48-44*t);
    c.rotate(-0.34);
    for (const size of [1, 0.76]) {
      c.save();
      c.scale(size,size);
      c.beginPath();
      c.moveTo(-28,42);
      c.quadraticCurveTo(98,7,58,-94);
      c.quadraticCurveTo(72,-8,-28,42);
      c.fillStyle = white;
      c.strokeStyle = ink;
      c.stroke();
      c.fill();
      c.restore();
    }
  } else if (frame === 1 || frame === 2 || frame === 6) {
    const kick = frame === 6;
    const x = kick ? 100 : frame === 1 ? 64 : 82;
    const y = kick ? -89 : -88;
    c.globalAlpha = (1-t*t) * (frame === 2 ? 0.62 : 0.95);
    for (let i=0; i<8; i++) {
      const offset = (i%2 ? 1 : -1)*(6+4*i);
      shard(c, x+30*t-i*3, y+offset, -40-i*6, 0.26*offset, 1+i%3, i%3 ? white : ink);
    }
    if (frame !== 2) ring(c, x+28*t, y, 6+10*t, (kick ? 37 : 18)+20*t, 0.14, 3);
  }
  c.restore();
}

export function drawComboImpact(c, impact, target) {
  const { x, y, face, age, strike } = impact;
  const kick = strike === 3;
  const t = Math.max(0, age) / (kick ? 0.65 : 0.28);
  const size = kick ? 1 : strike === 2 ? 0.58 : 0.38;
  c.save();
  c.translate(x,y);
  c.scale(face*size,size);
  if (kick && age > 0 && !target.falling && (target.x-x)*face > 26) {
    c.globalAlpha = Math.max(0, 1-t*1.8);
    const distance = Math.min(135, (target.x-x)*face-22);
    for (let i=0; i<10; i++) {
      shard(c, (target.x-x)*face-12, target.y-y-140+i*12, -distance*(0.6+i%4*0.13),
        (y+92-target.y)*0.45, 1+i%3, i%2 ? white : ink);
    }
  }
  // Two-tone contact star followed by staggered pressure rings and debris.
  const burst = Math.max(0,1-t*3.5);
  c.globalAlpha = burst;
  for (let i=0; i<24; i++) {
    const a = i*2.4;
    const length = (48+i%5*17)*burst;
    shard(c, 0, 0, Math.cos(a)*length, Math.sin(a)*length, 8+i%6, i%3 ? white : ink);
  }
  for (let i=0; i<(kick ? 3 : 1); i++) {
    const u = (t-i*0.085)*1.6;
    if (u<0 || u>1) continue;
    c.globalAlpha = (1-u)**2;
    const radius = 24+155*Math.sqrt(u);
    ring(c, u*62, 0, radius*(1-0.19*i), radius, 0.22, 2+5*(1-u));
  }
  c.globalAlpha = (1-t)**2;
  for (let i=0; i<(kick ? 52 : 16); i++) {
    const a = i*2.4, r = 18 + (120+i%9*32)*t;
    const dx = Math.cos(a), dy = Math.sin(a);
    shard(c, dx*r+74*t, dy*r+95*t*t, dx*(8+i%7*4), dy*(8+i%7*4), 2+i%5, i%2 ? white : ink);
  }
  c.restore();
}

export function flashCombo(c, w, h, age) {
  c.save();
  c.translate(w/2,h/2);
  c.globalAlpha = Math.min(1,-age*14);
  for (let i=0; i<64; i++) {
    const a = i*tau/64, x = w*0.77*Math.cos(a), y = h*0.77*Math.sin(a);
    const k = 0.42 + (i%7)*0.056;
    shard(c, x,y,-x*k,-y*k,9+i%6*6,i%3 ? ink : white);
  }
  c.restore();
}
