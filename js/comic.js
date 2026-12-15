const clamp = t => Math.max(0, Math.min(1, t));
const ink = '#100f12';
const paper = '#fffdf6';

function surface(width, height, scale = 2) {
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const c = canvas.getContext('2d');
  c.scale(scale, scale);
  return c;
}

// Sample the frozen battlefield once, turning darker areas into larger ink dots.
function printArena(arena) {
  const sample = surface(192, 108, 1);
  sample.drawImage(arena, 0, 0, 192, 108);
  const pixels = sample.getImageData(0, 0, 192, 108).data;
  const page = surface(960, 540);
  page.fillStyle = paper;
  page.fillRect(0, 0, 960, 540);
  page.fillStyle = ink;
  for (let y = 0; y < 108; y++) {
    page.beginPath();
    for (let x = 0; x < 192; x++) {
      const i = (192 * y + x) * 4;
      const luma = .3 * pixels[i] + .59 * pixels[i + 1] + .11 * pixels[i + 2];
      const r = 2.6 * (1 - luma / 255);
      const dx = x * 5 + (y % 2) * 2.5;
      page.moveTo(dx + r, y * 5);
      page.arc(dx, y * 5, r, 0, 2 * Math.PI);
    }
    page.fill();
  }
  return page.canvas;
}

function speedLines(c, elapsed) {
  c.save();
  c.translate(440, 270);
  c.fillStyle = '#060608';
  c.beginPath();
  for (let i = 0; i < 146; i++) {
    const angle = i * Math.PI * 2 / 146;
    const width = i % 5 ? .004 + (i % 3) * .006 : .036;
    const tip = 125 + (i * 79 % 170) + 24 * Math.sin(i + Math.floor(elapsed / 84));
    c.moveTo(Math.cos(angle) * tip, Math.sin(angle) * tip * .64);
    c.lineTo(Math.cos(angle - width) * 700, Math.sin(angle - width) * 700);
    c.lineTo(Math.cos(angle + width) * 700, Math.sin(angle + width) * 700);
    c.closePath();
  }
  c.fill();
  c.restore();
}

function panel(c, video, title, t) {
  c.save();
  c.translate(408, 270);
  c.rotate(-.062 - .12 * (1 - t));
  c.scale(t, t);
  c.fillStyle = ink;
  c.fillRect(-353, -195, 736, 427);
  c.fillStyle = paper;
  c.fillRect(-367, -213, 734, 426);
  c.fillStyle = ink;
  c.fillRect(-361, -207, 722, 414);
  if (video.readyState >= 2) c.drawImage(video, -352, -198, 704, 396);
  c.restore();

  // Offset each brush character against a red ink slash.
  const stamp = clamp((t - .76) / .24);
  if (!stamp) return;
  c.save();
  c.translate(815, 270);
  c.rotate(.11);
  c.scale(1.55 - .55 * stamp, 1.55 - .55 * stamp);
  c.globalAlpha = stamp;
  c.fillStyle = '#e72723';
  c.beginPath();
  c.moveTo(-70, -206); c.lineTo(60, -245); c.lineTo(42, -186);
  c.lineTo(78, -208); c.lineTo(53, 189); c.lineTo(-79, 240);
  c.lineTo(-54, 183); c.lineTo(-82, 197); c.fill();
  c.font = '1000 145px "BiauKai","Kaiti TC","DFKai-SB",KaiTi,serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  [...title].forEach((char, i) => {
    const x = i % 2 ? 8 : -5, y = (i - 1) * 143;
    c.strokeStyle = paper;
    c.lineWidth = 14;
    c.strokeText(char, x, y);
    c.fillStyle = ink;
    c.fillText(char, x, y);
  });
  c.restore();
}

// Neighbouring triangles share corners, so the first broken frame still fits together.
function fragments() {
  const grid = Array.from({ length: 5 }, (_, y) =>
    Array.from({ length: 7 }, (_, x) => [
      x * 160 + (x && x < 6 ? Math.random() * 112 - 56 : 0),
      y * 135 + (y && y < 4 ? Math.random() * 90 - 45 : 0)
    ]));
  const pieces = [];
  function add(a, b, d) {
    const x = (a[0] + b[0] + d[0]) / 3, y = (a[1] + b[1] + d[1]) / 3;
    const path = new Path2D();
    path.moveTo(...a); path.lineTo(...b); path.lineTo(...d); path.closePath();
    pieces.push({ path, x, y, spin: Math.random() * 3 - 1.5, speed: .8 + Math.random() });
  }
  for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) {
    const [a,b] = grid[y].slice(x), [d,e] = grid[y+1].slice(x);
    if ((x+y)%2) { add(a,b,d); add(b,e,d); }
    else { add(a,b,e); add(a,e,d); }
  }
  return pieces;
}

export function createComic(canvas, arena, video, title, timing) {
  const c = canvas.getContext('2d');
  const page = printArena(arena);
  const still = surface(960, 540);
  const pieces = fragments();
  const shake = 115;
  return {
    freeze() {
      panel(still, video, title, 1);
    },
    draw(elapsed, exit) {
      c.setTransform(2, 0, 0, 2, 0, 0);
      c.clearRect(0, 0, 960, 540);
      c.save();
      const progress = exit === null ? 0 : clamp((exit - shake) / (timing.exit - shake));
      c.globalAlpha = clamp(elapsed / 80) * (1 - clamp(progress * 2));
      c.drawImage(page, 0, 0, 960, 540);
      speedLines(c, elapsed);
      c.restore();
      if (exit === null) {
        const t = clamp((elapsed - 60) / (timing.enter - 60));
        panel(c, video, title, 1 - (1 - t) ** 2);
      } else if (exit < shake) {
        c.drawImage(still.canvas, 9 * Math.sin(exit * .26), 6 * Math.cos(exit * .2), 960, 540);
      } else {
        for (const p of pieces) {
          c.save();
          const travel = progress * p.speed;
          c.translate(p.x + (p.x - 460) * travel, p.y + (p.y - 270) * travel + 230 * progress ** 2);
          c.rotate(p.spin * progress);
          c.scale(1 - progress * .62, 1 - progress * .62);
          c.translate(-p.x, -p.y);
          c.clip(p.path);
          c.globalAlpha = 1 - progress ** 2;
          c.drawImage(still.canvas, 0, 0, 960, 540);
          c.restore();
        }
      }
    }
  };
}
