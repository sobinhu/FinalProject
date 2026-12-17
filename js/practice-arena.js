// World dimensions are fixed; resizing the canvas only changes its display resolution.
// Geometry must also be available to the server, independent of image loading.
export const practiceMaps = [
  { src: '練習模式背景1.webp?v=wide4', knockout: '櫻月浮島', floorEdges: [70,890],
    island: [257,729], ground: 426, ledges: [[351,446,365],[448,545,336],[547,643,365]] },
  { src: '練習模式背景2.webp?v=wide4', knockout: '雲海遺跡', floorEdges: [90,870],
    island: [298,699], ground: 413, ledges: [[337,433,365],[443,555,330],[564,657,365]] },
  { src: '練習模式背景3.webp', width: 3179, height: 1789, groundRatio: 0.87,
    ledges: [[220,363,349],[411,549,249],[596,739,349]] }
];

const layouts = new WeakMap();

// Measure the expanded artwork on a 1000 × 500 reference. Map the painted
// island to the playable floor, using the same transform for every ledge.
export function islandLayout(map, floor) {
  const [start, end] = map.island;
  const scale = (floor.right - floor.left) / (end - start);
  const left = floor.left - start * scale;
  const top = floor.y - map.ground * scale;
  const ledges = map.ledges.map(([x1, x2, y]) => ({
    left: left + x1 * scale, right: left + x2 * scale, y: top + y * scale
  })).sort((a, b) => a.y - b.y);
  return { wide: true, left, top, width: 1000 * scale, height: 500 * scale, ledges };
}

export function practiceArena(game) {
  const map = practiceMaps[game.mapIndex];
  if (game.mode !== 'practice' || game.state === 'menu' || !map) return null;
  if (layouts.has(map)) return layouts.get(map);

  if (map.island) {
    const layout = islandLayout(map, { left: 0, right: game.W, y: game.GROUND });
    layouts.set(map, layout);
    return layout;
  }

  const groundRatio = map.groundRatio;
  const aligned = groundRatio > 0 && groundRatio < 1;
  let scale = Math.max(game.W / map.width, game.H / map.height);
  if (aligned) {
    scale = Math.max(scale, game.GROUND / (map.height * groundRatio),
      (game.H - game.GROUND) / (map.height * (1 - groundRatio)));
  }
  const width = map.width * scale;
  const height = map.height * scale;
  const left = (game.W - width) / 2;
  const top = aligned ? game.GROUND - height * groundRatio : (game.H - height) / 2;
  // Each ledge is [left edge, right edge, surface height] on a 960 × 540 map preview.
  const ledges = map.ledges.map(([x1, x2, y]) => ({
    left: left + x1 / 960 * width,
    right: left + x2 / 960 * width,
    y: top + y / 540 * height
  })).sort((a, b) => a.y - b.y);
  const layout = { left, top, width, height, ledges };
  layouts.set(map, layout);
  return layout;
}
