import { knockoutArena } from './knockout-arena.js';

export const itemSize = 40;
export const itemIntervals = { hp: 30, energy: 25 };

export const previewDuration = 3;
export const sparkLifetime = 0.8;

export function updateItems(game, dt) {
  for (const [type, interval] of Object.entries(itemIntervals)) {
    game.itemTimers[type] -= dt;
    const remaining = game.itemTimers[type];
    if (remaining > previewDuration + 1e-9) continue;
    let spawn = game.itemSpawns[type];
    if (!spawn) {
      const { platforms } = knockoutArena(game);
      const floor = game.mode === 'knockout'
        ? platforms[Math.floor(Math.random() * platforms.length)]
        : { left: 38, right: game.W - 38, y: game.GROUND };
      const x = floor.left + itemSize / 2 + Math.random() * (floor.right - floor.left - itemSize);
      let height = itemSize / 2 + 8;
      if (Math.random() < 0.5) {
        // Measured from the takeoff surface to the item center. Keep high drops below the HUD.
        const highDrop = floor.y === game.GROUND && Math.random() < 0.5;
        height = highDrop ? 275 + Math.random() * 20 : 155 + Math.random() * 35;
      }
      spawn = { type, x, y: floor.y - height, spawnClock: game.clock - remaining };
      game.itemSpawns[type] = spawn;
    }
    if (remaining <= 1e-9) {
      game.items.push(spawn);
      game.itemTimers[type] += interval;
    }
  }

  for (const spawn of Object.values(game.itemSpawns)) {
    if (spawn.spawnClock - game.clock >= sparkLifetime) delete game.itemSpawns[spawn.type];
  }

  const fighters = [game.player, game.cpu];
  game.items = game.items.filter(item => {
    const collector = fighters.find(f => f.hp > 0 && !f.falling &&
      Math.abs(f.x - item.x) <= (f.w + itemSize) / 2 &&
      f.y >= item.y - itemSize / 2 && f.y - f.h <= item.y + itemSize / 2);
    if (!collector) return true;
    const max = item.type === 'hp' ? collector.stats.maxHp : 100;
    collector[item.type] = Math.min(max, collector[item.type] + 30);
    return false;
  });
}
