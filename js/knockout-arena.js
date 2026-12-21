import { islandLayout, practiceMaps } from './practice-arena.js';

const groundY = 447;

export const knockoutMaps = [
  fountainMap(),
  ...practiceMaps.filter(map => map.knockout).map(islandMap)
];

// Measure both rims in the 1672 × 941 artwork and anchor the lower rim at ground level.
function fountainMap() {
  const width = 960 * 1.5;
  const scale = width / 1672;
  const left = (960 - width) / 2;
  const top = groundY - 695 * scale;
  const rim = (x1, x2, y) => ({
    left: Math.round(left + x1 * scale),
    right: Math.round(left + x2 * scale),
    y: Math.round(top + y * scale)
  });
  return {
    name: '噴水池廣場',
    artwork: { src: '噴水池廣場.webp' },
    layout: { left, top, width, height: 941 * scale },
    platforms: [rim(692, 980, 509), rim(404, 1268, 695)]
  };
}

// Preserve the full island width so fighters can fall off either edge.
function islandMap(map) {
  const [left, right] = map.floorEdges;
  const floor = { left, right, y: groundY };
  const layout = islandLayout(map, floor);
  return { name: map.knockout, artwork: map, layout, platforms: [...layout.ledges, floor] };
}

export function knockoutArena(game) {
  return knockoutMaps[game.mapIndex] ?? knockoutMaps[0];
}

export function drawCity(c) {
  const sky = c.createLinearGradient(0, 0, 0, 540);
  sky.addColorStop(0, '#0d1839');
  sky.addColorStop(1, '#25325a');
  c.fillStyle = sky;
  c.fillRect(-960, -540, 2880, 1620);
  for (let i = -8; i < 23; i++) {
    const x = i * 74 - 20, h = 80 + (Math.abs(i) * 53) % 150;
    c.fillStyle = '#24365c';
    c.fillRect(x, 357 - h, 58, h + 90);
    c.fillStyle = '#ffd27755';
    for (let j = 0; j < 5; j++) c.fillRect(x + 12 + (j % 2) * 22, 377 - h + Math.floor(j / 2) * 38, 9, 17);
  }
}

export function drawKnockoutArena(c, map) {
  // Keep the actual collision platforms visible while the background loads.
  c.fillStyle = '#0d1839';
  c.fillRect(-960, -540, 2880, 1620);
  for (const p of map.platforms) {
    const width = p.right - p.left;
    c.fillStyle = '#18263f';
    c.fillRect(p.left, p.y, width, 16);
    c.fillStyle = '#8defff99';
    c.fillRect(p.left, p.y + 12, width, 3);
    c.fillStyle = '#8defff';
    c.fillRect(p.left, p.y, width, 3);
  }
}
