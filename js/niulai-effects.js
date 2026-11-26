// Palm centers in the first six 128 × 192 action frames, relative to the sprite.
const chargeCenters = [[46, 114], [53, 121], [53, 119], [45, 135], [45, 135], [93, 103]];

// The caller supplies fighter-local coordinates (origin at the feet, facing right).
export function drawNiulaiSpecial(ctx, frame, elapsed, duration, move, chargeCenter) {
  const releaseTime = duration - move.active;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (elapsed < releaseTime) {
    const charge = elapsed / releaseTime;
    const [x, y] = chargeCenter ?? chargeCenters[Math.min(frame, chargeCenters.length - 1)];
    ctx.translate(x - 64, y - 187);
    const radius = 12 + 32 * charge;
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    glow.addColorStop(0, '#ffffed');
    glow.addColorStop(0.27, '#ffe57ae6');
    glow.addColorStop(0.62, '#ffad3d82');
    glow.addColorStop(1, '#ff8a0000');
    ctx.globalAlpha *= 0.35 + 0.65 * charge;
    ctx.fillStyle = glow;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
    ctx.strokeStyle = '#fff2a4';
    ctx.lineWidth = 2.8;
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4 + charge;
      const distance = 10 + 40 * (1 - ((charge * 2 + i / 8) % 1));
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * distance, Math.sin(angle) * distance);
      ctx.lineTo(Math.cos(angle) * (distance + 8), Math.sin(angle) * (distance + 8));
      ctx.stroke();
    }
  } else {
    const progress = Math.min(1, (elapsed - releaseTime) / move.active);
    const palmX = 27;
    const front = palmX + (move.reach - palmX) * (1 - (1 - progress) ** 6);
    const height = 18 + 52 * Math.sin(progress * Math.PI / 2);
    ctx.translate(front, -83);
    ctx.globalAlpha *= 1 - progress ** 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-height * 0.55, -height);
    ctx.quadraticCurveTo(height * 0.55, 0, -height * 0.55, height);
    ctx.strokeStyle = '#ff891e66';
    ctx.lineWidth = 26;
    ctx.stroke();
    ctx.strokeStyle = '#ffae36';
    ctx.lineWidth = 15;
    ctx.stroke();
    ctx.strokeStyle = '#ffffe5';
    ctx.lineWidth = 6;
    ctx.stroke();
  }
  ctx.restore();
}
