import { islandLayout, practiceMaps } from './practice-arena.js';

const knockoutFloor = { left: 90, right: 870, y: 447 };

export const knockoutMaps = [
  {
    name: '夜城雙台', sky: ['#0d1839', '#25325a'], light: '#8defff',
    platforms: [{ left: 220, right: 390, y: 343 }, { left: 570, right: 740, y: 343 }, knockoutFloor]
  },
  {
    name: '落日天橋', sky: ['#392658', '#ff9657'], light: '#ffdc80',
    platforms: [{ left: 310, right: 650, y: 302 }, knockoutFloor]
  },
  {
    name: '極光階梯', sky: ['#071531', '#207783'], light: '#66ffe0',
    platforms: [
      { left: 390, right: 570, y: 268 },
      { left: 150, right: 320, y: 350 }, { left: 640, right: 810, y: 350 }, knockoutFloor
    ]
  },
  ...practiceMaps.filter(map => map.knockout).map(islandMap)
];

// Preserve the full island width so fighters can fall off either edge.
function islandMap(map) {
  const [left, right] = map.floorEdges;
  const floor = { left, right, y: knockoutFloor.y };
  const layout = islandLayout(map, floor);
  return { name: map.knockout, artwork: map, layout, platforms: [...layout.ledges, floor] };
}

export function knockoutArena(game) {
  return knockoutMaps[game.mapIndex] ?? knockoutMaps[0];
}

export function drawCity(c, map = knockoutMaps[0]) {
  const sky = c.createLinearGradient(0, 0, 0, 540);
  sky.addColorStop(0, map.sky[0]);
  sky.addColorStop(1, map.sky[1]);
  c.fillStyle = sky;
  c.fillRect(-960, -540, 2880, 1620);
  if (map === knockoutMaps[1]) {
    c.fillStyle = '#ffcd89';
    c.beginPath();
    c.arc(680, 216, 82, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = map.sky[0] + '77';
    for (let i = 0; i < 6; i++) c.fillRect(595, 215 + i * 12, 170, 2 + i);
  } else if (map === knockoutMaps[2]) {
    const glow = c.createLinearGradient(0, 25, 0, 260);
    glow.addColorStop(0, '#64ffd500');
    glow.addColorStop(1, '#64ffd589');
    c.fillStyle = glow;
    for (let x = -480; x < 1440; x += 2) {
      c.fillRect(x, -540, 2, 704 + 48 * Math.sin(x / 103) + 16 * Math.sin(x / 47));
    }
  }
  for (let i = -8; i < 23; i++) {
    const x = i * 74 - 20, h = 80 + (Math.abs(i) * 53) % 150;
    c.fillStyle = map === knockoutMaps[0] ? '#24365c' : '#101831ad';
    c.fillRect(x, 357 - h, 58, h + 90);
    c.fillStyle = '#ffd27755';
    for (let j = 0; j < 5; j++) c.fillRect(x + 12 + (j % 2) * 22, 377 - h + Math.floor(j / 2) * 38, 9, 17);
  }
}

export function drawKnockoutArena(c, map) {
  // Image maps use this fallback only while their artwork loads.
  if (map.artwork) map = { ...knockoutMaps[0], platforms: map.platforms };
  drawCity(c, map);
  for (const p of map.platforms) {
    const width = p.right - p.left;
    c.fillStyle = '#18263f';
    c.fillRect(p.left, p.y, width, 16);
    c.fillStyle = map.light + '99';
    c.fillRect(p.left, p.y + 12, width, 3);
    c.fillStyle = map.light;
    c.fillRect(p.left, p.y, width, 3);
  }
}
