// Fist centres in the three source poses, relative to the sprite's top left.
const fists = [[.625, .475], [.93, .205], [.95, .174]];
const tau = Math.PI * 2;
const clamp = v => Math.max(0, Math.min(1, v));
const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

function glow(c, radius) {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, radius);
  g.addColorStop(0, '#fffac4');
  g.addColorStop(.19, '#ffcc33ed');
  g.addColorStop(.46, '#ff5200ac');
  g.addColorStop(1, '#ff240000');
  c.fillStyle = g;
  c.fillRect(-radius, -radius, radius * 2, radius * 2);
}

function slash(c, x, y, length, size, color) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y - size);
  c.lineTo(x + length, y);
  c.lineTo(x, y + size);
  c.closePath();
  c.fill();
}

export function drawIronFist(c, frame, progress, width, height) {
  const [x, y] = fists[frame];
  const t = clamp(progress * 3 - frame);
  c.save();
  c.translate((x - .5) * width, 5 - (1 - y) * height);
  if (frame < 2) {
    const power = progress * 1.5;
    glow(c, 18 + power * 26 + 3 * Math.sin(progress * 48));
    for (let i = 0; i < 25; i++) {
      const r = (i * .618 + progress * 3) % 1;
      c.save();
      c.rotate(i * 2.4 + progress * 2);
      c.globalAlpha = Math.sin(r * Math.PI);
      slash(c, 9 + (1 - r) * 82, 0, 6 + power * 15, 1.7, i % 2 ? '#ffe570' : '#ff5800');
      c.restore();
    }
  } else {
    c.globalAlpha = 1 - t * t;
    for (let i = -4; i <= 4; i++) {
      slash(c, 6, i * 3, -(65 + 34 * Math.cos(i * 4 + t * 7)) * (1 - t), 5,
        Math.abs(i) > 2 ? '#ff4800' : i ? '#ffaf15' : '#fff9ae');
    }
    glow(c, 50 - t * 24);
    for (let i = 0; i < 3; i++) {
      const u = clamp(t * 1.5 - i * .22);
      c.globalAlpha = (1 - u) * .9;
      c.beginPath();
      c.ellipse(64 * u, 0, 8 + 16 * u, 15 + 75 * u, 0, -2.1, 2.1);
      c.strokeStyle = i === 1 ? '#ffb229' : '#fff9da';
      c.lineWidth = 6 - 5 * u;
      c.stroke();
    }
  }
  c.restore();
}

// Composite on the arena before drawing the HUD. No canvas readback.
export function flashIronImpact(c, width, height) {
  if (reduced?.matches) return;
  c.save();
  c.globalCompositeOperation = 'saturation';
  c.fillStyle = '#000';
  c.fillRect(0, 0, width, height);
  c.globalCompositeOperation = 'difference';
  c.fillStyle = '#fff';
  c.fillRect(0, 0, width, height);
  c.restore();
}

export function drawIronImpact(c, impact, target, camera) {
  const { age, face, x, y } = impact;
  const t = Math.max(0, age);
  const burst = Math.sqrt(clamp(t / .32));
  c.save();
  c.translate(x, y);
  c.globalAlpha = 1 - burst;
  glow(c, 65 + 100 * burst);
  for (let i = 0; i < 28; i++) {
    c.save();
    c.rotate(i * tau / 28);
    const length = 52 + 35 * Math.sin(i * 37);
    slash(c, burst * 92, 0, length * (1 + burst), i % 2 ? 3 : 10,
      i % 2 ? '#ffed87' : '#ff4a00');
    if (i % 4 === 0) {
      c.beginPath();
      c.moveTo(12, 0);
      c.lineTo(44, -9);
      c.lineTo(57, 4);
      c.lineTo(78, -2);
      c.lineTo(100 + length, 13);
      c.moveTo(57, 4);
      c.lineTo(63, 22);
      c.lineTo(94, 38);
      c.strokeStyle = '#280d14';
      c.lineWidth = 5;
      c.stroke();
      c.strokeStyle = '#fff';
      c.lineWidth = 2;
      c.stroke();
    }
    c.restore();
  }
  // Analytic trajectories keep fragments identical on both clients.
  c.globalAlpha = clamp(1 - t / .65);
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4;
    const r = t * (120 + (i * 97) % 260);
    const dx = r * Math.cos(a);
    const dy = r * Math.sin(a) + 340 * t * t - 96 * t;
    if (i % 3 === 0) {
      c.fillStyle = '#48251e55';
      c.beginPath();
      c.arc(dx * .5, dy * .4 - t * 90, 6 + t * 35, 0, tau);
      c.fill();
    }
    c.save();
    c.translate(dx, dy);
    c.rotate(a + 8 * t);
    slash(c, 0, 0, 12, 4, i % 2 ? '#ff7900' : '#532122');
    c.restore();
  }
  c.restore();
  if (age < 0) return;
  if (t < .33 && !target.falling && target.hitStun > 0) {
    c.save();
    c.translate(target.x, target.y - 100);
    c.scale(face, 1);
    c.globalAlpha = .88 * (1 - t / .33);
    for (let i = 0; i < 9; i++) {
      const d = (i * 17 + t * 220) % 60;
      slash(c, -18 - d, (i - 4) * 10, -55 + d / 2, 2, i % 2 ? '#ffac18' : '#fff');
    }
    c.restore();
  }
  c.save();
  const edge = 480 / camera.zoom - 108;
  c.translate(Math.max(camera.x - edge, Math.min(camera.x + edge, x + face * 42)),
    Math.max(camera.y - 134 / camera.zoom, y - 82 - 54 * t));
  c.rotate(-.19);
  const scale = .75 + .25 * clamp(t / .06) + .18 * Math.sin(Math.PI * clamp(t / .14));
  c.scale(scale, scale);
  c.globalAlpha = clamp((.52 - t) / .18);
  c.font = 'italic 1000 53px "PingFang TC", "Microsoft JhengHei", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineWidth = 13;
  c.strokeStyle = '#290c08';
  c.strokeText('超派！', 0, 4);
  c.lineWidth = 6;
  c.strokeStyle = '#fff8c2';
  c.strokeText('超派！', 0, 0);
  const ink = c.createLinearGradient(0, -23, 0, 21);
  ink.addColorStop(0, '#ffae00');
  ink.addColorStop(1, '#e92500');
  c.fillStyle = ink;
  c.fillText('超派！', 0, 0);
  c.restore();
}
