// Forward hand positions in the five special sprites, relative to the fighter's feet.
const handPositions = [[51, -157], [41, -165], [16, -148], [55, -122], [80, -85]];

export function drawLightningWhip(c, frame, elapsed, move) {
  const [handX, handY] = handPositions[frame];
  const impact = move.duration - move.active;
  const windup = Math.min(1, elapsed / impact);
  const recovery = Math.max(0, (elapsed - impact) / move.active);
  const snap = Math.exp(-((elapsed - impact) ** 2) / 0.018);
  const extension = (0.32 + 0.28 * windup + 0.4 * snap) * (1 - recovery ** 2);
  const length = (move.reach - handX) * extension;
  const opacity = Math.min(1, elapsed / 0.09, (1 - recovery) * 4);
  c.save();
  c.translate(handX, handY);
  c.globalCompositeOperation = 'lighter';
  c.lineJoin = c.lineCap = 'round';
  for (let trail = 2; trail >= 0; trail--) {
    // Delay the wave along the lash so the tip follows the wrist, then straightens on impact.
    const phase = (elapsed - trail * 0.026) * 18;
    c.beginPath();
    c.moveTo(0, 0);
    for (let i = 1; i <= 36; i++) {
      const u = i / 36;
      const bend = Math.sin(phase - u * 6.3);
      const ripple = Math.sin(i * 2.6 + phase * 2) * Math.sin(Math.PI * u) * 3;
      const x = length * u + 17 * Math.sin(Math.PI * 2 * u) * (1 - snap);
      const y = (13 + 49 * (1 - snap)) * Math.sqrt(u) * bend + ripple;
      c.lineTo(x, y);
    }
    c.globalAlpha = opacity * (trail ? 0.24 / trail : 0.85);
    c.strokeStyle = '#65caff';
    c.shadowColor = '#47baff';
    c.shadowBlur = trail ? 3 : 12;
    c.lineWidth = trail ? 2 : 5;
    c.stroke();
    if (!trail) {
      c.shadowBlur = 0;
      c.strokeStyle = '#dcfaff';
      c.lineWidth = 1.8;
      c.stroke();
    }
  }
  c.restore();
}
