// Draw in fighter-local coordinates so the chains follow jumps and knockback.
export function drawJumpLock(c, f, top) {
  const breaking = f.chainBreak > 0;
  const burst = breaking ? 1 - f.chainBreak / 0.32 : 0;
  const flash = Math.min(1, f.jumpFlash / 0.24);
  const warning = f.jumpLock < 0.5 && !breaking;
  c.save();
  c.globalAlpha = warning ? 0.72 + 0.28 * Math.cos(f.jumpLock * Math.PI * 12) : 1 - burst;
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // Two crossing strands. Alternate wide and narrow links for depth.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      const x = side * (t - 0.5) * (72 + flash * 12);
      const y = -32 + 29 * t + 8 * Math.sin(Math.PI * t) * (1 - flash);
      c.save();
      c.translate(x * (1 + burst), y - burst * (20 + i % 4 * 12) + burst * burst * 54);
      c.rotate(side * (0.4 + (1 - flash) * 0.31 * Math.cos(Math.PI * t) + burst * (i + 1)));
      c.beginPath();
      c.ellipse(0, 0, 6, i % 2 ? 1.7 : 3.5, 0, 0, Math.PI * 2);
      c.lineWidth = 4.5;
      c.strokeStyle = '#330d50';
      c.stroke();
      c.lineWidth = 2.3;
      c.strokeStyle = flash > 0.5 ? '#fff1ff' : side > 0 ? '#ff73cb' : '#c695ff';
      c.shadowColor = '#c339ff';
      c.shadowBlur = 4 + flash * 10;
      c.stroke();
      c.restore();
    }
  }

  if (breaking || flash > 0) {
    const progress = breaking ? burst : 1 - flash;
    c.save();
    c.globalAlpha *= 1 - progress;
    c.strokeStyle = breaking ? '#dea2ff' : '#fff2ac';
    c.shadowColor = '#ff57da';
    c.shadowBlur = 6;
    c.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const angle = i * 2.4;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const radius = 15 + progress * (25 + i % 4 * 8);
      const x = dx * radius, y = -17 + dy * radius * 0.65 - 12 * progress;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + dx * 6, y + dy * 6);
      c.stroke();
    }
    c.restore();
  }

  if (!breaking) {
    // Keep the prohibition slash oriented consistently on both sides.
    c.scale(f.face, 1);
    c.translate(0, top - 38);
    c.scale(1 + flash * 0.22, 1 + flash * 0.22);
    c.fillStyle = '#190d2a';
    c.beginPath();
    c.arc(0, 0, 15, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#fff';
    c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(0, 9);
    c.lineTo(0, -9);
    c.moveTo(-6, -3);
    c.lineTo(0, -9);
    c.lineTo(6, -3);
    c.stroke();
    c.strokeStyle = '#ff405c';
    c.shadowColor = '#ff214d';
    c.shadowBlur = 4;
    c.beginPath();
    c.arc(0, 0, 14, 0, Math.PI * 2);
    c.moveTo(-10, -10);
    c.lineTo(10, 10);
    c.stroke();
  }
  c.restore();
}
