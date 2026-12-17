import { requestImage, releaseImage } from './image-queue.js';
import { characters } from './characters.js';
import { introSeconds } from './match.js';

const art = new Map();
const pinned = new Set();
export function registerIntroArt(id, background, fighter) {
  art.set(id, { background, fighter });
}

// Reserve only the two presentation layers per fighter, independent of card eviction.
export function prepareIntroArt(ids, rank) {
  for (const id of pinned) {
    if (ids.has(id)) continue;
    for (const { img } of Object.values(art.get(id))) releaseImage(img, pinned);
    pinned.delete(id);
  }
  const jobs = [];
  for (const id of ids) {
    if (!art.has(id)) continue;
    pinned.add(id);
    for (const { img } of Object.values(art.get(id))) {
      jobs.push(requestImage(img, img.dataset.src, rank, true, pinned));
    }
  }
  return Promise.allSettled(jobs);
}

export function releaseIntroArt() {
  prepareIntroArt(new Set());
}

// Map the crop into the original destination before the panel's mirror/zoom.
function drawLayer(c, { img, crop }, left, top, w, h) {
  if (!crop) return c.drawImage(img, left, top, w, h);
  const sx = w / crop.originalWidth;
  const sy = h / crop.originalHeight;
  c.drawImage(img, left + crop.x * sx, top + crop.y * sy, crop.width * sx, crop.height * sy);
}

const progress = t => Math.max(0, Math.min(1, t));
const colors = {
  stickman: '#fa006d', guanzhang: '#520683', naiwa: '#00b95a',
  niulai: '#f53b00', mabaoguo: '#0054ba', chaoge: '#ff9600',
  shanshenbu: '#0645d1', nikexing: '#007f87', tongshen: '#ff7900'
};

// Draw in left-panel coordinates. Mirror only the artwork on the right.
export function drawSide(c, id, right, t, split) {
  const { background, fighter } = art.get(id) ?? {};
  c.save();
  c.translate((right ? 1 : -1) * 600 * split, 0);
  c.beginPath();
  c.moveTo(right ? 960 : 0, 0);
  c.lineTo(570, 0);
  c.lineTo(390, 540);
  c.lineTo(right ? 960 : 0, 540);
  c.closePath();
  c.clip();
  c.save();
  if (right) {
    c.translate(960, 0);
    c.scale(-1, 1);
  }
  c.fillStyle = colors[id];
  c.fillRect(0, 0, 570, 540);
  if (background?.img.naturalWidth) drawLayer(c, background, 0, 0, 720, 540);
  if (fighter?.img.naturalWidth) {
    const slide = (1 - progress(t / .43)) ** 3;
    // The portrait occupies the left half of a 4:3 character card.
    const h = 580 + 44 * progress(t / introSeconds);
    c.translate(230 - 500 * slide, 0);
    // 奶蛙 faces left in the original card.
    if (id === 'naiwa') c.scale(-1, 1);
    drawLayer(c, fighter, -h / 3, 0, h * 4 / 3, h);
  }
  c.restore();

  const shade = c.createLinearGradient(0, 370, 0, 540);
  shade.addColorStop(0, 'transparent');
  shade.addColorStop(1, '#090411ef');
  c.fillStyle = shade;
  c.fillRect(0, 370, 960, 170);
  c.translate(right ? 736 : 200, 472 + 105 * (1 - progress((t - .24) / .24)) ** 2);
  c.transform(1, 0, -.22, 1, 0, 0);
  c.fillStyle = '#150f1bf0';
  c.fillRect(-151, -37, 302, 76);
  c.fillStyle = '#ffcf43';
  c.fillRect(-162, 36, 314, 4);
  c.fillRect(-165, -37, 7, 76);
  c.font = '900 54px "PingFang TC", "Microsoft JhengHei", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#fff';
  c.fillText(characters[id].name, 0, 0);
  c.restore();
}

function drawLogo(c, t) {
  const appear = progress((t - .32) / .18);
  if (!appear) return;
  c.save();
  c.translate(473, 270);
  c.rotate(-.105);
  const scale = 1 + 1.4 * (1 - appear) ** 2;
  c.scale(scale, scale);
  c.globalAlpha = appear;
  c.transform(1, 0, -.18, 1, 0, 0);
  c.font = '1000 174px "Arial Black", system-ui';
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.lineJoin = 'round';
  const gold = c.createLinearGradient(0, -68, 0, 63);
  for (const [offset, color] of [[0,'#fffde5'],[.45,'#ffcf29'],[.46,'#eb7100'],[.95,'#ffe45b']]) {
    gold.addColorStop(offset, color);
  }
  c.lineWidth = 20;
  c.strokeStyle = '#140a17';
  c.strokeText('VS', 0, 73);
  c.strokeText('VS', 0, 62);
  c.lineWidth = 6;
  c.strokeStyle = '#fff2a3';
  c.strokeText('VS', 0, 62);
  c.fillStyle = gold;
  c.fillText('VS', 0, 62);
  c.restore();
}

export function drawVersus(c, left, right, t) {
  const split = progress((t - introSeconds + .32) / .32) ** 2;
  drawSide(c, left, false, t, split);
  drawSide(c, right, true, t, split);
  c.save();
  // Trace the cut, then carry its bright edges out with the two panels.
  for (const x of split ? [-600 * split, 600 * split] : [0]) {
    c.beginPath();
    c.moveTo(570 + x, 0);
    c.lineTo(390 + x, 540);
    c.strokeStyle = '#170e21';
    c.lineWidth = 16;
    c.stroke();
    c.strokeStyle = '#ffce43';
    c.lineWidth = 5;
    c.stroke();
    const slash = progress((t - introSeconds + .46) / .14);
    if (slash) {

      c.strokeStyle = '#fffde3';
      c.lineWidth = 10;
      c.setLineDash([570 * slash, 1200]);
      c.stroke();
      c.setLineDash([]);
    }
  }
  if (!split) drawLogo(c, t);
  c.restore();
}
