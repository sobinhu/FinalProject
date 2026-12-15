// Screen-space effects use the game's 960 × 540 viewport and a frozen arena.
const clamp = t => Math.max(0, Math.min(1, t));
const ease = t => 1 - (1 - clamp(t)) ** 3;
const colors = ['#73fff0', '#fff862', '#ff65bb', '#ae80ff', '#93ff54'];

function rays(c, power, t) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  const halo = c.createRadialGradient(0, 0, 16, 0, 0, 208);
  halo.addColorStop(0, '#ffffba');
  halo.addColorStop(.44, '#13ffe893');
  halo.addColorStop(.72, '#9d42ff51');
  halo.addColorStop(1, '#7415fc00');
  c.fillStyle = halo;
  c.globalAlpha = power;
  c.fillRect(-210, -210, 420, 420);
  c.rotate(t * .42);
  for (let i = 0; i < 72; i++) {
    c.rotate(2.39996);
    const length = (130 + (i * 47 % 187)) * power;
    const width = i % 4 ? 2 : 12;
    c.fillStyle = colors[i % colors.length];
    c.globalAlpha = power * (.38 + .22 * Math.sin(t * 31 + i));
    c.beginPath();
    c.moveTo(34, -width);
    c.lineTo(length, 0);
    c.lineTo(34, width);
    c.fill();
    const r = 70 + ((i * 43 + t * 450) % 210);
    c.globalAlpha = power * .85;
    c.fillRect(r, 0, 3 + i % 13, 1.6);
  }
  c.restore();
}

function closeUp(c, f, t) {
  const punch = clamp((t - .68) / .32) ** 3;
  const half = 104 * ease(t * 4) + 190 * punch;
  c.save();
  c.translate(480, 270);
  c.scale(f.face, 1);
  c.beginPath();
  c.rect(-480, -half, 960, half * 2);
  c.clip();
  const stripe = c.createLinearGradient(-480, 0, 480, 0);
  stripe.addColorStop(0, '#191040');
  stripe.addColorStop(.45, '#27f7c5');
  stripe.addColorStop(1, '#52219b');
  c.fillStyle = stripe;
  c.fillRect(-480, -half, 960, 2 * half);
  for (let i = 0; i < 52; i++) {
    c.fillStyle = i % 2 ? '#f7ff9899' : '#45eaff88';
    c.fillRect(540 - (i * 137 + t * 1500) % 1240, i * 47 % 220 - 110, 80 + i * 11 % 170, i % 4 + 1);
  }
  // Eye midpoint of the transparent idle sprite, in normalized coordinates.
  const w = 1190 + 160 * t + 1970 * punch;
  const h = w * 1.5;
  if (f.portrait.naturalWidth) c.drawImage(f.portrait, -.57 * w, -.17 * h, w, h);
  const glint = Math.sin(Math.PI * clamp((t - .2) * 2));
  c.fillStyle = '#ffffff';
  c.shadowColor = '#75ffff';
  c.shadowBlur = 16;
  c.fillRect(-.095 * w - 96 * glint, -2, 192 * glint, 4);
  c.fillRect(-.095 * w - 2, -40 * glint, 4, 80 * glint);
  c.fillStyle = '#edff94';
  c.fillRect(-480, -half, 960, 4);
  c.fillRect(-480, half - 4, 960, 4);
  c.restore();
  c.fillStyle = 'rgba(255,255,230,' + punch + ')';
  c.fillRect(0, 0, 960, 540);
}

export function drawBurst(canvas, arena, f, t, exiting) {
  const c = canvas.getContext('2d');
  c.setTransform(2, 0, 0, 2, 0, 0);
  const push = exiting ? (1 - t) ** 3 : ease((t - .09) / .5);
  const power = exiting ? (1 - t) ** 2 : ease(t * 6);
  const zoom = 1 + push * 1.65;
  const x = f.x + (480 - f.x) * push;
  const y = f.y + (331 - f.y) * push;
  c.fillStyle = '#07051b';
  c.fillRect(0, 0, 960, 540);
  c.save();
  c.translate(x, y);
  c.scale(zoom, zoom);
  c.drawImage(arena, -f.x, -f.y, 960, 540);
  c.fillStyle = 'rgba(5,2,25,' + .83 * power + ')';
  c.fillRect(-f.x, -f.y, 960, 540);
  if (!exiting) rays(c, power, t);
  c.scale(f.face, 1);
  if (f.sprite.naturalWidth) {
    c.globalAlpha = clamp(power * 3);
    c.shadowBlur = 28 * power;
    c.shadowColor = '#fffb7c';
    c.drawImage(f.sprite, -f.width / 2, -f.height / 2, f.width, f.height);
  }
  c.restore();
  if (!exiting && t > .4) closeUp(c, f, (t - .4) / .6);
  if (exiting) {
    c.save();
    c.fillStyle = 'rgba(215,255,246,' + (1 - clamp(t * 3.5)) + ')';
    c.fillRect(0, 0, 960, 540);
    for (let i = 0; i < 3; i++) {
      const age = t - .115 * i;
      if (age < 0) continue;
      c.globalAlpha = (1 - t) ** 1.4;
      c.strokeStyle = c.shadowColor = colors[i];
      c.shadowBlur = 20;
      c.lineWidth = 14 * (1 - age) + 1;
      c.beginPath();
      c.arc(x, y - f.height * .25 * zoom, 20 + 880 * age, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
  }
}
