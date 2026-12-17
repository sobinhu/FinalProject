// World dimensions are fixed; resizing the canvas only changes its display resolution.
const layouts = new WeakMap();

// Measure the expanded artwork on a 1000 × 500 reference. Map the painted
// island to the playable floor, using the same transform for every ledge.
export function islandLayout(image, floor) {
  const [start, end] = JSON.parse(image.dataset.island);
  const scale = (floor.right - floor.left) / (end - start);
  const left = floor.left - start * scale;
  const top = floor.y - Number(image.dataset.ground) * scale;
  const ledges = JSON.parse(image.dataset.ledges).map(([x1, x2, y]) => ({
    left: left + x1 * scale, right: left + x2 * scale, y: top + y * scale
  })).sort((a, b) => a.y - b.y);
  return { left, top, width: 1000 * scale, height: 500 * scale, ledges };
}

export function practiceArena(game) {
  const image = game.practiceBackground;
  if (game.mode !== 'practice' || game.onlineSide || game.state === 'menu' ||
      !image?.complete || !image.naturalWidth) return null;
  if (layouts.has(image)) return layouts.get(image);

  if (image.dataset.island) {
    const layout = islandLayout(image, { left: 0, right: game.W, y: game.GROUND });
    layouts.set(image, layout);
    return layout;
  }

  const groundRatio = Number(image.dataset.groundRatio);
  const aligned = groundRatio > 0 && groundRatio < 1;
  let scale = Math.max(game.W / image.naturalWidth, game.H / image.naturalHeight);
  if (aligned) {
    scale = Math.max(scale, game.GROUND / (image.naturalHeight * groundRatio),
      (game.H - game.GROUND) / (image.naturalHeight * (1 - groundRatio)));
  }
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  const left = (game.W - width) / 2;
  const top = aligned ? game.GROUND - height * groundRatio : (game.H - height) / 2;
  // Each ledge is [left edge, right edge, surface height] on a 960 × 540 image preview.
  const ledges = JSON.parse(image.dataset.ledges ?? '[]').map(([x1, x2, y]) => ({
    left: left + x1 / 960 * width,
    right: left + x2 / 960 * width,
    y: top + y / 540 * height
  })).sort((a, b) => a.y - b.y);
  const layout = { left, top, width, height, ledges };
  layouts.set(image, layout);
  return layout;
}
