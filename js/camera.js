import { characters } from './characters.js';

export const cameraSettings = {
  normal: 1, min: 0.70, max: 1.15,
  side: 100, top: 130, bottom: 60
};

const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const smooth = (a, b, speed, dt) => a + (b - a) * (1 - Math.exp(-speed * dt));
const head = f => f.y - (characters[f.characterId]?.size?.h ?? 184);

export function updateCamera(view, game, dt) {
  const { W, H, player: a, cpu: b } = game;
  const { normal, min, max, side, top, bottom } = cameraSettings;
  if (!a || !b || game.state === 'countdown' || game.state === 'menu') {
    return Object.assign(view, { x: W / 2, y: H / 2, zoom: normal });
  }
  if (game.state !== 'playing') return view;

  const span = Math.abs(a.x - b.x);
  const highest = Math.min(head(a), head(b));
  const lowest = Math.max(a.y, b.y);
  // Use the spawn distance as the neutral framing. Reserve screen pixels for the HUD.
  const closeUp = normal + (max - normal) * clamp((490 - span) / 300, 0, 1);
  const fit = Math.min((W - 2 * side) / Math.max(1, span), (H - top - bottom) / (lowest - highest));
  const target = clamp(Math.min(closeUp, fit), min, max);
  const zoom = smooth(view.zoom, target, target < view.zoom ? 10 : 5, dt);
  // Follow sudden launches immediately if smoothing would crop a fighter.
  view.zoom = Math.max(min, Math.min(zoom, (W - 144) / Math.max(1, span), (H - 116) / (lowest - highest)));
  const z = view.zoom;
  const mid = (a.x + b.x) / 2;
  const halfWidth = W / (2 * z);
  const slack = Math.max(0, halfWidth - side / z - span / 2);
  // Prefer the original scenery until a fighter approaches the safe area.
  const pan = Math.max(0, W / 2 - halfWidth);
  const x = clamp(clamp(mid, W / 2 - pan, W / 2 + pan), mid - slack, mid + slack);
  const limit = Math.max(0, halfWidth - 72 / z - span / 2);
  view.x = clamp(smooth(view.x, x, 8, dt), mid - limit, mid + limit);

  // A stationary ground line keeps small hops from shaking the camera.
  const low = lowest - (H / 2 - bottom) / z;
  const high = highest + (H / 2 - top) / z;
  const y = low <= high ? clamp(H / 2, low, high) : (low + high) / 2;
  const spare = H - (lowest - highest) * z;
  const minY = lowest - (H / 2 - Math.min(12, spare / 2)) / z;
  const maxY = highest + (H / 2 - clamp(spare - 12, 0, 104)) / z;
  view.y = spare < 24 ? (highest + lowest) / 2 : clamp(smooth(view.y, y, 10, dt), minY, maxY);
  return view;
}

// Cache a soft, low-resolution copy of the scenery only. Stretch its outer
// strips and corners behind the sharp arena without repeating any platforms.
let edgeSource;
let lastScene;
export function drawExtendedArena(c, game, view, scene, drawArena) {
  const { W, H } = game;
  const left = view.x - W / (2 * view.zoom);
  const top = view.y - H / (2 * view.zoom);
  const right = left + W / view.zoom;
  const bottom = top + H / view.zoom;
  if (left < 0 || top < 0 || right > W || bottom > H) {
    if (!edgeSource || scene !== lastScene) {
      edgeSource = document.createElement('canvas');
      edgeSource.width = W / 6;
      edgeSource.height = H / 6;
      const ctx = edgeSource.getContext('2d');
      ctx.scale(1 / 6, 1 / 6);
      ctx.imageSmoothingQuality = 'high';
      drawArena(ctx);
      lastScene = scene;
    }
    const { width, height } = edgeSource;
    const xs = [[0, 2, left - 1, 1 - left], [0, width, 0, W], [width - 2, 2, W - 1, right - W + 2]];
    const ys = [[0, 2, top - 1, 1 - top], [0, height, 0, H], [height - 2, 2, H - 1, bottom - H + 2]];
    c.save();
    c.imageSmoothingEnabled = true;
    for (const [sx, sw, x, w] of xs) {
      for (const [sy, sh, y, h] of ys) {
        if (w <= 0 || h <= 0 || (sw === width && sh === height)) continue;
        c.drawImage(edgeSource, sx, sy, sw, sh, x, y, w, h);
      }
    }
    c.restore();
    // Keep oversized practice images inside the same bounds as the cached strips.
    c.save();
    c.beginPath();
    c.rect(0, 0, W, H);
    c.clip();
    drawArena(c);
    c.restore();
    return;
  }
  drawArena(c);
}
