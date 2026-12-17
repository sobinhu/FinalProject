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

// Keep the playable area fixed. Only expand the outer scenery when the
// viewport reaches beyond the actual image, always sampling the original.
function slices(start, length, viewStart, viewEnd, before, after) {
  const end = start + length;
  const a = viewStart < start ? before : 0;
  const b = viewEnd > end ? after : 0;
  const pieces = [];
  if (a) pieces.push([0, a, viewStart, start + length * a - viewStart]);
  pieces.push([a, 1 - a - b, start + length * a, length * (1 - a - b)]);
  if (b) pieces.push([1 - b, b, end - length * b, viewEnd - end + length * b]);
  return pieces;
}

export function drawArenaImage(c, game, view, image, layout) {
  const { left, top, width, height } = layout;
  const halfW = game.W / (2 * view.zoom);
  const halfH = game.H / (2 * view.zoom);
  const wide = image.dataset.island;
  const xs = slices(left, width, view.x - halfW, view.x + halfW, wide ? .15 : .06, wide ? .15 : .06);
  const ys = slices(top, height, view.y - halfH, view.y + halfH, wide ? .36 : .25, wide ? .12 : .06);
  const w = image.naturalWidth, h = image.naturalHeight;
  // Overlap adjacent strips by one screen pixel to avoid fractional seams.
  for (const [u, du, x, dx] of xs) {
    for (const [v, dv, y, dy] of ys) {
      const padX = u + du < .99999 ? 1 / view.zoom : 0;
      const padY = v + dv < .99999 ? 1 / view.zoom : 0;
      c.drawImage(image, u*w, v*h, du*w*(1 + padX/dx), dv*h*(1 + padY/dy),
        x, y, dx + padX, dy + padY);
    }
  }
}
