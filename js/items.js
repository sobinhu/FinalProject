import { platforms } from './player.js';

export const itemSize = 40;
export const itemIntervals = { hp: 30, energy: 25 };

export function updateItems(game, dt) {
  for (const [type, interval] of Object.entries(itemIntervals)) {
    game.itemTimers[type] -= dt;
    if (game.itemTimers[type] > 1e-9) continue;
    game.itemTimers[type] += interval;
    const floor = game.mode === 'knockout'
      ? platforms[Math.floor(Math.random() * platforms.length)]
      : { left: 38, right: game.W - 38, y: game.GROUND };
    const x = floor.left + itemSize / 2 + Math.random() * (floor.right - floor.left - itemSize);
    game.items.push({ type, x, y: floor.y - itemSize / 2 - 8 });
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
